import { buildAst, XMLAttribute, XMLElement } from "@xml-tools/ast";
import { DocumentCstNode, parse } from "@xml-tools/parser";
import { AttributeSlot, CommentBodySlot, ElementSource } from "../model/ElementSource";
import { PapyrusModel } from "../model/PapyrusModel";
import { SourceRange } from "../model/SourceRange";
import { UmlElement } from "../model/UmlElement";
import { UmlMetaclass } from "../model/UmlMetaclass";
import { XmlText } from "../editing/XmlText";

/** Attribute name that carries an element's stable identity. */
const ID_ATTRIBUTE = "xmi:id";

/** Attribute name that carries an element's concrete UML metaclass. */
const TYPE_ATTRIBUTE = "xmi:type";

/** Attribute name that carries a named element's name. */
const NAME_ATTRIBUTE = "name";

/** Local tag name of the `<body>` child that holds a comment's text. */
const BODY_ELEMENT = "body";

/**
 * Parses Papyrus `.uml` (UML2 XMI) source text into a {@link PapyrusModel}.
 *
 * The parser retains exact character offsets for every element and attribute so
 * that later edits can be applied surgically. It builds the semantic tree from
 * containment: any child element carrying an `xmi:id` becomes a tree node, which
 * naturally includes packages, actors, components, dependencies and comments
 * while excluding href-only references and comment `<body>` children.
 */
export class UmlModelParser {
  /**
   * Parses `text` into a model rooted at its `uml:Model` element.
   * @param filePath Absolute path of the `.uml` file, used as the model identity.
   * @param text The full source text to parse.
   * @throws Error when the document has no root element.
   */
  public parse(filePath: string, text: string): PapyrusModel {
    const { cst, tokenVector } = parse(text);
    const document = buildAst(cst as DocumentCstNode, tokenVector);
    const rootElement = document.rootElement;
    if (!rootElement) {
      throw new Error(`Document '${filePath}' contains no root element.`);
    }
    const root = this.toUmlElement(rootElement, text);
    const modelName = root.name ?? UmlModelParser.fileName(filePath);
    return new PapyrusModel(filePath, modelName, root, text);
  }

  /**
   * Converts a parsed XML element and its structural descendants into a
   * {@link UmlElement}.
   * @param element The parsed XML element.
   * @param text The full source text the element was parsed from.
   */
  private toUmlElement(element: XMLElement, text: string): UmlElement {
    const attributes = this.readAttributes(element, text);
    const id = attributes.get(ID_ATTRIBUTE)?.rawValue ?? "";
    const metaclass = UmlMetaclass.resolve(
      attributes.get(TYPE_ATTRIBUTE)?.rawValue,
      element.name ?? undefined,
    );
    const name = this.readName(attributes);
    const children = element.subElements
      .filter((child) => UmlModelParser.isStructuralElement(child))
      .map((child) => this.toUmlElement(child, text));
    const source = this.readSource(element, attributes, text, metaclass);
    return new UmlElement(id, metaclass, name, children, source);
  }

  /**
   * Reads and decodes the `name` attribute from an attribute map.
   * @param attributes Attribute slots keyed by written name.
   */
  private readName(attributes: ReadonlyMap<string, AttributeSlot>): string | undefined {
    const slot = attributes.get(NAME_ATTRIBUTE);
    return slot ? XmlText.decode(slot.rawValue) : undefined;
  }

  /**
   * Collects the source-level attribute slots of an element.
   * @param element The parsed XML element.
   * @param text The full source text.
   */
  private readAttributes(element: XMLElement, text: string): Map<string, AttributeSlot> {
    const slots = new Map<string, AttributeSlot>();
    for (const attribute of element.attributes) {
      const slot = this.toAttributeSlot(attribute, text);
      if (slot) {
        slots.set(slot.name, slot);
      }
    }
    return slots;
  }

  /**
   * Converts a parsed XML attribute into an {@link AttributeSlot}, or returns
   * `undefined` when the attribute lacks the offsets needed for editing.
   * @param attribute The parsed XML attribute.
   * @param text The full source text.
   */
  private toAttributeSlot(attribute: XMLAttribute, text: string): AttributeSlot | undefined {
    const valueToken = attribute.syntax.value;
    if (!attribute.key || !valueToken || valueToken.endOffset === undefined) {
      return undefined;
    }
    const valueRange = new SourceRange(valueToken.startOffset + 1, valueToken.endOffset);
    const range = new SourceRange(attribute.position.startOffset, attribute.position.endOffset + 1);
    return {
      name: attribute.key,
      rawValue: valueRange.slice(text),
      valueRange,
      range,
    };
  }

