import * as vscode from "vscode";
import { CommentBodyEditor } from "../domain/editing/CommentBodyEditor";
import { Diagram } from "../domain/model/Diagram";
import { PapyrusModel } from "../domain/model/PapyrusModel";
import { UmlElement } from "../domain/model/UmlElement";
import { CommandIds, ContextValues } from "../common/Contributions";
import { ActiveModelService } from "../selection/ActiveModelService";
import { UmlElementIcons } from "./UmlElementIcons";
import { UmlElementPresentation } from "./UmlElementPresentation";

/** A node in the model explorer: either a semantic element or a diagram. */
export type ModelTreeNode = UmlElement | Diagram;

/** Codicon shown for every diagram node. */
const DIAGRAM_ICON = "type-hierarchy";

/**
 * Supplies the element hierarchy of the active model to the "Model Explorer"
 * tree view.
 *
 * The tree mirrors the model's containment: the root `uml:Model` sits at the
 * top and every contained element nests beneath its owner. Diagrams declared in
 * the model's companion files appear as leaves under the element they were
 * placed on. Selecting an element drives the properties view; comments
 * additionally carry a command that opens their body in a Markdown editor.
 */
export class ModelExplorerProvider implements vscode.TreeDataProvider<ModelTreeNode> {
  /** Source of the active model and its element tree. */
  private readonly activeModel: ActiveModelService;

  /** Computes labels and subtitles for elements. */
  private readonly presentation: UmlElementPresentation;

  /** Emitter that asks the view to refresh when the model changes. */
  private readonly treeDataChanged = new vscode.EventEmitter<void>();

  /** Fires when the tree must be re-rendered. */
  public readonly onDidChangeTreeData = this.treeDataChanged.event;

  /**
   * Creates the provider and refreshes the tree whenever the active model changes.
   * @param activeModel Source of the active model.
   * @param bodyEditor Reader used to label comments by their body.
   */
  public constructor(activeModel: ActiveModelService, bodyEditor: CommentBodyEditor) {
    this.activeModel = activeModel;
    this.presentation = new UmlElementPresentation(bodyEditor);
    this.activeModel.onDidChangeActiveModel(() => this.treeDataChanged.fire());
  }

  /**
   * Builds the tree item for a node.
   * @param node The element or diagram to render.
   */
  public getTreeItem(node: ModelTreeNode): vscode.TreeItem {
    return node instanceof Diagram
      ? ModelExplorerProvider.diagramItem(node)
      : this.elementItem(node);
  }

  /**
   * Returns the children of a node, or the model root when none is given.
   * @param node The parent node, or `undefined` for the tree root.
   */
  public getChildren(node?: ModelTreeNode): ModelTreeNode[] {
    if (node === undefined) {
      const root = this.activeModel.model?.root;
      return root ? [root] : [];
    }
    if (node instanceof Diagram) {
      return [];
    }
    return this.childrenOf(node);
  }

  /** Releases the change emitter. */
  public dispose(): void {
    this.treeDataChanged.dispose();
  }

  /**
   * Returns an element's tree children: its semantic children, the diagrams
   * placed on it, and, for the root, any diagrams whose context element is
   * missing so they are never silently dropped.
   * @param element The parent element.
   */
  private childrenOf(element: UmlElement): ModelTreeNode[] {
    const model = this.activeModel.model;
    if (!model) {
      return [...element.children];
    }
    return [
      ...element.children,
      ...model.diagramsFor(element.id),
      ...this.orphansUnder(model, element),
    ];
  }

  /**
   * Returns the orphaned diagrams to show under `element`, which is only the
   * model root.
   * @param model The active model.
   * @param element The element whose children are being computed.
   */
  private orphansUnder(model: PapyrusModel, element: UmlElement): Diagram[] {
    return element === model.root ? model.orphanDiagrams() : [];
  }

  /**
   * Builds the tree item for a semantic element.
   * @param element The element to render.
   */
  private elementItem(element: UmlElement): vscode.TreeItem {
    const item = new vscode.TreeItem(
      this.presentation.label(element),
      this.collapsibleState(element),
    );
    item.id = element.id;
    item.description = this.presentation.description(element);
    item.iconPath = UmlElementIcons.forMetaclass(element.metaclass);
    item.contextValue = element.isComment ? ContextValues.comment : ContextValues.element;
    item.tooltip = element.name ?? element.metaclass;
    if (element.isComment) {
      item.command = {
        command: CommandIds.openCommentBody,
        title: "Edit Comment Body",
        arguments: [element.id],
      };
    }
    return item;
  }

  /**
   * Builds the tree item for a diagram leaf.
   * @param diagram The diagram to render.
   */
  private static diagramItem(diagram: Diagram): vscode.TreeItem {
    const item = new vscode.TreeItem(
      diagram.name || diagram.kind,
      vscode.TreeItemCollapsibleState.None,
    );
    item.id = diagram.id;
    item.description = diagram.kind;
    item.iconPath = new vscode.ThemeIcon(DIAGRAM_ICON);
    item.contextValue = ContextValues.diagram;
    item.tooltip = diagram.name ? `${diagram.name} — ${diagram.kind}` : diagram.kind;
    return item;
  }

  /**
   * Chooses whether an element is expandable and, if so, initially collapsed. An
   * element is expandable when it has semantic children or diagrams placed on it.
   * @param element The element to inspect.
   */
  private collapsibleState(element: UmlElement): vscode.TreeItemCollapsibleState {
    if (this.childrenOf(element).length === 0) {
      return vscode.TreeItemCollapsibleState.None;
    }
    return element.metaclass === "Model"
      ? vscode.TreeItemCollapsibleState.Expanded
      : vscode.TreeItemCollapsibleState.Collapsed;
  }
}
