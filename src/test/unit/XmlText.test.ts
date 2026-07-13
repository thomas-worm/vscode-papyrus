import * as assert from "assert";
import { XmlText } from "../../domain/editing/XmlText";

describe("XmlText", () => {
  it("escapes ampersand and less-than but leaves greater-than literal", () => {
    assert.strictEqual(XmlText.encode("a & <b>"), "a &amp; &lt;b>");
  });

  it("decodes the ampersand after other entities", () => {
    assert.strictEqual(XmlText.decode("a &amp; &lt;b&gt;"), "a & <b>");
  });

  it("round-trips text through encode and decode", () => {
    const original = "Mix & match <tags> with \"quotes\" and 'apostrophes'.";
    assert.strictEqual(XmlText.decode(XmlText.encode(original)), original);
  });

  it("does not double-escape literal ampersands", () => {
    assert.strictEqual(XmlText.encode("&amp;"), "&amp;amp;");
    assert.strictEqual(XmlText.decode("&amp;amp;"), "&amp;");
  });

  it("escapes quotes when encoding attribute values", () => {
    assert.strictEqual(XmlText.encodeAttribute('say "hi"'), "say &quot;hi&quot;");
  });
});
