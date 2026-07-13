import * as vscode from "vscode";
import { COMMENT_SCHEME } from "../common/Contributions";

/** Query parameter carrying the base64url-encoded model file path. */
const MODEL_PARAMETER = "m";

/** Identity of a comment addressed by a virtual Markdown document. */
export interface CommentReference {
  /** Absolute path of the model's `.uml` file. */
  readonly modelFilePath: string;

  /** `xmi:id` of the comment within that model. */
  readonly commentId: string;
}

/**
 * Builds and parses the `papyrus-comment:` URIs that back comment-body editors.
 *
 * The comment id lives in the path so the editor tab shows a readable, `.md`
 * suffixed name that VS Code treats as Markdown, while the model path is carried
 * as a base64url query value that survives URI normalization unchanged.
 */
export class CommentUri {
  /**
   * Creates the virtual document URI for a comment.
   * @param modelFilePath Absolute path of the model's `.uml` file.
   * @param commentId `xmi:id` of the comment.
   */
  public static forComment(modelFilePath: string, commentId: string): vscode.Uri {
    const encodedModel = Buffer.from(modelFilePath, "utf8").toString("base64url");
    return vscode.Uri.from({
      scheme: COMMENT_SCHEME,
      path: `/${commentId}.md`,
      query: `${MODEL_PARAMETER}=${encodedModel}`,
    });
  }

  /** Whether a URI addresses a comment-body document. */
  public static isCommentUri(uri: vscode.Uri): boolean {
    return uri.scheme === COMMENT_SCHEME;
  }

  /**
   * Recovers the model path and comment id from a comment-body URI.
   * @param uri A URI previously produced by {@link forComment}.
   * @throws Error when the URI does not carry a model reference.
   */
  public static parse(uri: vscode.Uri): CommentReference {
    const encodedModel = new URLSearchParams(uri.query).get(MODEL_PARAMETER);
    if (!encodedModel) {
      throw new Error(`Comment URI is missing its model reference: ${uri.toString()}`);
    }
    const fileName = uri.path.slice(uri.path.lastIndexOf("/") + 1);
    return {
      modelFilePath: Buffer.from(encodedModel, "base64url").toString("utf8"),
      commentId: fileName.replace(/\.md$/, ""),
    };
  }
}
