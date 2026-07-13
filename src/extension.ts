import * as vscode from "vscode";
import { CommandRegistry } from "./commands/CommandRegistry";
import { CommentFileSystemProvider } from "./comments/CommentFileSystemProvider";
import { COMMENT_SCHEME, ViewIds } from "./common/Contributions";
import { AttributeEditor } from "./domain/editing/AttributeEditor";
import { CommentBodyEditor } from "./domain/editing/CommentBodyEditor";
import { ElementPropertyCatalog } from "./domain/editing/ElementPropertyCatalog";
import { Diagram } from "./domain/model/Diagram";
import { DiagramParser } from "./domain/parsing/DiagramParser";
import { UmlModelParser } from "./domain/parsing/UmlModelParser";
import { ModelExplorerProvider } from "./explorer/ModelExplorerProvider";
import { ModelSelectorProvider } from "./explorer/ModelSelectorProvider";
import { PropertiesViewProvider } from "./properties/PropertiesViewProvider";
import { ActiveModelService } from "./selection/ActiveModelService";
import { ModelDiscoveryService } from "./workspace/ModelDiscoveryService";
import { ModelDocumentEditor } from "./workspace/ModelDocumentEditor";
import { ModelLoader } from "./workspace/ModelLoader";
import { registerWorkspaceWatchers } from "./workspace/WorkspaceWatchers";

/**
 * Activates the extension: constructs the object graph and registers every view,
 * provider, command and watcher with the extension context.
 *
 * This function is the single composition root; nothing else creates the
 * services, which keeps their dependencies explicit and their lifetimes owned by
 * the extension context.
 * @param context The extension context supplying subscription management.
 */
export function activate(context: vscode.ExtensionContext): void {
  const parser = new UmlModelParser();
  const commentBodyEditor = new CommentBodyEditor();
  const attributeEditor = new AttributeEditor();
  const propertyCatalog = new ElementPropertyCatalog(attributeEditor);
  const diagramParser = new DiagramParser();
  const loader = new ModelLoader(parser, diagramParser);
  const documentEditor = new ModelDocumentEditor();
  const discovery = new ModelDiscoveryService();
  const activeModel = new ActiveModelService(loader);

  const selector = new ModelSelectorProvider(discovery, activeModel);
  const explorer = new ModelExplorerProvider(activeModel, commentBodyEditor);
  const properties = new PropertiesViewProvider(
    activeModel,
    propertyCatalog,
    attributeEditor,
    documentEditor,
  );
  const commentFiles = new CommentFileSystemProvider(loader, commentBodyEditor, documentEditor);
  const commands = new CommandRegistry(activeModel, selector);

  const selectorView = vscode.window.createTreeView(ViewIds.models, {
    treeDataProvider: selector,
  });
  const explorerView = vscode.window.createTreeView(ViewIds.modelExplorer, {
    treeDataProvider: explorer,
  });
  const selectionSync = explorerView.onDidChangeSelection((event) => {
    const selected = event.selection[0];
    activeModel.setActiveElement(selected instanceof Diagram ? undefined : selected?.id);
  });

  context.subscriptions.push(
    activeModel,
    selector,
    explorer,
    commentFiles,
    selectorView,
    explorerView,
    selectionSync,
    vscode.window.registerWebviewViewProvider(ViewIds.properties, properties, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.workspace.registerFileSystemProvider(COMMENT_SCHEME, commentFiles, {
      isCaseSensitive: true,
    }),
    commands.register(),
    registerWorkspaceWatchers(activeModel, selector),
  );

  void activateSingleModel(selector, activeModel);
}

/**
 * Deactivates the extension. All resources are released through the disposables
 * registered on the extension context, so no explicit teardown is required.
 */
export function deactivate(): void {
  return undefined;
}

/**
 * Selects the only model in the workspace automatically, so the explorer is
 * populated without an extra click on first use. The selector's cached scan is
 * reused to avoid a second workspace sweep.
 * @param selector Model selector whose discovery result is reused.
 * @param activeModel Service that holds the active model.
 */
async function activateSingleModel(
  selector: ModelSelectorProvider,
  activeModel: ActiveModelService,
): Promise<void> {
  const models = await selector.getChildren();
  if (models.length === 1) {
    await activeModel.setActiveModel(models[0].uri);
  }
}
