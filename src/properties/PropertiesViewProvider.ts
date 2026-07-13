import * as vscode from "vscode";
import { AttributeEditor } from "../domain/editing/AttributeEditor";
import { ElementPropertyCatalog } from "../domain/editing/ElementPropertyCatalog";
import { XmlTextEdit } from "../domain/editing/XmlTextEdit";
import { PapyrusModel } from "../domain/model/PapyrusModel";
import { UmlElement } from "../domain/model/UmlElement";
import { CommandIds } from "../common/Contributions";
import { createNonce } from "../common/Nonce";
import { ActiveModelService } from "../selection/ActiveModelService";
import { ModelDocumentEditor } from "../workspace/ModelDocumentEditor";
import { buildAnnotationTree } from "./AnnotationTree";
import { PropertiesHtml } from "./PropertiesHtml";
import {
  AnnotationView,
  ElementViewModel,
  InboundMessage,
  OutboundMessage,
} from "./PropertiesProtocol";

/** Attribute name holding a comment's annotated-element reference. */
const ANNOTATED_ELEMENT = "annotatedElement";

/**
 * Backs the properties webview shown in the panel area.
 *
 * The provider mirrors the active element into an editable form and turns form
 * changes into surgical edits: attribute properties (name, visibility, …) via
 * the {@link ElementPropertyCatalog}, a comment's `annotatedElement` picked from
 * a hierarchy tree, or its body handed off to the Markdown editor. After every
 * edit the active model reloads, which re-posts the refreshed element.
 */
export class PropertiesViewProvider implements vscode.WebviewViewProvider {
  /** Source of the active model and selected element. */
  private readonly activeModel: ActiveModelService;

  /** Catalog of editable attribute properties. */
  private readonly properties: ElementPropertyCatalog;

  /** Editor used to change annotation references. */
  private readonly attributeEditor: AttributeEditor;

  /** Applies edits to the backing `.uml` document. */
  private readonly documentEditor: ModelDocumentEditor;

  /** The resolved webview view, or `undefined` before it is shown. */
  private view: vscode.WebviewView | undefined;

  /**
   * Creates the provider and re-posts the form whenever the selection changes.
   * @param activeModel Source of the active model and selection.
   * @param properties Catalog of editable attribute properties.
   * @param attributeEditor Editor for annotation references.
   * @param documentEditor Applies edits to the `.uml` document.
   */
  public constructor(
    activeModel: ActiveModelService,
    properties: ElementPropertyCatalog,
    attributeEditor: AttributeEditor,
    documentEditor: ModelDocumentEditor,
  ) {
    this.activeModel = activeModel;
    this.properties = properties;
    this.attributeEditor = attributeEditor;
    this.documentEditor = documentEditor;
    this.activeModel.onDidChangeActiveElement(() => this.postState());
  }

  /**
   * Initializes the webview when VS Code first reveals the panel.
   * @param webviewView The view to populate.
   */
  public resolveWebviewView(webviewView: vscode.WebviewView): void {
    this.view = webviewView;
    webviewView.webview.options = { enableScripts: true };
    webviewView.webview.html = PropertiesHtml.render(createNonce(), webviewView.webview.cspSource);
    webviewView.webview.onDidReceiveMessage((message: InboundMessage) =>
      this.handleMessage(message),
    );
    webviewView.onDidDispose(() => {
      this.view = undefined;
    });
  }

  /** Posts the current selection to the webview, if it is showing. */
  private postState(): void {
    if (!this.view) {
      return;
    }
    const model = this.activeModel.model;
    const element = this.activeModel.activeElement;
    const viewModel = model && element ? this.toViewModel(model, element) : null;
    const message: OutboundMessage = { type: "show", element: viewModel };
    void this.view.webview.postMessage(message);
  }

  /**
   * Handles a message from the webview.
   * @param message The inbound message.
   */
  private async handleMessage(message: InboundMessage): Promise<void> {
    switch (message.type) {
      case "ready":
        this.postState();
        return;
      case "setProperty":
        await this.setProperty(message.key, message.value);
        return;
      case "changeAnnotatedElement":
        await this.changeAnnotatedElement(message.targetId);
        return;
      case "editBody":
        await this.editBody();
        return;
    }
  }

  /**
   * Sets an attribute property of the active element to a new value.
   * @param key The property key.
   * @param value The new value.
   */
  private async setProperty(key: string, value: string): Promise<void> {
    const model = this.activeModel.model;
    const element = this.activeModel.activeElement;
    if (!model || !element) {
      return;
    }
    const edit = this.properties.edit(element, model.text, key, value);
    if (edit) {
      await this.applyEdit(model, edit);
    }
  }

  /**
   * Sets or clears the active comment's annotated element. Multi-valued
   * annotations are not edited here to avoid dropping the extra references.
   * @param targetId The referenced element's id, or `null` to clear it.
   */
  private async changeAnnotatedElement(targetId: string | null): Promise<void> {
    const model = this.activeModel.model;
    const element = this.activeModel.activeElement;
    if (!model || !element || !element.isComment || this.hasMultiValuedAnnotation(element)) {
      return;
    }
    const edit = this.attributeEditor.setAnnotatedElement(
      element,
      model.text,
      targetId ?? undefined,
    );
    await this.applyEdit(model, edit);
  }

  /**
   * Applies an edit and warns the user when it is rejected, so a silently
   * dropped change never looks like it succeeded.
   * @param model The model to edit.
   * @param edit The edit to apply.
   */
  private async applyEdit(model: PapyrusModel, edit: XmlTextEdit): Promise<void> {
    if (!(await this.documentEditor.apply(model, edit))) {
      await vscode.window.showWarningMessage(
        "The change could not be applied because the model changed. Please try again.",
      );
    }
  }

  /** Opens the active comment's body in the Markdown editor. */
  private async editBody(): Promise<void> {
    const element = this.activeModel.activeElement;
    if (element?.isComment) {
      await vscode.commands.executeCommand(CommandIds.openCommentBody, element.id);
    }
  }

  /**
   * Builds the editable view of an element.
   * @param model The active model, used to build the annotation tree.
   * @param element The selected element.
   */
  private toViewModel(model: PapyrusModel, element: UmlElement): ElementViewModel {
    return {
      id: element.id,
      metaclass: element.metaclass,
      isComment: element.isComment,
      properties: this.properties.fieldsFor(element),
      annotation: element.isComment ? this.annotationView(model, element) : null,
      canEditBody: element.isComment,
    };
  }

  /**
   * Builds the annotation editor state for a comment.
   * @param model The active model.
   * @param comment The comment element.
   */
  private annotationView(model: PapyrusModel, comment: UmlElement): AnnotationView {
    return {
      current: comment.attribute(ANNOTATED_ELEMENT)?.rawValue ?? null,
      multiValued: this.hasMultiValuedAnnotation(comment),
      root: buildAnnotationTree(model.root, comment.id),
    };
  }

  /**
   * Whether an element's `annotatedElement` attribute references more than one
   * element, i.e. holds several space-separated ids.
   * @param element The element to inspect.
   */
  private hasMultiValuedAnnotation(element: UmlElement): boolean {
    const value = element.attribute(ANNOTATED_ELEMENT)?.rawValue?.trim() ?? "";
    return /\s/.test(value);
  }
}
