/**
 * Identifiers contributed in `package.json`, gathered in one place so the
 * TypeScript code and the manifest cannot drift apart.
 */

/** Command identifiers registered by the extension. */
export const CommandIds = {
  /** Rescans the workspace for models. */
  refreshModels: "papyrus.refreshModels",
  /** Selects the active model from the model selector. */
  selectModel: "papyrus.selectModel",
  /** Opens a comment's body in a Markdown editor. */
  openCommentBody: "papyrus.openCommentBody",
  /** Selects an element and shows its properties. */
  revealElement: "papyrus.revealElement",
} as const;

/** View identifiers contributed by the extension. */
export const ViewIds = {
  /** The model selector tree in the activity bar. */
  models: "papyrusModels",
  /** The element hierarchy tree in the activity bar. */
  modelExplorer: "papyrusModelExplorer",
  /** The properties webview in the panel area. */
  properties: "papyrusPropertiesView",
} as const;

/** Tree-item `contextValue`s used to gate context-menu and inline commands. */
export const ContextValues = {
  /** A discoverable model in the selector. */
  model: "papyrusModel",
  /** A comment element in the explorer. */
  comment: "papyrusComment",
  /** Any non-comment element in the explorer. */
  element: "papyrusElement",
  /** A diagram leaf in the explorer. */
  diagram: "papyrusDiagram",
} as const;

/** URI scheme of the virtual Markdown documents that edit comment bodies. */
export const COMMENT_SCHEME = "papyrus-comment";
