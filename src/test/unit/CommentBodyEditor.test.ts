import * as assert from "assert";
import { CommentBodyEditor } from "../../domain/editing/CommentBodyEditor";
import { UmlElement } from "../../domain/model/UmlElement";
import { UmlModelParser } from "../../domain/parsing/UmlModelParser";
import { readSampleUml, SampleIds, SAMPLE_UML_PATH } from "../support/fixtures";

/** A minimal model wrapping a single self-closing bodyless comment. */
const SELF_CLOSING_COMMENT_MODEL =
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<uml:Model xmlns:uml="http://www.eclipse.org/uml2/5.0.0/UML" xmi:id="_m" name="m">\n' +
  '  <ownedComment xmi:type="uml:Comment" xmi:id="_c"/>\n' +
  "</uml:Model>\n";

describe("CommentBodyEditor", () => {
  const parser = new UmlModelParser();
  const editor = new CommentBodyEditor();

  /**
   * Parses the given source and returns the comment with the given id.
   * @param text The `.uml` source to parse.
   * @param id The comment's `xmi:id`.
   */
  function comment(text: string, id: string): UmlElement {
    const element = parser.parse(SAMPLE_UML_PATH, text).findById(id);
    assert.ok(element, `comment ${id} should exist`);
    return element as UmlElement;
  }

  it("round-trips a body containing markup and ampersands", () => {
    const text = readSampleUml();
    const target = comment(text, SampleIds.aboutComment);
    const newBody = "# Heading\n\nA <tag> with an & ampersand and a > bracket.";

    const edited = editor.setBody(target, text, newBody).applyTo(text);
    const reparsed = comment(edited, SampleIds.aboutComment);

    assert.strictEqual(editor.readBody(reparsed), newBody);
  });

  it("preserves every other comment when editing one body", () => {
    const text = readSampleUml();
    const target = comment(text, SampleIds.aboutComment);
    const untouchedBefore = editor.readBody(comment(text, SampleIds.nestedComment));

    const edited = editor.setBody(target, text, "changed").applyTo(text);
    const untouchedAfter = editor.readBody(comment(edited, SampleIds.nestedComment));

    assert.strictEqual(untouchedAfter, untouchedBefore);
  });

  it("escapes only ampersand and less-than, matching Papyrus", () => {
    const text = readSampleUml();
    const target = comment(text, SampleIds.aboutComment);

    const edited = editor.setBody(target, text, "<b> & </b>").applyTo(text);

    assert.ok(edited.includes("&lt;b> &amp; &lt;/b>"));
  });

  it("adds a body to a self-closing comment without losing the text", () => {
    const target = comment(SELF_CLOSING_COMMENT_MODEL, "_c");

    const edited = editor
      .setBody(target, SELF_CLOSING_COMMENT_MODEL, "hello")
      .applyTo(SELF_CLOSING_COMMENT_MODEL);
    const reparsed = comment(edited, "_c");

    assert.ok(edited.includes("<ownedComment"));
    assert.ok(edited.includes("<body>hello</body></ownedComment>"));
    assert.ok(!edited.includes("/><body>"), "the body must nest inside the comment");
    assert.strictEqual(editor.readBody(reparsed), "hello");
  });

  it("adds a body to a self-closing comment written with a space before the slash", () => {
    const model =
      '<uml:Model xmlns:uml="http://www.eclipse.org/uml2/5.0.0/UML" xmi:id="_m" name="m">' +
      '<ownedComment xmi:type="uml:Comment" xmi:id="_c" />' +
      "</uml:Model>";
    const target = comment(model, "_c");

    const edited = editor.setBody(target, model, "hi").applyTo(model);

    assert.ok(edited.includes('xmi:id="_c"><body>hi</body></ownedComment>'));
    assert.ok(!/ {2}/.test(edited), "no double or dangling spaces should remain");
    assert.strictEqual(editor.readBody(comment(edited, "_c")), "hi");
  });
});
