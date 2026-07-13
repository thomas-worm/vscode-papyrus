import * as assert from "assert";
import * as vscode from "vscode";
import { CommentUri } from "../../comments/CommentUri";
import { SampleIds } from "../support/fixtures";

/** Returns the workspace URI of the sample model's `.uml` file. */
function sampleModelUri(): vscode.Uri {
  const folder = vscode.workspace.workspaceFolders?.[0];
  assert.ok(folder, "the sample model workspace should be open");
  return vscode.Uri.joinPath(folder.uri, "example.uml");
}

/** Replaces the entire content of a document via a workspace edit. */
async function overwrite(uri: vscode.Uri, content: string): Promise<void> {
  const document = await vscode.workspace.openTextDocument(uri);
  const whole = new vscode.Range(
    document.positionAt(0),
    document.positionAt(document.getText().length),
  );
  const edit = new vscode.WorkspaceEdit();
  edit.replace(uri, whole, content);
  await vscode.workspace.applyEdit(edit);
}

describe("Comment body editing", () => {
  const modelUri = sampleModelUri();

  it("exposes a comment body as a Markdown document", async () => {
    const commentUri = CommentUri.forComment(modelUri.fsPath, SampleIds.aboutComment);
    const document = await vscode.workspace.openTextDocument(commentUri);

    assert.strictEqual(document.languageId, "markdown");
    assert.ok(document.getText().startsWith("**About arc42**"));
  });

  it("writes edited Markdown back into the owning .uml document", async () => {
    const original = (await vscode.workspace.openTextDocument(modelUri)).getText();
    const commentUri = CommentUri.forComment(modelUri.fsPath, SampleIds.aboutComment);
    try {
      await vscode.workspace.fs.writeFile(commentUri, Buffer.from("Rewritten body", "utf8"));

      const updated = (await vscode.workspace.openTextDocument(modelUri)).getText();
      assert.ok(updated.includes("<body>Rewritten body</body>"));
      assert.ok(!updated.includes("**About arc42**"));
    } finally {
      await overwrite(modelUri, original);
    }
  });
});
