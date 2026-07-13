import * as vscode from "vscode";
import { XmlTextEdit } from "../domain/editing/XmlTextEdit";
import { PapyrusModel } from "../domain/model/PapyrusModel";

/**
 * Applies domain {@link XmlTextEdit}s to the `.uml` document that backs a model.
 *
 * The domain computes character-offset replacements; this adapter converts them
 * into a {@link vscode.WorkspaceEdit} so the change participates in undo,
 * dirty-state tracking and the document's normal save lifecycle.
 */
export class ModelDocumentEditor {
  /**
   * Applies a single edit to a model's document.
   *
   * The edit's offsets were computed against `model.text`, so the edit is
   * rejected when the live document has diverged from that snapshot; applying
   * stale offsets could otherwise corrupt the file.
   * @param model The model whose document is edited.
   * @param edit The surgical replacement to apply.
   * @returns Whether the edit was applied; `false` when the document diverged or
   * the workspace edit was rejected.
   */
  public async apply(model: PapyrusModel, edit: XmlTextEdit): Promise<boolean> {
    const uri = vscode.Uri.file(model.filePath);
    const document = await vscode.workspace.openTextDocument(uri);
    if (document.getText() !== model.text) {
      return false;
    }
    const range = new vscode.Range(
      document.positionAt(edit.range.start),
      document.positionAt(edit.range.end),
    );
    const workspaceEdit = new vscode.WorkspaceEdit();
    workspaceEdit.replace(uri, range, edit.replacement);
    return vscode.workspace.applyEdit(workspaceEdit);
  }
}
