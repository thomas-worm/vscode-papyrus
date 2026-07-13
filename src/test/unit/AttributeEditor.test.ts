import * as assert from "assert";
import { AttributeEditor } from "../../domain/editing/AttributeEditor";
import { PapyrusModel } from "../../domain/model/PapyrusModel";
import { UmlElement } from "../../domain/model/UmlElement";
import { UmlModelParser } from "../../domain/parsing/UmlModelParser";
import { readSampleUml, SampleIds, SAMPLE_UML_PATH } from "../support/fixtures";

describe("AttributeEditor", () => {
  const parser = new UmlModelParser();
  const editor = new AttributeEditor();

  /** Parses the sample model and returns it alongside its source text. */
  function loadModel(): { model: PapyrusModel; text: string } {
    const text = readSampleUml();
    return { model: parser.parse(SAMPLE_UML_PATH, text), text };
  }

  /**
   * Returns the element with the given id, failing the test when it is absent.
   * @param model The model to search.
   * @param id The element's `xmi:id`.
   */
  function require(model: PapyrusModel, id: string): UmlElement {
    const element = model.findById(id);
    assert.ok(element, `element ${id} should exist`);
    return element as UmlElement;
  }

  it("renames a named element and touches nothing else", () => {
    const { model, text } = loadModel();
    const component = require(model, SampleIds.systemXComponent);

    const edited = editor.setName(component, "System Y").applyTo(text);

    assert.ok(edited.includes('name="System Y"'));
    assert.ok(!edited.includes('name="System X"'));
    assert.strictEqual(edited.replace('name="System Y"', 'name="System X"'), text);
  });

  it("XML-encodes names that contain markup characters", () => {
    const { model, text } = loadModel();
    const component = require(model, SampleIds.systemXComponent);

    const edited = editor.setName(component, "A & B <C>").applyTo(text);
    const reparsed = parser.parse(SAMPLE_UML_PATH, edited);

    assert.ok(edited.includes('name="A &amp; B &lt;C>"'));
    assert.strictEqual(reparsed.findById(SampleIds.systemXComponent)?.name, "A & B <C>");
  });

  it("changes an existing annotatedElement reference", () => {
    const { model, text } = loadModel();
    const comment = require(model, SampleIds.aboutComment);

    const edited = editor
      .setAnnotatedElement(comment, text, SampleIds.introductionPackage)
      .applyTo(text);
    const reparsed = parser.parse(SAMPLE_UML_PATH, edited);

    assert.strictEqual(
      reparsed.findById(SampleIds.aboutComment)?.attribute("annotatedElement")?.rawValue,
      SampleIds.introductionPackage,
    );
  });

  it("clears an annotatedElement reference by removing the attribute", () => {
    const { model, text } = loadModel();
    const comment = require(model, SampleIds.aboutComment);

    const edited = editor.setAnnotatedElement(comment, text, undefined).applyTo(text);
    const reparsed = parser.parse(SAMPLE_UML_PATH, edited);
    const editedComment = reparsed.findById(SampleIds.aboutComment);

    assert.strictEqual(editedComment?.attribute("annotatedElement"), undefined);
    assert.ok(edited.length < text.length, "removing an attribute shortens the file");
    assert.ok(
      !editedComment?.source.range.slice(edited).includes("annotatedElement"),
      "the edited comment's markup no longer mentions annotatedElement",
    );
  });

  it("inserts annotatedElement when the comment has none", () => {
    const { model, text } = loadModel();
    const comment = require(model, SampleIds.nestedComment);
    assert.strictEqual(comment.attribute("annotatedElement"), undefined);

    const edited = editor
      .setAnnotatedElement(comment, text, SampleIds.systemXComponent)
      .applyTo(text);
    const reparsed = parser.parse(SAMPLE_UML_PATH, edited);

    assert.strictEqual(
      reparsed.findById(SampleIds.nestedComment)?.attribute("annotatedElement")?.rawValue,
      SampleIds.systemXComponent,
    );
  });

  it("inserts an attribute without a double space when a space precedes '>'", () => {
    const text =
      '<uml:Model xmlns:uml="x" xmi:id="_m">' +
      '<ownedComment xmi:type="uml:Comment" xmi:id="_c" ></ownedComment>' +
      "</uml:Model>";
    const comment = require(parser.parse(SAMPLE_UML_PATH, text), "_c");

    const edited = editor.setAnnotatedElement(comment, text, "_m").applyTo(text);

    assert.ok(edited.includes('xmi:id="_c" annotatedElement="_m"'));
    assert.ok(!/ {2}/.test(edited.slice(edited.indexOf("<ownedComment"))));
  });
});
