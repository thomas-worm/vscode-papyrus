/**
 * Encoding and decoding of the five predefined XML entities.
 *
 * Papyrus stores comment bodies and element names as XML character data, so the
 * extension must translate between the plain text a user edits and the
 * entity-encoded form persisted on disk. Only the predefined entities are
 * handled; numeric character references are left untouched on decode because
 * Papyrus never emits them for these fields.
 *
 * Decode expands all five entities so text always displays correctly, while
 * encode escapes only the two that character data requires (`&` and `<`).
 * Papyrus itself is inconsistent — it writes `>` both literally and as `&gt;` —
 * so no stateless encoder can byte-match every input; saving an edited body may
 * therefore normalize a redundant `&gt;`, `&quot;` or `&apos;` to its literal
 * character. The result is always valid and semantically identical.
 */
export class XmlText {
  /**
   * Ordered replacements applied when encoding text into XML character data.
   * Only `&` and `<` are escaped, matching Papyrus, which leaves `>` literal.
   */
  private static readonly ENCODE_RULES: ReadonlyArray<readonly [RegExp, string]> = [
    [/&/g, "&amp;"],
    [/</g, "&lt;"],
  ];

  /** Ordered replacements applied when decoding XML character data into text. */
  private static readonly DECODE_RULES: ReadonlyArray<readonly [RegExp, string]> = [
    [/&lt;/g, "<"],
    [/&gt;/g, ">"],
    [/&quot;/g, '"'],
    [/&apos;/g, "'"],
    [/&amp;/g, "&"],
  ];

  /**
   * Encodes plain text into XML character data, matching Papyrus' convention of
   * escaping `&` and `<` while leaving `>` literal. The ampersand rule runs first
   * so that already literal `&` characters are not double-escaped.
   * @param text Plain text to encode.
   */
  public static encode(text: string): string {
    return XmlText.ENCODE_RULES.reduce(
      (result, [pattern, replacement]) => result.replace(pattern, replacement),
      text,
    );
  }

  /**
   * Decodes XML character data into plain text. The ampersand rule runs last so
   * that sequences such as `&amp;lt;` decode to the literal text `&lt;`.
   * @param text Entity-encoded text to decode.
   */
  public static decode(text: string): string {
    return XmlText.DECODE_RULES.reduce(
      (result, [pattern, replacement]) => result.replace(pattern, replacement),
      text,
    );
  }

  /** Encodes a value for use inside a double-quoted XML attribute. */
  public static encodeAttribute(value: string): string {
    return XmlText.encode(value).replace(/"/g, "&quot;");
  }
}
