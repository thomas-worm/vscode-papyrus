import { SourceRange } from "../model/SourceRange";
import { UmlElement } from "../model/UmlElement";
import { XmlText } from "./XmlText";
import { XmlTextEdit } from "./XmlTextEdit";

/** Attribute name holding a named element's name. */
const NAME_ATTRIBUTE = "name";

/** Attribute name holding a comment's annotated-element reference. */
const ANNOTATED_ELEMENT_ATTRIBUTE = "annotatedElement";

/**
 * Produces minimal {@link XmlTextEdit}s that set or remove attributes on an
 * element's start tag.
 *
 * Every operation touches only the attribute in question: an existing value is
 * replaced within its quotes, a new attribute is inserted after the last one,
 * and a removed attribute takes its leading whitespace with it so the start tag
 * stays well formed.
 */
export class AttributeEditor {
  /**
   * Sets the `name` attribute of a named element.
   * @param element The element to rename.
   * @param name The new, plain-text name.
   */
  public setName(element: UmlElement, name: string): XmlTextEdit {
    return this.setAttribute(element, NAME_ATTRIBUTE, XmlText.encodeAttribute(name));
  }

  /**
   * Sets or clears a comment's `annotatedElement` reference.
   * @param element The comment element.
   * @param text The full model source, needed to trim whitespace on removal.
   * @param targetId The referenced element's `xmi:id`, or `undefined` to clear it.
   */
  public setAnnotatedElement(
    element: UmlElement,
    text: string,
    targetId: string | undefined,
  ): XmlTextEdit {
    if (targetId === undefined || targetId.length === 0) {
      return this.removeAttribute(element, text, ANNOTATED_ELEMENT_ATTRIBUTE);
    }
    return this.setAttribute(
      element,
      ANNOTATED_ELEMENT_ATTRIBUTE,
      XmlText.encodeAttribute(targetId),
    );
  }

  /**
   * Replaces an attribute's value, or inserts the attribute when it is absent.
   * A general primitive: the value must already be XML-encoded by the caller.
   * @param element The element whose start tag is edited.
   * @param name The attribute name.
   * @param encodedValue The already XML-encoded attribute value.
   */
  public setAttribute(element: UmlElement, name: string, encodedValue: string): XmlTextEdit {
    const existing = element.attribute(name);
    if (existing) {
      return new XmlTextEdit(existing.valueRange, encodedValue);
    }
    const insertion = new SourceRange(element.source.attributesEnd, element.source.attributesEnd);
    return new XmlTextEdit(insertion, ` ${name}="${encodedValue}"`);
  }

  /**
   * Removes an attribute together with the whitespace that precedes it. When the
   * attribute is absent the returned edit is an empty no-op at the insertion
   * point, so callers can apply it unconditionally.
   * @param element The element whose start tag is edited.
   * @param text The full model source.
   * @param name The attribute name to remove.
   */
  public removeAttribute(element: UmlElement, text: string, name: string): XmlTextEdit {
    const existing = element.attribute(name);
    if (!existing) {
      const noop = SourceRange.at(element.source.attributesEnd);
      return new XmlTextEdit(noop, "");
    }
    const removalStart = AttributeEditor.whitespaceStart(text, existing.range.start);
    return new XmlTextEdit(new SourceRange(removalStart, existing.range.end), "");
  }

  /**
   * Scans backwards over whitespace to find where an attribute's separator
   * begins, so removal leaves no double spaces or dangling indentation.
   * @param text The full model source.
   * @param offset The attribute's start offset.
   */
  private static whitespaceStart(text: string, offset: number): number {
    let start = offset;
    while (start > 0 && /\s/.test(text.charAt(start - 1))) {
      start -= 1;
    }
    return start;
  }
}
