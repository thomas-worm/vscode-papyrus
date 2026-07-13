import * as vscode from "vscode";
import { ModelIdentity } from "../domain/discovery/ModelIdentity";
import { Diagram } from "../domain/model/Diagram";
import { PapyrusModel } from "../domain/model/PapyrusModel";
import { DiagramParser } from "../domain/parsing/DiagramParser";
import { UmlModelParser } from "../domain/parsing/UmlModelParser";

/**
 * Loads {@link PapyrusModel}s from the workspace, including the diagrams declared
 * in their companion files.
 *
 * The `.uml` text is read through {@link vscode.workspace.openTextDocument} so
 * that unsaved edits in an open editor are always reflected. The read-only
 * `.notation` and `.aird` companions are read straight from disk, since the
 * extension never edits them.
 */
export class ModelLoader {
  /** Parser used to turn `.uml` source text into a model. */
  private readonly parser: UmlModelParser;

  /** Parser used to read diagrams from companion files. */
  private readonly diagramParser: DiagramParser;

  /**
   * Creates a loader.
   * @param parser Parser used for every model load.
   * @param diagramParser Parser used to read companion-file diagrams.
   */
  public constructor(parser: UmlModelParser, diagramParser: DiagramParser) {
    this.parser = parser;
    this.diagramParser = diagramParser;
  }

  /**
   * Loads and parses the model backing `uri`, attaching its companion diagrams.
   * @param uri The `.uml` file to load.
   */
  public async load(uri: vscode.Uri): Promise<PapyrusModel> {
    const document = await vscode.workspace.openTextDocument(uri);
    const model = this.parser.parse(uri.fsPath, document.getText());
    return model.withDiagrams(await this.loadDiagrams(uri));
  }

  /**
   * Reads and parses the diagrams from a model's companion files, tolerating
   * files that are missing or unreadable.
   * @param uri The model's `.uml` file.
   */
  private async loadDiagrams(uri: vscode.Uri): Promise<Diagram[]> {
    const base = ModelIdentity.withoutExtension(uri.fsPath);
    const diagrams: Diagram[] = [];
    for (const extension of ModelIdentity.DIAGRAM_EXTENSIONS) {
      const text = await ModelLoader.readText(vscode.Uri.file(`${base}${extension}`));
      if (text !== undefined) {
        diagrams.push(...this.diagramParser.parse(text));
      }
    }
    return diagrams;
  }

  /**
   * Reads a file's text, returning `undefined` when it is absent or unreadable.
   * @param uri The file to read.
   */
  private static async readText(uri: vscode.Uri): Promise<string | undefined> {
    try {
      const bytes = await vscode.workspace.fs.readFile(uri);
      return new TextDecoder("utf-8").decode(bytes);
    } catch {
      return undefined;
    }
  }
}
