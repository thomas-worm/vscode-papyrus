import { buildAst, XMLElement } from "@xml-tools/ast";
import { DocumentCstNode, parse } from "@xml-tools/parser";
import { Diagram } from "../model/Diagram";
import { UmlMetaclass } from "../model/UmlMetaclass";
import { XmlText } from "../editing/XmlText";

/** Local tag name of a legacy GMF `notation:Diagram` root. */
const NOTATION_DIAGRAM_TAG = "Diagram";

/** Attribute carrying a notation diagram's kind, e.g. `PapyrusUMLComponentDiagram`. */
const NOTATION_TYPE_ATTRIBUTE = "type";

/** Local tag name of the `element` reference that names a diagram's semantic context. */
const NOTATION_ELEMENT_TAG = "element";

/** Local tag name of a notation `styles` child that may carry the diagram owner. */
const NOTATION_STYLES_TAG = "styles";

/** Local tag name of the `owner` reference inside a `PapyrusDiagramStyle`. */
const NOTATION_OWNER_TAG = "owner";

/** Local type name of a Sirius `viewpoint:DAnalysis` root. */
const SIRIUS_ANALYSIS_TAG = "DAnalysis";

/** Local type name of a Sirius representation descriptor, i.e. a diagram. */
const SIRIUS_DESCRIPTOR_TYPE = "DRepresentationDescriptor";

/** Local tag name under which Sirius nests its representation descriptors. */
const SIRIUS_DESCRIPTOR_TAG = "ownedRepresentationDescriptors";

/** Local tag name of the `target` reference naming a Sirius diagram's context. */
const SIRIUS_TARGET_TAG = "target";

/** Local tag name of the `description` reference identifying a Sirius diagram's kind. */
const SIRIUS_DESCRIPTION_TAG = "description";

/** Attribute carrying an element's stable `xmi:id`. */
const ID_ATTRIBUTE = "xmi:id";

/** Attribute carrying a Sirius representation's stable identity. */
const UID_ATTRIBUTE = "uid";

/** Attribute carrying an element's name. */
const NAME_ATTRIBUTE = "name";

/** Attribute carrying an element's concrete type. */
const TYPE_ATTRIBUTE = "xmi:type";

/** Attribute carrying a cross-file reference. */
const HREF_ATTRIBUTE = "href";

/**
 * Parses a Papyrus diagram-bearing companion file into {@link Diagram}s.
 *
 * Papyrus stores diagrams in one of two formats that both reference the semantic
 * element a diagram is placed on: the legacy GMF `.notation` format and the
 * Sirius `.aird` format used by Papyrus-Desktop. This parser recognizes the file
 * from its root element and extracts each diagram's identity, name, kind and the
 * `xmi:id` of its context element, so the explorer can nest diagrams beneath the
 * element they belong to. Only the semantic references are read; layout is
 * ignored, and the files are never written back.
 */
export class DiagramParser {
  /**
   * Parses diagram descriptors from a companion file's source text. Returns an
   * empty list for files that carry no diagrams.
   * @param text The full source text of a `.notation` or `.aird` file.
   */
  public parse(text: string): Diagram[] {
    const root = DiagramParser.rootOf(text);
    if (!root) {
      return [];
    }
    return DiagramParser.isSirius(root)
      ? this.readSiriusDiagrams(root)
      : this.readNotationDiagrams(root);
  }

  /**
   * Reads every diagram from a legacy GMF `.notation` document.
   * @param root The document's root element.
   */
  private readNotationDiagrams(root: XMLElement): Diagram[] {
    return DiagramParser.notationDiagramElements(root).map((element) =>
      this.toNotationDiagram(element),
    );
  }

  /**
   * Converts one `notation:Diagram` element into a {@link Diagram}.
   * @param element The diagram element.
   */
  private toNotationDiagram(element: XMLElement): Diagram {
    const id = DiagramParser.attribute(element, ID_ATTRIBUTE) ?? "";
    const name = XmlText.decode(DiagramParser.attribute(element, NAME_ATTRIBUTE) ?? "");
    const kind = DiagramParser.kindLabel(DiagramParser.attribute(element, NOTATION_TYPE_ATTRIBUTE));
    return new Diagram(id, name, kind, DiagramParser.notationContext(element));
  }

