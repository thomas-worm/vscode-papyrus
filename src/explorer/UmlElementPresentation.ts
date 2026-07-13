import { CommentBodyEditor } from "../domain/editing/CommentBodyEditor";
import { UmlElement } from "../domain/model/UmlElement";

/** Maximum number of characters shown in a comment's tree label. */
const SNIPPET_LENGTH = 60;

/**
 * Computes the human-readable label and subtitle shown for an element in the
 * explorer tree.
 *
 * Named elements show their name with the metaclass as a subtitle; comments,
 * which have no name, show the first line of their body so they can be told
 * apart at a glance.
 */
export class UmlElementPresentation {
  /** Reader used to obtain a comment's body text for its label. */
  private readonly bodyEditor: CommentBodyEditor;

  /**
   * Creates the presentation helper.
   * @param bodyEditor Reader used to derive comment labels from their body.
   */
  public constructor(bodyEditor: CommentBodyEditor) {
    this.bodyEditor = bodyEditor;
  }

  /**
   * Returns the primary label for an element.
   * @param element The element to label.
   */
  public label(element: UmlElement): string {
    if (element.name) {
      return element.name;
    }
    if (element.isComment) {
      return this.commentSnippet(element);
    }
    return `«${element.metaclass}»`;
  }

  /**
   * Returns the subtitle for an element, or `undefined` when none applies.
   * @param element The element to describe.
   */
  public description(element: UmlElement): string | undefined {
    if (element.name) {
      return element.metaclass;
    }
    if (element.isComment) {
      return "Comment";
    }
    return undefined;
  }

  /**
   * Derives a single-line snippet from a comment's body.
   * @param element The comment element.
   */
  private commentSnippet(element: UmlElement): string {
    const body = this.bodyEditor.readBody(element);
    const firstLine = body
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line.length > 0);
    if (!firstLine) {
      return "(empty comment)";
    }
    return firstLine.length > SNIPPET_LENGTH
      ? `${firstLine.slice(0, SNIPPET_LENGTH - 1)}…`
      : firstLine;
  }
}
