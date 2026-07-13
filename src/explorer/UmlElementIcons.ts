import * as vscode from "vscode";

/**
 * Maps UML metaclasses to built-in VS Code product icons (codicons).
 *
 * Bundling Eclipse Papyrus' own EPL-licensed artwork would complicate this
 * project's Apache-2.0 licensing, so the tree uses the closest codicon for each
 * metaclass instead. Unknown metaclasses fall back to a neutral symbol.
 */
export class UmlElementIcons {
  /** Codicon id used when a metaclass has no specific mapping. */
  private static readonly FALLBACK_ICON = "symbol-misc";

  /** Metaclass-to-codicon mapping for the metaclasses the MVP surfaces. */
  private static readonly ICONS_BY_METACLASS: ReadonlyMap<string, string> = new Map([
    ["Model", "book"],
    ["Package", "package"],
    ["Actor", "person"],
    ["Component", "circuit-board"],
    ["Comment", "comment"],
    ["Dependency", "arrow-right"],
    ["PackageImport", "link"],
  ]);

  /**
   * Returns the themed icon for a metaclass.
   * @param metaclass Bare UML metaclass name.
   */
  public static forMetaclass(metaclass: string): vscode.ThemeIcon {
    const icon = UmlElementIcons.ICONS_BY_METACLASS.get(metaclass) ?? UmlElementIcons.FALLBACK_ICON;
    return new vscode.ThemeIcon(icon);
  }
}