  /**
   * Reads every diagram from a Sirius `.aird` document.
   * @param root The document's root element.
   */
  private readSiriusDiagrams(root: XMLElement): Diagram[] {
    return DiagramParser.descendants(root, DiagramParser.isSiriusDescriptor).map((element) =>
      this.toSiriusDiagram(element),
    );
  }

  /**
   * Converts one Sirius representation descriptor into a {@link Diagram}.
   * @param element The descriptor element.
   */
  private toSiriusDiagram(element: XMLElement): Diagram {
    const id =
      DiagramParser.attribute(element, UID_ATTRIBUTE) ??
      DiagramParser.attribute(element, ID_ATTRIBUTE) ??
      "";
    const name = XmlText.decode(DiagramParser.attribute(element, NAME_ATTRIBUTE) ?? "");
    const kind = DiagramParser.kindLabel(DiagramParser.siriusKind(element));
    return new Diagram(id, name, kind, DiagramParser.siriusContext(element));
  }

  /**
   * Parses `text` and returns its root element, or `undefined` when the document
   * has no root.
   * @param text The full source text.
   */
  private static rootOf(text: string): XMLElement | undefined {
    const { cst, tokenVector } = parse(text);
    const document = buildAst(cst as DocumentCstNode, tokenVector);
    return document.rootElement ?? undefined;
  }

  /** Whether a document root is a Sirius analysis rather than a GMF notation. */
  private static isSirius(root: XMLElement): boolean {
    return DiagramParser.localName(root) === SIRIUS_ANALYSIS_TAG;
  }

  /**
   * Collects the `notation:Diagram` elements of a notation document, whether the
   * document is a single diagram or an `xmi:XMI` wrapper over several.
   * @param root The document's root element.
   */
  private static notationDiagramElements(root: XMLElement): XMLElement[] {
    if (DiagramParser.localName(root) === NOTATION_DIAGRAM_TAG) {
      return [root];
    }
    return DiagramParser.children(root, NOTATION_DIAGRAM_TAG);
  }

  /**
   * Resolves the `xmi:id` of a notation diagram's context element, preferring the
   * diagram's `element` reference and falling back to a `PapyrusDiagramStyle`
   * owner.
   * @param element The diagram element.
   */
  private static notationContext(element: XMLElement): string {
    const direct = DiagramParser.referencing(element, NOTATION_ELEMENT_TAG);
    if (direct) {
      return DiagramParser.hrefFragment(DiagramParser.attribute(direct, HREF_ATTRIBUTE));
    }
    return DiagramParser.notationStyleOwner(element);
  }

  /**
   * Resolves the diagram owner declared by a `PapyrusDiagramStyle` style, or an
   * empty string when none is present.
   * @param element The diagram element.
   */
  private static notationStyleOwner(element: XMLElement): string {
    for (const styles of DiagramParser.children(element, NOTATION_STYLES_TAG)) {
      const owner = DiagramParser.referencing(styles, NOTATION_OWNER_TAG);
      if (owner) {
        return DiagramParser.hrefFragment(DiagramParser.attribute(owner, HREF_ATTRIBUTE));
      }
    }
    return "";
  }

  /**
   * Resolves the `xmi:id` of a Sirius diagram's context element from its `target`
   * reference.
   * @param element The descriptor element.
   */
  private static siriusContext(element: XMLElement): string {
    const target = DiagramParser.referencing(element, SIRIUS_TARGET_TAG);
    return target
      ? DiagramParser.hrefFragment(DiagramParser.attribute(target, HREF_ATTRIBUTE))
      : "";
  }

  /**
   * Reads a Sirius diagram's kind from the representation name embedded in its
   * `description` reference, e.g. `ComponentDiagram`.
   * @param element The descriptor element.
   */
  private static siriusKind(element: XMLElement): string | undefined {
    const description = DiagramParser.children(element, SIRIUS_DESCRIPTION_TAG)[0];
    const href = description ? DiagramParser.attribute(description, HREF_ATTRIBUTE) : undefined;
    return DiagramParser.lastQuotedName(href);
  }

