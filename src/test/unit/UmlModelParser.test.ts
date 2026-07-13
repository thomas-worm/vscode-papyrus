import * as assert from "assert";
import { CommentBodyEditor } from "../../domain/editing/CommentBodyEditor";
import { UmlModelParser } from "../../domain/parsing/UmlModelParser";
import { readSampleUml, SampleIds, SAMPLE_UML_PATH } from "../support/fixtures";

describe("UmlModelParser", () => {
  const parser = new UmlModelParser();
  const text = readSampleUml();
  const model = parser.parse(SAMPLE_UML_PATH, text);

  it("roots the tree at the uml:Model element", () => {
    assert.strictEqual(model.root.metaclass, "Model");
    assert.strictEqual(model.root.name, "example");
    assert.strictEqual(model.root.id, SampleIds.model);
    assert.strictEqual(model.name, "example");
  });

  it("indexes every element by its xmi:id", () => {
    const pkg = model.findById(SampleIds.documentationPackage);
    assert.ok(pkg, "Documentation package should be indexed");
    assert.strictEqual(pkg?.metaclass, "Package");
    assert.strictEqual(pkg?.name, "Documentation");
  });

  it("resolves metaclasses from xmi:type for contained elements", () => {
    assert.strictEqual(model.findById(SampleIds.administratorActor)?.metaclass, "Actor");
    assert.strictEqual(model.findById(SampleIds.systemXComponent)?.metaclass, "Component");
    assert.strictEqual(model.findById(SampleIds.administratorActor)?.name, "Administrator");
  });

  it("includes package imports as structural elements", () => {
    const imports = model.root.children.filter((child) => child.metaclass === "PackageImport");
    assert.strictEqual(imports.length, 1);
  });

  it("recognizes comments and reads their annotated element", () => {
    const comment = model.findById(SampleIds.aboutComment);
    assert.ok(comment);
    assert.strictEqual(comment?.isComment, true);
    assert.strictEqual(comment?.name, undefined);
    assert.strictEqual(
      comment?.attribute("annotatedElement")?.rawValue,
      SampleIds.documentationPackage,
    );
  });

  it("decodes comment bodies including XML entities", () => {
    const comment = model.findById(SampleIds.aboutComment);
    assert.ok(comment);
    const body = new CommentBodyEditor().readBody(comment as NonNullable<typeof comment>);
    assert.ok(body.startsWith("**About arc42**"), "body should start with the arc42 heading");
    assert.ok(body.includes("<https://arc42.org>"), "entities should be decoded to angle brackets");
  });

  it("nests comments that are contained by other comments", () => {
    const nested = model.findById(SampleIds.nestedComment);
    assert.ok(nested, "nested comment should be reachable");
    assert.strictEqual(nested?.isComment, true);
    assert.strictEqual(nested?.attribute("annotatedElement"), undefined);
  });

  it("captures element source ranges that slice back to the original markup", () => {
    const actor = model.findById(SampleIds.administratorActor);
    assert.ok(actor);
    const markup = actor?.source.range.slice(text) ?? "";
    assert.ok(markup.startsWith("<packagedElement"));
    assert.ok(markup.includes('name="Administrator"'));
  });
});
