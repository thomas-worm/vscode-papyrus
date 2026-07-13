import { SourceRange } from "./SourceRange";

/**
 * The source-level location of a single XML attribute on an element's start tag.
 *
 * Both the value span and the whole-attribute span are retained so that editors
 * can either replace a value in place or remove the attribute entirely without
 * re-parsing.
 */
export interface AttributeSlot {
  /** Attribute name exactly as written, e.g. `xmi:id` or `annotatedElement`. */
  readonly name: string;

  /** Attribute value exactly as written in the source, still entity-encoded. */
  readonly rawValue: string;

  /** Span of the value text between the quotes, excluding the quotes. */
  readonly valueRange: SourceRange;

  /** Span of the whole `name="value"` attribute, excluding surrounding whitespace. */
  readonly range: SourceRange;
}

/**
 * The source-level location of a `uml:Comment`'s `<body>` child element.
 *
 * Comment bodies are the one field the extension edits as free text, so their
 * exact shape on disk (empty, self-closing, or populated) must be captured to
 * reproduce Papyrus-compatible output.
 */
export interface CommentBodySlot {
  /** Full span of the `<body>…</body>` (or `<body/>`) element. */
  readonly elementRange: SourceRange;

  /** Span of the character data to replace; empty when the body has no text. */
  readonly contentRange: SourceRange;

  /** Whether the body is written as a self-closing `<body/>` tag. */
  readonly selfClosing: boolean;

  /** Current body text exactly as written in the source, still entity-encoded. */
  readonly rawText: string;
}

/**
 * All source-level information the editors need to modify an element in place.
 *
 * This is the boundary that keeps the concrete XML parser out of the rest of the
 * domain: everything downstream sees plain character offsets, never parser AST
 * nodes.
 */
export interface ElementSource {
  /** Full span of the element, from its start tag to its end tag. */
  readonly range: SourceRange;

  /** The element's tag name exactly as written, e.g. `ownedComment`. */
  readonly tagName: string;

  /** Whether the element is written as a self-closing `<tag/>` with no children. */
  readonly selfClosing: boolean;

  /** Attributes on the start tag, keyed by their written name. */
  readonly attributes: ReadonlyMap<string, AttributeSlot>;

  /** Offset just after the last attribute, used as the insertion point for new attributes. */
  readonly attributesEnd: number;

  /** Offset just after the start tag's closing `>`, used to insert child elements. */
  readonly startTagEnd: number;

  /** Location of the `<body>` child, present only for `uml:Comment` elements. */
  readonly commentBody?: CommentBodySlot;
}
