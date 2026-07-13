import * as vscode from "vscode";
import { CommentBodyEditor } from "../domain/editing/CommentBodyEditor";
import { PapyrusModel } from "../domain/model/PapyrusModel";
import { UmlElement } from "../domain/model/UmlElement";
import { ModelDocumentEditor } from "../workspace/ModelDocumentEditor";
import { ModelLoader } from "../workspace/ModelLoader";
import { CommentReference, CommentUri } from "./CommentUri";

/** Decodes edited body bytes into text when a comment document is written. */
const BODY_DECODER = new TextDecoder("utf-8");

/**
 * Exposes each comment's Markdown body as a virtual, editable document.
 *
 * Reads decode the body out of the owning `.uml` file; writes re-encode the
 * edited Markdown and apply it back with a surgical edit. Because the document
 * carries the `.md` suffix, VS Code renders it as Markdown and its built-in
 * preview works without any extra wiring. When the owning `.uml` document
 * changes, the provider notifies VS Code so open comment editors reload.
 */
export class CommentFileSystemProvider implements vscode.FileSystemProvider {
  /** Loader used to read the owning model on demand. */
  private readonly loader: ModelLoader;

  /** Reader/writer for comment bodies. */
  private readonly bodyEditor: CommentBodyEditor;

  /** Applies body edits back to the `.uml` document. */
  private readonly documentEditor: ModelDocumentEditor;

  /** Emitter backing {@link onDidChangeFile}. */
  private readonly fileChanged = new vscode.EventEmitter<vscode.FileChangeEvent[]>();

  /** Comment URIs VS Code is currently watching, keyed by their string form. */
  private readonly watchedUris = new Map<string, vscode.Uri>();

  /** Last body served for each comment URI, used to suppress no-op change events. */
  private readonly lastBody = new Map<string, string>();

  /** Monotonic modification time for each comment URI, advanced on real changes. */
  private readonly mtimeByUri = new Map<string, number>();

  /** Source of strictly increasing modification times, never reset. */
  private clock = 0;

  /** Subscription that forwards `.uml` document changes to watched comments. */
  private readonly documentSubscription: vscode.Disposable;

  /** Fires when a watched comment document changes underneath its editor. */
  public readonly onDidChangeFile = this.fileChanged.event;

  /**
   * Creates the provider and starts forwarding `.uml` changes to open comments.
   * @param loader Loader used to read the owning model.
   * @param bodyEditor Reader/writer for comment bodies.
   * @param documentEditor Applies edits to the `.uml` document.
   */
  public constructor(
    loader: ModelLoader,
    bodyEditor: CommentBodyEditor,
    documentEditor: ModelDocumentEditor,
  ) {
    this.loader = loader;
    this.bodyEditor = bodyEditor;
    this.documentEditor = documentEditor;
    this.documentSubscription = vscode.workspace.onDidChangeTextDocument(
      (event) => void this.onModelDocumentChanged(event.document.uri),
    );
  }

  /**
   * Registers interest in a comment document so it can be invalidated later.
   * @param uri The comment document URI VS Code wants to watch.
   */
  public watch(uri: vscode.Uri): vscode.Disposable {
    const key = uri.toString();
    this.watchedUris.set(key, uri);
    return new vscode.Disposable(() => this.watchedUris.delete(key));
  }

  /**
   * Reports the virtual file's metadata. The modification time tracks the owning
   * document's version so VS Code reloads the editor after the body changes.
   * @param uri The comment document URI.
   */
  public async stat(uri: vscode.Uri): Promise<vscode.FileStat> {
    const { comment } = await this.resolve(uri);
    const body = this.serveBody(uri, this.bodyEditor.readBody(comment));
    return {
      type: vscode.FileType.File,
      ctime: 0,
      mtime: this.mtimeByUri.get(uri.toString()) ?? 0,
      size: Buffer.byteLength(body, "utf8"),
    };
  }

  /**
   * Returns the comment body as UTF-8 Markdown bytes.
   * @param uri The comment document URI.
   */
  public async readFile(uri: vscode.Uri): Promise<Uint8Array> {
    const { comment } = await this.resolve(uri);
    const body = this.serveBody(uri, this.bodyEditor.readBody(comment));
    return Buffer.from(body, "utf8");
  }

