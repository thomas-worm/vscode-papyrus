/**
 * A half-open character span `[start, end)` inside a model's source text.
 *
 * Ranges are the currency of surgical editing: every edit the extension performs
 * is expressed as a replacement of one {@link SourceRange}, leaving every other
 * byte of the `.uml` file untouched.
 */
export class SourceRange {
  /** Character offset of the first character in the span (inclusive). */
  public readonly start: number;

  /** Character offset one past the last character in the span (exclusive). */
  public readonly end: number;

  /**
   * Creates a range spanning `[start, end)`.
   * @param start Inclusive start offset.
   * @param end Exclusive end offset; must not be smaller than `start`.
   */
  public constructor(start: number, end: number) {
    if (end < start) {
      throw new RangeError(`Invalid source range: end (${end}) precedes start (${start}).`);
    }
    this.start = start;
    this.end = end;
  }

  /** Creates a zero-width range positioned at `offset`, used for insertions. */
  public static at(offset: number): SourceRange {
    return new SourceRange(offset, offset);
  }

  /** Number of characters covered by the range. */
  public get length(): number {
    return this.end - this.start;
  }

  /** Whether the range covers no characters (an insertion point). */
  public get isEmpty(): boolean {
    return this.length === 0;
  }

  /** Returns the substring of `text` covered by this range. */
  public slice(text: string): string {
    return text.slice(this.start, this.end);
  }
}
