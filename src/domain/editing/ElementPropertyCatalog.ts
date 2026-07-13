import { UmlElement } from "../model/UmlElement";
import { AttributeEditor } from "./AttributeEditor";
import { XmlText } from "./XmlText";
import { XmlTextEdit } from "./XmlTextEdit";

/** How a property is presented and edited in the properties view. */
export type PropertyKind = "text" | "enum" | "boolean";

/** A single choice for an enumerated property. */
export interface PropertyOption {
  /** The value written to the model. */
  readonly value: string;

  /** The label shown to the user. */
  readonly label: string;
}

/** A property of the selected element, with its current value, for the view. */
export interface PropertyField {
  /** The backing attribute name. */
  readonly key: string;

  /** The label shown to the user. */
  readonly label: string;

  /** How the value is edited. */
  readonly kind: PropertyKind;

  /** The current value, decoded for display. */
  readonly value: string;

  /** The available choices, for enumerated properties. */
  readonly options?: readonly PropertyOption[];
}

/**
 * Internal description of one editable attribute and the elements it applies to.
 */
interface PropertyDescriptor {
  /** The backing attribute name. */
  readonly key: string;

  /** The label shown to the user. */
  readonly label: string;

  /** How the value is edited. */
  readonly kind: PropertyKind;

  /** Choices for an enumerated property. */
  readonly options?: readonly PropertyOption[];

  /** Value at which the attribute is omitted, keeping the file at its default. */
  readonly defaultValue?: string;

  /** Whether the value must be XML-encoded before it is written. */
  readonly encode: boolean;

  /** Whether the property applies to a given element. */
  appliesTo(element: UmlElement): boolean;
}

/** Metaclasses that are UML named elements carrying `name` and `visibility`. */
const NAMED_METACLASSES = new Set(["Model", "Package", "Actor", "Component", "Dependency"]);

/** Metaclasses that are UML classifiers carrying `isAbstract`. */
const CLASSIFIER_METACLASSES = new Set(["Component"]);

/** The four UML visibility values. */
const VISIBILITY_OPTIONS: readonly PropertyOption[] = [
  { value: "public", label: "public" },
  { value: "private", label: "private" },
  { value: "protected", label: "protected" },
  { value: "package", label: "package" },
];

/** All editable attribute properties, in display order. */
const DESCRIPTORS: readonly PropertyDescriptor[] = [
  {
    key: "name",
    label: "Name",
    kind: "text",
    encode: true,
    appliesTo: (element) => NAMED_METACLASSES.has(element.metaclass),
  },
  {
    key: "visibility",
    label: "Visibility",
    kind: "enum",
    options: VISIBILITY_OPTIONS,
    defaultValue: "public",
    encode: false,
    appliesTo: (element) =>
      NAMED_METACLASSES.has(element.metaclass) || element.metaclass === "PackageImport",
  },
  {
    key: "URI",
    label: "URI",
    kind: "text",
    encode: true,
    appliesTo: (element) => element.metaclass === "Package" || element.metaclass === "Model",
  },
  {
    key: "isAbstract",
    label: "Abstract",
    kind: "boolean",
    defaultValue: "false",
    encode: false,
    appliesTo: (element) => CLASSIFIER_METACLASSES.has(element.metaclass),
  },
];

/**
 * The set of attribute-backed properties the extension can edit, and the logic
 * that reads their current values and turns a change into a surgical edit.
 *
 * Properties are declared once in {@link DESCRIPTORS}; adding a new one is a
 * single entry there. Setting a property to its default value removes the
 * attribute so the file stays at its natural default and diffs stay minimal.
 */
export class ElementPropertyCatalog {
  /** Editor used to write attribute changes. */
  private readonly editor: AttributeEditor;

  /**
   * Creates the catalog.
   * @param editor Editor used to produce attribute edits.
   */
  public constructor(editor: AttributeEditor) {
    this.editor = editor;
  }

  /**
   * Returns the editable properties of an element with their current values.
   * @param element The element to inspect.
   */
  public fieldsFor(element: UmlElement): PropertyField[] {
    return DESCRIPTORS.filter((descriptor) => descriptor.appliesTo(element)).map((descriptor) => ({
      key: descriptor.key,
      label: descriptor.label,
      kind: descriptor.kind,
      options: descriptor.options,
      value: ElementPropertyCatalog.currentValue(element, descriptor),
    }));
  }

  /**
   * Produces the edit that sets a property to a new value, or `undefined` when
   * the property does not apply to the element.
   * @param element The element to edit.
   * @param text The full model source, needed when removing an attribute.
   * @param key The property key.
   * @param value The new value.
   */
  public edit(
    element: UmlElement,
    text: string,
    key: string,
    value: string,
  ): XmlTextEdit | undefined {
    const descriptor = DESCRIPTORS.find((candidate) => candidate.key === key);
    if (!descriptor || !descriptor.appliesTo(element)) {
      return undefined;
    }
    if (ElementPropertyCatalog.isDefault(descriptor, value)) {
      return this.editor.removeAttribute(element, text, key);
    }
    const encoded = descriptor.encode ? XmlText.encodeAttribute(value) : value;
    return this.editor.setAttribute(element, key, encoded);
  }

  /**
   * Reads a descriptor's current value from an element, falling back to the
   * default when the attribute is absent.
   * @param element The element to read.
   * @param descriptor The property descriptor.
   */
  private static currentValue(element: UmlElement, descriptor: PropertyDescriptor): string {
    const raw = element.attribute(descriptor.key)?.rawValue;
    if (raw === undefined) {
      return descriptor.defaultValue ?? "";
    }
    return descriptor.kind === "text" ? XmlText.decode(raw) : raw;
  }

  /**
   * Whether a value equals the descriptor's default, meaning the attribute
   * should be omitted. Text properties treat the empty string as their default.
   * @param descriptor The property descriptor.
   * @param value The candidate value.
   */
  private static isDefault(descriptor: PropertyDescriptor, value: string): boolean {
    return value === (descriptor.defaultValue ?? "");
  }
}