  /**
   * Writes edited Markdown back into the comment's `<body>` element, keeping the
   * editor dirty when the edit cannot be applied.
   * @param uri The comment document URI.
   * @param content The new body as UTF-8 bytes.
   */
  public async writeFile(uri: vscode.Uri, content: Uint8Array): Promise<void> {
    const { model, comment } = await this.resolve(uri);
    const markdown = BODY_DECODER.decode(content);
    const edit = this.bodyEditor.setBody(comment, model.text, markdown);
    this.lastBody.set(uri.toString(), markdown);
    if (!(await this.documentEditor.apply(model, edit))) {
      throw vscode.FileSystemError.Unavailable(uri);
    }
  }

  /** Rejects deletion: comment documents are not files. */
  public delete(): void {
    throw vscode.FileSystemError.NoPermissions("Papyrus comments cannot be deleted here.");
  }

  /** Rejects renaming: comment documents are not files. */
  public rename(): void {
    throw vscode.FileSystemError.NoPermissions("Papyrus comments cannot be renamed here.");
  }

  /** Rejects directory creation: the comment scheme is flat. */
  public createDirectory(): void {
    throw vscode.FileSystemError.NoPermissions("The Papyrus comment scheme has no directories.");
  }

  /** Rejects directory listing: the comment scheme is flat. */
  public readDirectory(): [string, vscode.FileType][] {
    throw vscode.FileSystemError.NoPermissions("The Papyrus comment scheme has no directories.");
  }

  /** Releases the change emitter and the document subscription. */
  public dispose(): void {
    this.documentSubscription.dispose();
    this.fileChanged.dispose();
  }

  /**
   * Signals a change only for watched comments of the changed model whose body
   * actually differs from the last one served. Comparing bodies avoids reloading
   * a comment the user just saved, or its siblings whose bodies did not change.
   * @param modelUri URI of the `.uml` document that changed.
   */
  private async onModelDocumentChanged(modelUri: vscode.Uri): Promise<void> {
    const changes: vscode.FileChangeEvent[] = [];
    for (const uri of this.watchedUris.values()) {
      if (CommentUri.parse(uri).modelFilePath !== modelUri.fsPath) {
        continue;
      }
      const key = uri.toString();
      const body = await this.currentBody(uri);
      if (body !== this.lastBody.get(key)) {
        this.updateCache(key, body);
        this.mtimeByUri.set(key, ++this.clock);
        changes.push({ type: vscode.FileChangeType.Changed, uri });
      }
    }
    if (changes.length > 0) {
      this.fileChanged.fire(changes);
    }
  }

  /**
   * Records the body served for a comment URI and returns it unchanged, seeding a
   * modification time on first use.
   * @param uri The comment document URI.
   * @param body The body being served.
   */
  private serveBody(uri: vscode.Uri, body: string): string {
    const key = uri.toString();
    this.lastBody.set(key, body);
    if (!this.mtimeByUri.has(key)) {
      this.mtimeByUri.set(key, ++this.clock);
    }
    return body;
  }

  /**
   * Reads a comment's current body, or `undefined` when the comment no longer
   * exists, so a deleted comment is reported as a change.
   * @param uri The comment document URI.
   */
  private async currentBody(uri: vscode.Uri): Promise<string | undefined> {
    try {
      const { comment } = await this.resolve(uri);
      return this.bodyEditor.readBody(comment);
    } catch {
      return undefined;
    }
  }

  /**
   * Updates the last-served body cache after a change was detected.
   * @param key The comment URI's string form.
   * @param body The new body, or `undefined` when the comment is gone.
   */
  private updateCache(key: string, body: string | undefined): void {
    if (body === undefined) {
      this.lastBody.delete(key);
    } else {
      this.lastBody.set(key, body);
    }
  }

  /**
   * Resolves a comment document URI to its model and comment element.
   * @param uri The comment document URI.
   * @throws {@link vscode.FileSystemError.FileNotFound} when the comment is gone.
   */
  private async resolve(uri: vscode.Uri): Promise<{ model: PapyrusModel; comment: UmlElement }> {
    const reference: CommentReference = CommentUri.parse(uri);
    const model = await this.loader.load(vscode.Uri.file(reference.modelFilePath));
    const comment = model.findById(reference.commentId);
    if (!comment || !comment.isComment) {
      throw vscode.FileSystemError.FileNotFound(uri);
    }
    return { model, comment };
  }
}
