import * as assert from "assert";
import * as vscode from "vscode";
import { CommandIds } from "../../common/Contributions";
import { ModelDiscoveryService } from "../../workspace/ModelDiscoveryService";

/** Fully-qualified identifier of the extension under test. */
const EXTENSION_ID = "thomas-worm.vscode-papyrus";

describe("Extension activation", () => {
  before(async () => {
    const extension = vscode.extensions.getExtension(EXTENSION_ID);
    assert.ok(extension, "extension should be installed in the test host");
    await extension?.activate();
  });

  it("activates in a workspace that contains a model", () => {
    assert.strictEqual(vscode.extensions.getExtension(EXTENSION_ID)?.isActive, true);
  });

  it("registers all contributed commands", async () => {
    const commands = await vscode.commands.getCommands(true);
    for (const id of Object.values(CommandIds)) {
      assert.ok(commands.includes(id), `command ${id} should be registered`);
    }
  });

  it("discovers the sample model in the workspace", async () => {
    const models = await new ModelDiscoveryService().discover();
    assert.strictEqual(models.length, 1);
    assert.strictEqual(models[0].label, "example.uml");
  });
});
