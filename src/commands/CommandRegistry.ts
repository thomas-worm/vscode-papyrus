import * as vscode from "vscode";
import { CommandIds } from "../common/Contributions";
import { CommentUri } from "../comments/CommentUri";
import { UmlElement } from "../domain/model/UmlElement";
import { ModelSelectorProvider } from "../explorer/ModelSelectorProvider";
import { ActiveModelService } from "../selection/ActiveModelService";

/**
 * Registers the extension's commands and binds them to the services that carry
 * out the work.
 *
 * Each command is a thin adapter: it validates its arguments and delegates to a
 * service, keeping user-visible error handling in one place.
 */
export class CommandRegistry {
  /** Source of the active model and selection. */
  private readonly activeModel: ActiveModelService;

  /** Model selector, refreshed when the workspace is rescanned. */
  private readonly selector: ModelSelectorProvider;

  /**
   * Creates the registry.
   * @param activeModel Source of the active model and selection.
   * @param selector Model selector to refresh on rescan.
   */
  public constructor(activeModel: ActiveModelService, selector: ModelSelectorProvider) {
    this.activeModel = activeModel;
    this.selector = selector;
  }

  /**
   * Registers every command and returns a disposable that unregisters them.
   */
  public register(): vscode.Disposable {
    return vscode.Disposable.from(
      vscode.commands.registerCommand(CommandIds.refreshModels, () => this.selector.refresh()),
      vscode.commands.registerCommand(CommandIds.selectModel, (uri: vscode.Uri) =>
        this.selectModel(uri),
      ),
      vscode.commands.registerCommand(CommandIds.revealElement, (id: string) =>
        this.activeModel.setActiveElement(id),
      ),
      vscode.commands.registerCommand(CommandIds.openCommentBody, (target: string | UmlElement) =>
        this.openCommentBody(CommandRegistry.elementId(target)),
      ),
    );
  }

  /**
   * Activates the model at `uri`, surfacing load failures to the user.
   * @param uri The `.uml` file to activate.
   */
  private async selectModel(uri: vscode.Uri): Promise<void> {
    try {
      await this.activeModel.setActiveModel(uri);
    } catch (error) {
      await vscode.window.showErrorMessage(
        `Failed to open model: ${CommandRegistry.reason(error)}`,
      );
    }
  }

  /**
   * Opens a comment's body in a Markdown editor and selects the comment.
   * @param id The comment's `xmi:id`.
   */
  private async openCommentBody(id: string): Promise<void> {
    const model = this.activeModel.model;
    const comment = model?.findById(id);
    if (!model || !comment || !comment.isComment) {
      return;
    }
    this.activeModel.setActiveElement(id);
    const uri = CommentUri.forComment(model.filePath, id);
    await vscode.window.showTextDocument(uri, { preview: false });
  }

  /**
   * Normalizes a command argument to an element id, accepting either the id
   * passed by a tree item's command or the {@link UmlElement} passed by a
   * context-menu contribution.
   * @param target The command argument.
   */
  private static elementId(target: string | UmlElement): string {
    return typeof target === "string" ? target : target.id;
  }

  /**
   * Extracts a human-readable reason from an unknown thrown value.
   * @param error The caught value.
   */
  private static reason(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
