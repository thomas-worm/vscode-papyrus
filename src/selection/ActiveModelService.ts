import * as vscode from "vscode";
import { PapyrusModel } from "../domain/model/PapyrusModel";
import { UmlElement } from "../domain/model/UmlElement";
import { ModelLoader } from "../workspace/ModelLoader";

/**
 * Holds the single model the user is currently working on and the element
 * selected within it, and notifies views when either changes.
 *
 * The service is the shared source of truth for the explorer and the properties
 * view; it also reloads the active model after edits so every view sees the same
 * freshly parsed tree.
 */
export class ActiveModelService {
  /** Loader used to (re)read the active model. */
  private readonly loader: ModelLoader;

  /** The currently active model, or `undefined` when none is selected. */
  private currentModel: PapyrusModel | undefined;

  /** The `xmi:id` of the selected element, retained across reloads. */
  private currentElementId: string | undefined;

  /**
   * Path of the model the user last asked to make active, set synchronously
   * before loading. A selection always wins over a background reload, which
   * defers to this intent so it can never clobber a model switch in progress.
   */
  private intendedFilePath: string | undefined;

  /** Monotonic token identifying the latest reload, used to drop stale ones. */
  private reloadToken = 0;

  /** Emitter backing {@link onDidChangeActiveModel}. */
  private readonly modelChanged = new vscode.EventEmitter<PapyrusModel | undefined>();

  /** Emitter backing {@link onDidChangeActiveElement}. */
  private readonly elementChanged = new vscode.EventEmitter<UmlElement | undefined>();

  /** Fires when the active model is selected, cleared or reloaded. */
  public readonly onDidChangeActiveModel = this.modelChanged.event;

  /** Fires when the selected element changes or is re-resolved after a reload. */
  public readonly onDidChangeActiveElement = this.elementChanged.event;

  /**
   * Creates the service.
   * @param loader Loader used to read models from disk or open editors.
   */
  public constructor(loader: ModelLoader) {
    this.loader = loader;
  }

  /** The currently active model, or `undefined`. */
  public get model(): PapyrusModel | undefined {
    return this.currentModel;
  }

  /** The currently selected element, or `undefined`. */
  public get activeElement(): UmlElement | undefined {
    return this.currentElementId ? this.currentModel?.findById(this.currentElementId) : undefined;
  }

  /**
   * Loads `uri` and makes it the active model, clearing any element selection.
   * @param uri The `.uml` file to activate.
   */
  public async setActiveModel(uri: vscode.Uri): Promise<void> {
    const filePath = uri.fsPath;
    this.intendedFilePath = filePath;
    let model: PapyrusModel;
    try {
      model = await this.loader.load(uri);
    } catch (error) {
      if (this.intendedFilePath === filePath) {
        this.intendedFilePath = this.currentModel?.filePath;
      }
      throw error;
    }
    if (this.intendedFilePath !== filePath) {
      return;
    }
    this.currentModel = model;
    this.currentElementId = undefined;
    this.modelChanged.fire(this.currentModel);
    this.elementChanged.fire(undefined);
  }

  /**
   * Selects an element within the active model.
   * @param elementId The element's `xmi:id`, or `undefined` to clear the selection.
   */
  public setActiveElement(elementId: string | undefined): void {
    this.currentElementId = elementId;
    this.elementChanged.fire(this.activeElement);
  }

  /**
   * Reloads the active model from its document, preserving the element selection
   * by re-resolving it from its id. Does nothing when no model is active, when a
   * model switch is pending, or when the reload is superseded or fails.
   */
  public async reload(): Promise<void> {
    if (!this.currentModel) {
      return;
    }
    const filePath = this.currentModel.filePath;
    if (this.intendedFilePath !== filePath) {
      return;
    }
    const token = ++this.reloadToken;
    const reloaded = await this.loadOrNull(vscode.Uri.file(filePath));
    if (!reloaded || token !== this.reloadToken || this.intendedFilePath !== filePath) {
      return;
    }
    this.currentModel = reloaded;
    this.modelChanged.fire(this.currentModel);
    this.elementChanged.fire(this.activeElement);
  }

  /**
   * Loads a model, returning `undefined` instead of throwing so a failed reload
   * (for example after the file was deleted) never rejects or drops a concurrent
   * selection.
   * @param uri The `.uml` file to load.
   */
  private async loadOrNull(uri: vscode.Uri): Promise<PapyrusModel | undefined> {
    try {
      return await this.loader.load(uri);
    } catch {
      return undefined;
    }
  }

  /** Releases the event emitters. */
  public dispose(): void {
    this.modelChanged.dispose();
    this.elementChanged.dispose();
  }
}
