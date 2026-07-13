import { SourceRange } from "../model/SourceRange";

/**
 * A single surgical replacement of one {@link SourceRange} with new text.
 *
 * Editors in the domain layer never re-serialize a document; they emit
 * {@link XmlTextEdit}s that the presentation layer translates into a
 * `vscode.WorkspaceEdit`. This keeps write-back minimal and preserves the exact
 * formatting Papyrus expects.
 */
export class XmlTextEdit {
  /** The span of source text to replace. */
  public readonly range: SourceRange;

  /** The text to insert in place of {@link range}. */
  public readonly replacement: string;

  /**
   * Creates an edit that replaces `range` with `replacement`.
   * @param range Span to replace; may be empty for a pure insertion.
   * @param replacement Text to write in place of the range.
   */
  public constructor(range: SourceRange, replacement: string) {
    this.range = range;
    this.replacement = replacement;
  }

  /**
   * Applies this edit to `text` and returns the result. Intended for unit tests
   * and headless usage; in the editor a `vscode.WorkspaceEdit` is used instead
   * so that the change participates in undo and dirty-state tracking.
   * @param text The original source text.
   */
  public applyTo(text: string): string {
    return text.slice(0, this.range.start) + this.replacement + text.slice(this.range.end);
  }
}
