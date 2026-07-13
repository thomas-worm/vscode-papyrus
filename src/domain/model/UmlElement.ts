import { AttributeSlot, ElementSource } from "./ElementSource";
import { UmlMetaclass } from "./UmlMetaclass";

/**
 * A single semantic element in a UML model tree, such as a package, actor or
 * comment.
 *
 * Instances are immutable value objects produced by the parser. They expose only
 * what the presentation layer and editors need: identity, metaclass, name, the
 * child hierarchy, and the source locations required for surgical editing.
 */
export class UmlElement {
  /** Stable `xmi:id` of the element, unique within its model. */
  public readonly id: string;

  /** Bare UML metaclass name, e.g. `Package`, `Actor` or `Comment`. */
  public readonly metaclass: string;

  /** Decoded `name` attribute, or `undefined` for unnamed elements such as comments. */
  public readonly name: string | undefined;

  /** Directly contained child elements, in document order. */
  public readonly children: readonly UmlElement[];

  /** Source locations used to modify this element in place. */
  public readonly source: ElementSource;

  /**
   * Creates a UML element.
   * @param id Stable `xmi:id`.
   * @param metaclass Bare metaclass name.
   * @param name Decoded name, or `undefined` when the element is unnamed.
   * @param children Contained child elements.
   * @param source Source locations for editing.
   */
  public constructor(
    id: string,
    metaclass: string,
    name: string | undefined,
    children: readonly UmlElement[],
    source: ElementSource,
  ) {
    this.id = id;
    this.metaclass = metaclass;
    this.name = name;
    this.children = children;
    this.source = source;
  }

  /** Whether this element is a UML `Comment`, which carries a body and annotations. */
  public get isComment(): boolean {
    return this.metaclass === UmlMetaclass.COMMENT;
  }

  /**
   * Returns the attribute slot for `name`, or `undefined` when the attribute is
   * absent from the source.
   * @param name Attribute name exactly as written, e.g. `annotatedElement`.
   */
  public attribute(name: string): AttributeSlot | undefined {
    return this.source.attributes.get(name);
  }
}
