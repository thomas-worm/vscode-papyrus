import * as assert from "assert";
import { ModelIdentity } from "../../domain/discovery/ModelIdentity";

describe("ModelIdentity", () => {
  it("recognizes a .uml file that has a Papyrus sibling", () => {
    const siblings = ["example.uml", "example.di", "example.notation", "example.aird"];
    assert.strictEqual(ModelIdentity.isModelResource("example.uml", siblings), true);
  });

  it("accepts a .pdst sibling on its own", () => {
    assert.strictEqual(ModelIdentity.isModelResource("m.uml", ["m.uml", "m.pdst"]), true);
  });

  it("rejects a bare .uml library with no companion files", () => {
    assert.strictEqual(ModelIdentity.isModelResource("library.uml", ["library.uml"]), false);
  });

  it("does not treat a sibling of a different base name as a companion", () => {
    assert.strictEqual(ModelIdentity.isModelResource("a.uml", ["a.uml", "b.di"]), false);
  });

  it("ignores non-model files", () => {
    assert.strictEqual(ModelIdentity.isModelFile("notes.txt"), false);
    assert.strictEqual(ModelIdentity.isModelFile("example.UML"), true);
  });

  it("derives the base name from a model file name", () => {
    assert.strictEqual(ModelIdentity.baseName("example.uml"), "example");
  });

  it("strips the final extension from a path", () => {
    assert.strictEqual(ModelIdentity.withoutExtension("/a/b/example.notation"), "/a/b/example");
    assert.strictEqual(ModelIdentity.withoutExtension("C:\\a\\example.aird"), "C:\\a\\example");
  });

  it("leaves an extensionless path unchanged", () => {
    assert.strictEqual(ModelIdentity.withoutExtension("/a/b/example"), "/a/b/example");
    assert.strictEqual(ModelIdentity.withoutExtension("/a.b/example"), "/a.b/example");
  });

  it("treats files that differ only by extension as companions", () => {
    assert.strictEqual(ModelIdentity.areCompanions("/a/example.notation", "/a/example.uml"), true);
    assert.strictEqual(ModelIdentity.areCompanions("/a/example.aird", "/a/other.uml"), false);
    assert.strictEqual(ModelIdentity.areCompanions("/a/example.uml", "/b/example.uml"), false);
  });
});