  /** Whether an element is a Sirius representation descriptor. */
  private static isSiriusDescriptor(element: XMLElement): boolean {
    const type = DiagramParser.attribute(element, TYPE_ATTRIBUTE);
    return (
      (type !== undefined && UmlMetaclass.localName(type) === SIRIUS_DESCRIPTOR_TYPE) ||
      DiagramParser.localName(element) === SIRIUS_DESCRIPTOR_TAG
    );
  }

  /**
   * Turns a raw diagram kind into a human-readable label, dropping Papyrus'
   * technical prefixes and spacing the camel-cased words, e.g.
   * `PapyrusUMLComponentDiagram` becomes `Component Diagram`.
   * @param rawKind The raw kind token, if any.
   */
  private static kindLabel(rawKind: string | undefined): string {
    const withoutPrefix = (rawKind ?? "").replace(/^Papyrus(UML)?/, "");
    const spaced = withoutPrefix.replace(/([a-z0-9])([A-Z])/g, "$1 $2").trim();
    if (!spaced) {
      return "Diagram";
    }
    return /Diagram$/.test(spaced) ? spaced : `${spaced} Diagram`;
  }

  /**
   * Returns the first direct child with the given local name that carries an
   * `href`, or `undefined` when none does. This skips placeholder references such
   * as `<element xsi:nil="true"/>`.
   * @param element The parent element.
   * @param localName The local tag name to match.
   */
  private static referencing(element: XMLElement, localName: string): XMLElement | undefined {
    return DiagramParser.children(element, localName).find(
      (child) => DiagramParser.attribute(child, HREF_ATTRIBUTE) !== undefined,
    );
  }

  /**
   * Returns the direct child elements of an element with the given local name.
   * @param element The parent element.
   * @param localName The local tag name to match.
   */
  private static children(element: XMLElement, localName: string): XMLElement[] {
    return element.subElements.filter((child) => DiagramParser.localName(child) === localName);
  }

  /**
   * Returns every descendant element satisfying a predicate, in document order.
   * @param root The element to search beneath.
   * @param predicate The test each descendant must pass.
   */
  private static descendants(
    root: XMLElement,
    predicate: (element: XMLElement) => boolean,
  ): XMLElement[] {
    const found: XMLElement[] = [];
    const visit = (element: XMLElement): void => {
      if (predicate(element)) {
        found.push(element);
      }
      element.subElements.forEach(visit);
    };
    root.subElements.forEach(visit);
    return found;
  }

  /**
   * Returns the last single-quoted name in a string, used to read the
   * representation name from a Sirius `description` href.
   * @param value The string to scan, if any.
   */
  private static lastQuotedName(value: string | undefined): string | undefined {
    if (!value) {
      return undefined;
    }
    const matches = [...value.matchAll(/name='([^']+)'/g)];
    return matches.length > 0 ? matches[matches.length - 1][1] : undefined;
  }

  /**
   * Returns the fragment of an href, i.e. the part after `#`, which for a UML
   * cross-reference is the target element's `xmi:id`.
   * @param href The href value, if any.
   */
  private static hrefFragment(href: string | undefined): string {
    if (!href) {
      return "";
    }
    const hash = href.indexOf("#");
    return hash === -1 ? href : href.slice(hash + 1);
  }

  /**
   * Returns an element's attribute value by exact name, or `undefined`.
   * @param element The element to read.
   * @param key The attribute name exactly as written.
   */
  private static attribute(element: XMLElement, key: string): string | undefined {
    return element.attributes.find((attribute) => attribute.key === key)?.value ?? undefined;
  }

  /**
   * Returns an element's local tag name without its namespace prefix.
   * @param element The element to name.
   */
  private static localName(element: XMLElement): string {
    return element.name ? UmlMetaclass.localName(element.name) : "";
  }
}
