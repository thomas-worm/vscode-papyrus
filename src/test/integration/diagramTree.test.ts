import * as assert from "assert";
import * as vscode from "vscode";
import { CommentBodyEditor } from "../../domain/editing/CommentBodyEditor";
import { Diagram } from "../../domain/model/Diagram";
import { PapyrusModel } from "../../domain/model/PapyrusModel";
import { DiagramParser } from "../../domain/parsing/DiagramParser";
import { UmlModelParser } from "../../domain/parsing/UmlModelParser";
import { ModelExplorerProvider, ModelTreeNode } from "../../explorer/ModelExplorerProvider";
import { ActiveModelService } from "../../selection/ActiveModelService";
import { ModelLoader } from "../../workspace/ModelLoader";
import { readSampleUml, SampleDiagrams, SampleIds } from "../support/fixtures";

/** Returns the workspace URI of the sample model's `.uml` file. */
function sampleModelUri(): vscode.Uri {
  const folder = vscode.workspace.workspaceFolders?.[0];
  assert.ok(folder, "the sample model workspace should be open");
  return vscode.Uri.joinPath(folder.uri, "example.uml");
}

/** Builds an active-model service backed by the real loader and activates the sample model. */
async function activateSample(): Promise<ActiveModelService> {
  const loader = new ModelLoader(new UmlModelParser(), new DiagramParser());
  const activeModel = new ActiveModelService(loader);
  await activeModel.setActiveModel(sampleModelUri());
  return activeModel;
}

/** Builds an active-model service whose model is fixed, bypassing the file system. */
async function activateWith(model: PapyrusModel): Promise<ActiveModelService> {
  const loader = { load: async () => model } as unknown as ModelLoader;
  const activeModel = new ActiveModelService(loader);
  await activeModel.setActiveModel(vscode.Uri.file(model.filePath));
  return activeModel;
}

/** The diagram nodes among a node's children. */
function diagramChildren(provider: ModelExplorerProvider, node: ModelTreeNode): Diagram[] {
  return provider.getChildren(node).filter((child): child is Diagram => child instanceof Diagram);
}

describe("Diagram tree nodes", () => {
  it("nests both companion diagrams under the element they are placed on", async () => {
    const activeModel = await activateSample();
    try {
      const provider = new ModelExplorerProvider(activeModel, new CommentBodyEditor());
      const pkg = activeModel.model?.findById(SampleIds.buildingBlockPackage);
      assert.ok(pkg, "the Building Block View package should be in the model");

      const names = diagramChildren(provider, pkg).map((diagram) => diagram.name);
      assert.deepStrictEqual(
        names.slice().sort(),
        [SampleDiagrams.notation.name, SampleDiagrams.aird.name].slice().sort(),
      );
    } finally {
      activeModel.dispose();
    }
  });

  it("renders a diagram as a non-expandable leaf labelled by name and kind", async () => {
    const activeModel = await activateSample();
    try {
      const provider = new ModelExplorerProvider(activeModel, new CommentBodyEditor());
      const pkg = activeModel.model?.findById(SampleIds.buildingBlockPackage);
      assert.ok(pkg);
      const [diagram] = diagramChildren(provider, pkg);
      assert.ok(diagram);

      const item = provider.getTreeItem(diagram);
      assert.strictEqual(item.collapsibleState, vscode.TreeItemCollapsibleState.None);
      assert.strictEqual(item.description, diagram.kind);
      assert.strictEqual(item.label, diagram.name);
      assert.strictEqual(item.contextValue, "papyrusDiagram");
      assert.strictEqual(provider.getChildren(diagram).length, 0);
    } finally {
      activeModel.dispose();
    }
  });

  it("surfaces a diagram with a missing context element under the root only", async () => {
    const orphan = new Diagram("_orphan", "Loose", "Class Diagram", "_does_not_exist");
    const model = new UmlModelParser()
      .parse(sampleModelUri().fsPath, readSampleUml())
      .withDiagrams([orphan]);
    const activeModel = await activateWith(model);
    try {
      const provider = new ModelExplorerProvider(activeModel, new CommentBodyEditor());
      const root = model.root;

      assert.ok(
        diagramChildren(provider, root).some((diagram) => diagram.id === orphan.id),
        "the orphan diagram should appear under the root",
      );
      const otherPackage = model.findById(SampleIds.documentationPackage);
      assert.ok(otherPackage);
      assert.ok(
        !diagramChildren(provider, otherPackage).some((diagram) => diagram.id === orphan.id),
        "the orphan diagram should not appear under a non-root element",
      );
    } finally {
      activeModel.dispose();
    }
  });
});