  /**
   * Assembles the {@link ElementSource} for an element, including the comment
   * body slot when the element is a `uml:Comment`.
   * @param element The parsed XML element.
   * @param attributes The element's attribute slots.
   * @param text The full source text.
   * @param metaclass The resolved metaclass name.
   */
  private readSource(
    element: XMLElement,
    attributes: ReadonlyMap<string, AttributeSlot>,
    text: string,
    metaclass: string,
  ): ElementSource {
    const range = new SourceRange(element.position.startOffset, element.position.endOffset + 1);
    const startTagEnd = UmlModelParser.offsetAfter(element.syntax.openBody, range.end);
    const attributesEnd = UmlModelParser.attributesEnd(element, attributes, startTagEnd);
    const commentBody =
      metaclass === UmlMetaclass.COMMENT ? this.readCommentBody(element, text) : undefined;
    return {
      range,
      tagName: element.name ?? "",
      selfClosing: element.syntax.isSelfClosing === true,
      attributes,
      attributesEnd,
      startTagEnd,
      commentBody,
    };
  }

  /**
   * Locates the `<body>` child of a comment and captures its editable content.
   * @param element The parsed comment element.
   * @param text The full source text.
   */
  private readCommentBody(element: XMLElement, text: string): CommentBodySlot | undefined {
    const body = element.subElements.find(
      (child) => child.name !== null && UmlMetaclass.localName(child.name) === BODY_ELEMENT,
    );
    if (!body) {
      return undefined;
    }
    const elementRange = new SourceRange(body.position.startOffset, body.position.endOffset + 1);
    if (body.syntax.isSelfClosing || !body.syntax.openBody || !body.syntax.closeBody) {
      return {
        elementRange,
        contentRange: SourceRange.at(elementRange.start),
        selfClosing: true,
        rawText: "",
      };
    }
    const contentRange = new SourceRange(
      body.syntax.openBody.endOffset + 1,
      body.syntax.closeBody.startOffset,
    );
    return {
      elementRange,
      contentRange,
      selfClosing: false,
      rawText: contentRange.slice(text),
    };
  }

  /**
   * Computes the insertion point for new attributes: the offset just after the
   * last attribute's closing quote. Deriving it from the attributes rather than
   * the parser's attributes range excludes any whitespace before `>`, so an
   * inserted attribute never produces a double space.
   * @param element The parsed XML element.
   * @param attributes The element's attribute slots.
   * @param startTagEnd Offset just after the start tag, used as a fallback.
   */
  private static attributesEnd(
    element: XMLElement,
    attributes: ReadonlyMap<string, AttributeSlot>,
    startTagEnd: number,
  ): number {
    let end = -1;
    for (const slot of attributes.values()) {
      end = Math.max(end, slot.range.end);
    }
    if (end >= 0) {
      return end;
    }
    return UmlModelParser.offsetAfter(element.syntax.openName, startTagEnd);
  }

  /**
   * Returns the offset one past a token's last character, or `fallback` when the
   * token or its end offset is unavailable.
   * @param token A parsed token, if present.
   * @param fallback Offset to use when the token cannot supply one.
   */
  private static offsetAfter(token: { endOffset?: number } | undefined, fallback: number): number {
    return token && token.endOffset !== undefined ? token.endOffset + 1 : fallback;
  }

  /**
   * Whether a child element participates in the semantic tree. Structural
   * elements are exactly those carrying an `xmi:id`.
   * @param element The child element to test.
   */
  private static isStructuralElement(element: XMLElement): boolean {
    return element.attributes.some((attribute) => attribute.key === ID_ATTRIBUTE);
  }

  /**
   * Extracts the file name (without directory) from a path.
   * @param filePath A file path using either separator style.
   */
  private static fileName(filePath: string): string {
    const segments = filePath.split(/[\\/]/);
    return segments[segments.length - 1] ?? filePath;
  }
}
