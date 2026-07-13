import * as vscode from "vscode";
import { CommandIds, ContextValues } from "../common/Contributions";
import { ActiveModelService } from "../selection/ActiveModelService";
import { DiscoveredModel, ModelDiscoveryService } from "../workspace/ModelDiscoveryService";

/**
 * Lists the Papyrus models found in the workspace and lets the user pick the one
 * to work on.
 *
 * The list is discovered once and cached; selecting the active model only
 * refreshes the rendered rows so the active marker moves without re-scanning the
 * file system. An explicit refresh clears the cache and rescans.
 */
export class ModelSelectorProvider implements vscode.TreeDataProvider<DiscoveredModel> {
  /** Service that scans the workspace for models. */
  private readonly discovery: ModelDiscoveryService;

  /** Source of the currently active model, used to mark the selected row. */
  private readonly activeModel: ActiveModelService;

  /** Cached discovery result, or `undefined` before the first scan. */
  private cachedModels: DiscoveredModel[] | undefined;

  /** Emitter that asks the view to refresh. */
  private readonly treeDataChanged = new vscode.EventEmitter<void>();

  /** Fires when the list must be re-rendered. */
  public readonly onDidChangeTreeData = this.treeDataChanged.event;

  /**
   * Creates the provider and re-renders the active marker on model changes.
   * @param discovery Service that scans for models.
   * @param activeModel Source of the active model.
   */
  public constructor(discovery: ModelDiscoveryService, activeModel: ActiveModelService) {
    this.discovery = discovery;
    this.activeModel = activeModel;
    this.activeModel.onDidChangeActiveModel(() => this.treeDataChanged.fire());
  }

  /**
   * Builds the tree item for a discovered model, marking the active one.
   * @param model The discovered model to render.
   */
  public getTreeItem(model: DiscoveredModel): vscode.TreeItem {
    const isActive = this.activeModel.model?.filePath === model.uri.fsPath;
    const item = new vscode.TreeItem(model.label, vscode.TreeItemCollapsibleState.None);
    item.description = isActive ? `${model.description} • active` : model.description;
    item.resourceUri = model.uri;
    item.tooltip = model.uri.fsPath;
    item.iconPath = new vscode.ThemeIcon(isActive ? "pass-filled" : "book");
    item.contextValue = ContextValues.model;
    item.command = {
      command: CommandIds.selectModel,
      title: "Select Active Model",
      arguments: [model.uri],
    };
    return item;
  }

  /** Returns the discovered models, scanning the workspace on first use. */
  public async getChildren(): Promise<DiscoveredModel[]> {
    if (!this.cachedModels) {
      this.cachedModels = await this.discovery.discover();
    }
    return this.cachedModels;
  }

  /** Clears the cache and rescans the workspace on the next render. */
  public refresh(): void {
    this.cachedModels = undefined;
    this.treeDataChanged.fire();
  }

  /** Releases the change emitter. */
  public dispose(): void {
    this.treeDataChanged.dispose();
  }
}
