import { PropertyField } from "../domain/editing/ElementPropertyCatalog";

/**
 * The typed message contract between the properties webview and the extension.
 *
 * Keeping both directions in one module lets the provider and the inline webview
 * script agree on message shapes without a shared bundler.
 */

/** A node in the element hierarchy shown by the annotation tree picker. */
export interface ElementNode {
  /** The element's `xmi:id`. */
  readonly id: string;

  /** Human-readable label, the element's name or metaclass. */
  readonly label: string;

  /** The element's metaclass, used to pick an icon. */
  readonly metaclass: string;

  /** Whether the node can be chosen as an annotation target. */
  readonly selectable: boolean;

  /** Contained child nodes, in document order. */
  readonly children: readonly ElementNode[];
}

/** The comment-only annotation editor state. */
export interface AnnotationView {
  /** The current `annotatedElement` target id, or `null`. */
  readonly current: string | null;

  /** Whether the annotation references several elements and is therefore read-only. */
  readonly multiValued: boolean;

  /** The model hierarchy to pick a target from, or `null` when unavailable. */
  readonly root: ElementNode | null;
}

/** The editable view of the selected element sent to the webview. */
export interface ElementViewModel {
  /** The element's `xmi:id`. */
  readonly id: string;

  /** The element's metaclass. */
  readonly metaclass: string;

  /** Whether the element is a comment, which enables body and annotation editing. */
  readonly isComment: boolean;

  /** The element's editable attribute properties with their current values. */
  readonly properties: readonly PropertyField[];

  /** The annotation editor state, present only for comments. */
  readonly annotation: AnnotationView | null;

  /** Whether the element's body can be edited in the Markdown editor. */
  readonly canEditBody: boolean;
}

/** Messages sent from the extension to the webview. */
export type OutboundMessage = { readonly type: "show"; readonly element: ElementViewModel | null };

/** Messages sent from the webview to the extension. */
export type InboundMessage =
  | { readonly type: "ready" }
  | { readonly type: "setProperty"; readonly key: string; readonly value: string }
  | { readonly type: "changeAnnotatedElement"; readonly targetId: string | null }
  | { readonly type: "editBody" };
