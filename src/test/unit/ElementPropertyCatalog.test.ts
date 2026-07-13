import * as assert from "assert";
import { AttributeEditor } from "../../domain/editing/AttributeEditor";
import { ElementPropertyCatalog } from "../../domain/editing/ElementPropertyCatalog";
import { PapyrusModel } from "../../domain/model/PapyrusModel";
import { UmlElement } from "../../domain/model/UmlElement";
import { UmlModelParser } from "../../domain/parsing/UmlModelParser";
import { readSampleUml, SampleIds, SAMPLE_UML_PATH } from "../support/fixtures";

describe("ElementPropertyCatalog", () => {
  const parser = new UmlModelParser();
  const catalog = new ElementPropertyCatalog(new AttributeEditor());

  /** Parses the sample model fresh. */
  function model(text: string): PapyrusModel {
    return parser.parse(SAMPLE_UML_PATH, text);
  }

  /**
   * Returns the element with the given id, failing the test when it is absent.
   * @param source The model to search.
   * @param id The element's `xmi:id`.
   */
  function element(source: PapyrusModel, id: string): UmlElement {
    const found = source.findById(id);
    assert.ok(found, `element ${id} should exist`);
    return found as UmlElement;
  }

  /**
   * Looks up a field by key in a list, failing when it is missing.
   * @param source The model to read.
   * @param id The element's id.
   * @param key The property key.
   */
  function field(source: PapyrusModel, id: string, key: string) {
    const match = catalog.fieldsFor(element(source, id)).find((candidate) => candidate.key === key);
    assert.ok(match, `field ${key} should be present`);
    return match;
  }

  it("exposes name, visibility and URI for a package", () => {
    const source = model(readSampleUml());
    const keys = catalog
      .fieldsFor(element(source, SampleIds.documentationPackage))
      .map((f) => f.key);
    assert.deepStrictEqual(keys, ["name", "visibility", "URI"]);
  });

  it("exposes isAbstract for a component but not a URI", () => {
    const source = model(readSampleUml());
    const keys = catalog.fieldsFor(element(source, SampleIds.systemXComponent)).map((f) => f.key);
    assert.deepStrictEqual(keys, ["name", "visibility", "isAbstract"]);
  });

  it("exposes no attribute properties for a comment", () => {
    const source = model(readSampleUml());
    assert.deepStrictEqual(catalog.fieldsFor(element(source, SampleIds.aboutComment)), []);
  });

  it("defaults visibility to public and abstract to false when absent", () => {
    const source = model(readSampleUml());
    assert.strictEqual(field(source, SampleIds.documentationPackage, "visibility").value, "public");
    assert.strictEqual(field(source, SampleIds.systemXComponent, "isAbstract").value, "false");
  });

  it("writes a non-default visibility as an attribute", () => {
    const text = readSampleUml();
    const edit = catalog.edit(
      element(model(text), SampleIds.documentationPackage),
      text,
      "visibility",
      "private",
    );
    assert.ok(edit);
    const edited = edit.applyTo(text);
    assert.strictEqual(
      field(model(edited), SampleIds.documentationPackage, "visibility").value,
      "private",
    );
  });

  it("removes the attribute when a value returns to its default", () => {
    const text = readSampleUml();
    const withPrivate = catalog
      .edit(element(model(text), SampleIds.documentationPackage), text, "visibility", "private")
      ?.applyTo(text);
    assert.ok(withPrivate);
    const backToPublic = catalog
      .edit(
        element(model(withPrivate), SampleIds.documentationPackage),
        withPrivate,
        "visibility",
        "public",
      )
      ?.applyTo(withPrivate);
    assert.ok(backToPublic);
    assert.strictEqual(
      element(model(backToPublic), SampleIds.documentationPackage).attribute("visibility"),
      undefined,
    );
  });

  it("toggles isAbstract on a component and round-trips", () => {
    const text = readSampleUml();
    const edited = catalog
      .edit(element(model(text), SampleIds.systemXComponent), text, "isAbstract", "true")
      ?.applyTo(text);
    assert.ok(edited);
    assert.ok(edited.includes('isAbstract="true"'));
    assert.strictEqual(
      field(model(edited), SampleIds.systemXComponent, "isAbstract").value,
      "true",
    );
  });

  it("edits an existing empty URI in place", () => {
    const text = readSampleUml();
    const edited = catalog
      .edit(element(model(text), SampleIds.introductionPackage), text, "URI", "urn:example:intro")
      ?.applyTo(text);
    assert.ok(edited);
    assert.strictEqual(
      field(model(edited), SampleIds.introductionPackage, "URI").value,
      "urn:example:intro",
    );
  });

  it("ignores edits for properties that do not apply", () => {
    const source = model(readSampleUml());
    assert.strictEqual(
      catalog.edit(element(source, SampleIds.aboutComment), source.text, "name", "x"),
      undefined,
    );
  });
});
