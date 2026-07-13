import * as vscode from "vscode";
import { ModelIdentity } from "../domain/discovery/ModelIdentity";
import { ModelSelectorProvider } from "../explorer/ModelSelectorProvider";
import { ActiveModelService } from "../selection/ActiveModelService";

/**
 * Wires workspace events to the services that must react to them.
 *
 * The active model reloads whenever its `.uml` document changes or one of its
 * diagram companions (`.notation`, `.aird`) changes on disk, so every view
 * reflects edits immediately. The model selector rescans whenever `.uml` files
 * are created or deleted.
 * @param activeModel Service holding the active model.
 * @param selector Model selector to rescan on file changes.
 * @returns A disposable that removes every registered listener.
 */
export function registerWorkspaceWatchers(
  activeModel: ActiveModelService,
  selector: ModelSelectorProvider,
): vscode.Disposable {
  const documentChanged = vscode.workspace.onDidChangeTextDocument((event) => {
    if (activeModel.model && event.document.uri.fsPath === activeModel.model.filePath) {
      void activeModel.reload();
    }
  });

  const modelFiles = vscode.workspace.createFileSystemWatcher("**/*.uml");
  const rescan = (): void => selector.refresh();
  modelFiles.onDidCreate(rescan);
  modelFiles.onDidDelete(rescan);

  const diagramFiles = vscode.workspace.createFileSystemWatcher("**/*.{notation,aird}");
  const reloadIfCompanion = (uri: vscode.Uri): void => {
    const model = activeModel.model;
    if (model && ModelIdentity.areCompanions(uri.fsPath, model.filePath)) {
      void activeModel.reload();
    }
  };
  diagramFiles.onDidChange(reloadIfCompanion);
  diagramFiles.onDidCreate(reloadIfCompanion);
  diagramFiles.onDidDelete(reloadIfCompanion);

  return vscode.Disposable.from(documentChanged, modelFiles, diagramFiles);
}
