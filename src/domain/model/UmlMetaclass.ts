/**
 * Helpers for deriving a UML metaclass name from XMI markup.
 *
 * In UML XMI the concrete type of an element is carried either by an `xmi:type`
 * attribute (for contained elements) or by the element's qualified tag name (for
 * the root). Both forms are namespace-prefixed, e.g. `uml:Package`; this class
 * normalizes them to the bare metaclass name, e.g. `Package`.
 */
export class UmlMetaclass {
  /** Metaclass name used when neither an `xmi:type` nor a usable tag name exists. */
  public static readonly UNKNOWN = "Unknown";

  /** Metaclass name of the UML `Comment` element, which the extension treats specially. */
  public static readonly COMMENT = "Comment";

  /** Metaclass name of the UML `Model` element that roots every model. */
  public static readonly MODEL = "Model";

  /**
   * Removes a namespace prefix from a qualified name.
   * @param qualifiedName A name such as `uml:Package` or `packagedElement`.
   */
  public static localName(qualifiedName: string): string {
    const separatorIndex = qualifiedName.indexOf(":");
    return separatorIndex === -1 ? qualifiedName : qualifiedName.slice(separatorIndex + 1);
  }

  /**
   * Resolves the metaclass name for an element from its `xmi:type` and tag name.
   * The explicit `xmi:type` wins; the tag name is the fallback used by the root.
   * @param xmiType Value of the element's `xmi:type` attribute, if any.
   * @param tagName The element's qualified tag name.
   */
  public static resolve(xmiType: string | undefined, tagName: string | undefined): string {
    if (xmiType) {
      return UmlMetaclass.localName(xmiType);
    }
    if (tagName) {
      return UmlMetaclass.localName(tagName);
    }
    return UmlMetaclass.UNKNOWN;
  }
}
