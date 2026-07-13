import * as vscode from "vscode";
import { ModelIdentity } from "../domain/discovery/ModelIdentity";

/**
 * A Papyrus model found in the workspace, described well enough to list and open
 * without parsing it.
 */
export interface DiscoveredModel {
  /** URI of the model's `.uml` file. */
  readonly uri: vscode.Uri;

  /** Display label, the model file's base name. */
  readonly label: string;

  /** Workspace-relative directory containing the model, shown as a subtitle. */
  readonly description: string;
}

/**
 * Discovers Papyrus models across the open workspace.
 *
 * A `.uml` file qualifies only when a Papyrus companion file shares its base
 * name, which is decided by {@link ModelIdentity}. Directory listings are cached
 * per scan so each folder is read at most once.
 */
export class ModelDiscoveryService {
  /**
   * Finds every discoverable Papyrus model in the workspace.
   * @returns Models sorted by their file path.
   */
  public async discover(): Promise<DiscoveredModel[]> {
    const umlFiles = await vscode.workspace.findFiles("**/*.uml", "**/node_modules/**");
    const siblingsByDirectory = new Map<string, Promise<readonly string[]>>();
    const models: DiscoveredModel[] = [];
    for (const uri of umlFiles) {
      if (await this.isModel(uri, siblingsByDirectory)) {
        models.push(this.describe(uri));
      }
    }
    return models.sort((left, right) => left.uri.fsPath.localeCompare(right.uri.fsPath));
  }

  /**
   * Whether a `.uml` file is a Papyrus project model.
   * @param uri The `.uml` file to test.
   * @param siblingsByDirectory Cache of directory listings, keyed by directory URI.
   */
  private async isModel(
    uri: vscode.Uri,
    siblingsByDirectory: Map<string, Promise<readonly string[]>>,
  ): Promise<boolean> {
    const directory = vscode.Uri.joinPath(uri, "..");
    const key = directory.toString();
    let siblings = siblingsByDirectory.get(key);
    if (!siblings) {
      siblings = ModelDiscoveryService.readFileNames(directory);
      siblingsByDirectory.set(key, siblings);
    }
    const fileName = ModelDiscoveryService.baseName(uri);
    return ModelIdentity.isModelResource(fileName, await siblings);
  }

  /**
   * Builds the descriptor shown in the model selector.
   * @param uri The model's `.uml` file.
   */
  private describe(uri: vscode.Uri): DiscoveredModel {
    const directory = vscode.Uri.joinPath(uri, "..");
    return {
      uri,
      label: ModelDiscoveryService.baseName(uri),
      description: vscode.workspace.asRelativePath(directory, false),
    };
  }

  /**
   * Reads the file names contained in a directory, tolerating unreadable folders.
   * @param directory The directory to read.
   */
  private static async readFileNames(directory: vscode.Uri): Promise<readonly string[]> {
    try {
      const entries = await vscode.workspace.fs.readDirectory(directory);
      return entries.map(([name]) => name);
    } catch {
      return [];
    }
  }

  /**
   * Returns the last path segment of a URI.
   * @param uri A file URI.
   */
  private static baseName(uri: vscode.Uri): string {
    const segments = uri.path.split("/");
    return segments[segments.length - 1] ?? uri.path;
  }
}
