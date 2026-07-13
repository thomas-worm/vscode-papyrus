import * as assert from "assert";
import { UmlModelParser } from "../../domain/parsing/UmlModelParser";
import { buildAnnotationTree } from "../../properties/AnnotationTree";
import { ElementNode } from "../../properties/PropertiesProtocol";
import { readSampleUml, SampleIds, SAMPLE_UML_PATH } from "../support/fixtures";

describe("buildAnnotationTree", () => {
  const model = new UmlModelParser().parse(SAMPLE_UML_PATH, readSampleUml());

  /**
   * Finds the first node with the given id in a tree.
   * @param node The node to search from.
   * @param id The id to find.
   */
  function find(node: ElementNode, id: string): ElementNode | undefined {
    if (node.id === id) {
      return node;
    }
    for (const child of node.children) {
      const found = find(child, id);
      if (found) {
        return found;
      }
    }
    return undefined;
  }

  it("mirrors the model hierarchy from the root", () => {
    const tree = buildAnnotationTree(model.root, SampleIds.aboutComment);
    assert.strictEqual(tree.id, SampleIds.model);
    assert.strictEqual(tree.metaclass, "Model");
    assert.ok(tree.children.length > 0, "the root should have children");
  });

  it("preserves containment: the Documentation package nests under the root", () => {
    const tree = buildAnnotationTree(model.root, SampleIds.aboutComment);
    const documentation = find(tree, SampleIds.documentationPackage);
    assert.ok(documentation, "Documentation package should be in the tree");
    assert.ok(
      find(documentation as ElementNode, SampleIds.introductionPackage),
      "Introduction package should nest under Documentation",
    );
  });

  it("marks the annotating comment itself as not selectable", () => {
    const tree = buildAnnotationTree(model.root, SampleIds.aboutComment);
    const self = find(tree, SampleIds.aboutComment);
    assert.ok(self);
    assert.strictEqual(self?.selectable, false);
  });

  it("makes other elements selectable", () => {
    const tree = buildAnnotationTree(model.root, SampleIds.aboutComment);
    assert.strictEqual(find(tree, SampleIds.systemXComponent)?.selectable, true);
    assert.strictEqual(find(tree, SampleIds.documentationPackage)?.selectable, true);
  });

  it("labels unnamed elements with their metaclass in guillemets", () => {
    const tree = buildAnnotationTree(model.root, SampleIds.aboutComment);
    const comment = find(tree, SampleIds.aboutComment);
    assert.ok(comment?.label.startsWith("«Comment»") || comment?.label === "«Comment»");
  });
});
