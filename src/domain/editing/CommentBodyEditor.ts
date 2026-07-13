import { SourceRange } from "../model/SourceRange";
import { UmlElement } from "../model/UmlElement";
import { XmlText } from "./XmlText";
import { XmlTextEdit } from "./XmlTextEdit";

/**
 * Reads and writes the Markdown body of a `uml:Comment`.
 *
 * The body is stored as entity-encoded character data inside a `<body>` child
 * element. This editor decodes it for display and re-encodes edits into a single
 * minimal replacement, handling the empty, self-closing and absent forms.
 */
export class CommentBodyEditor {
  /**
   * Returns the comment's body as plain Markdown text, or an empty string when
   * the comment has no body.
   * @param element The comment element.
   */
  public readBody(element: UmlElement): string {
    const slot = element.source.commentBody;
    return slot ? XmlText.decode(slot.rawText) : "";
  }

  /**
   * Produces an edit that replaces the comment's body with `markdown`.
   * @param element The comment element.
   * @param text The full model source, needed to add a body to a self-closing comment.
   * @param markdown The new body as plain Markdown text.
   */
  public setBody(element: UmlElement, text: string, markdown: string): XmlTextEdit {
    const encoded = XmlText.encode(markdown);
    const slot = element.source.commentBody;
    if (slot) {
      return slot.selfClosing
        ? new XmlTextEdit(slot.elementRange, `<body>${encoded}</body>`)
        : new XmlTextEdit(slot.contentRange, encoded);
    }
    return this.addBody(element, text, encoded);
  }

  /**
   * Produces an edit that adds a `<body>` element to a comment that has none,
   * expanding a self-closing comment tag when necessary so the body nests inside.
   * @param element The comment element.
   * @param text The full model source.
   * @param encoded The already XML-encoded body text.
   */
  private addBody(element: UmlElement, text: string, encoded: string): XmlTextEdit {
    const source = element.source;
    if (!source.selfClosing) {
      const insertion = SourceRange.at(source.startTagEnd);
      return new XmlTextEdit(insertion, `<body>${encoded}</body>`);
    }
    const openTag = source.range.slice(text);
    const tagName = openTag.match(/^<\s*([^\s/>]+)/)?.[1] ?? source.tagName;
    const rewritten = openTag.replace(/\s*\/\s*>\s*$/, `><body>${encoded}</body></${tagName}>`);
    return new XmlTextEdit(source.range, rewritten);
  }
}
