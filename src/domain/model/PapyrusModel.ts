import { Diagram } from "./Diagram";
import { UmlElement } from "./UmlElement";

/**
 * A parsed Papyrus UML model: its root element, an identity index over every
 * element, the diagrams placed on those elements, and the exact source text the
 * model was parsed from.
 *
 * The retained source text is what makes minimal-diff editing possible; editors
 * compute character-range replacements against it rather than re-serializing.
 */
export class PapyrusModel {
  /** Absolute path of the backing `.uml` file, used as the model's identity. */
  public readonly filePath: string;

  /** Human-readable model name, taken from the root element or the file name. */
  public readonly name: string;

  /** The `uml:Model` element at the top of the hierarchy. */
  public readonly root: UmlElement;

  /** The full source text the model was parsed from. */
  public readonly text: string;

  /** Diagrams defined in the model's companion files, in load order. */
  public readonly diagrams: readonly Diagram[];

  /** Index of every element by its `xmi:id`, built once at construction. */
  private readonly elementsById: ReadonlyMap<string, UmlElement>;

  /**
   * Creates a model and builds its identity index.
   * @param filePath Absolute path of the `.uml` file.
   * @param name Human-readable model name.
   * @param root The root `uml:Model` element.
   * @param text The full source text.
   * @param diagrams Diagrams from the model's companion files.
   */
  public constructor(
    filePath: string,
    name: string,
    root: UmlElement,
    text: string,
    diagrams: readonly Diagram[] = [],
  ) {
    this.filePath = filePath;
    this.name = name;
    this.root = root;
    this.text = text;
    this.diagrams = diagrams;
    this.elementsById = PapyrusModel.indexById(root);
  }

  /**
   * Returns a copy of this model carrying the given diagrams.
   * @param diagrams Diagrams from the model's companion files.
   */
  public withDiagrams(diagrams: readonly Diagram[]): PapyrusModel {
    return new PapyrusModel(this.filePath, this.name, this.root, this.text, diagrams);
  }

  /**
   * Returns the element with the given `xmi:id`, or `undefined` if none exists.
   * @param id The `xmi:id` to look up.
   */
  public findById(id: string): UmlElement | undefined {
    return this.elementsById.get(id);
  }

  /**
   * Returns the diagrams placed on the element with the given `xmi:id`.
   * @param elementId The context element's `xmi:id`. An empty id matches no
   * diagram, so an unidentified element never claims one.
   */
  public diagramsFor(elementId: string): Diagram[] {
    if (!elementId) {
      return [];
    }
    return this.diagrams.filter((diagram) => diagram.contextElementId === elementId);
  }

  /**
   * Returns the diagrams whose context element is absent from the model, so they
   * can still be surfaced instead of silently dropped. This is disjoint from
   * {@link diagramsFor}: a diagram with an empty or unknown context is an orphan
   * and is never also claimed by an element.
   */
  public orphanDiagrams(): Diagram[] {
    return this.diagrams.filter((diagram) => !this.elementsById.has(diagram.contextElementId));
  }

  /**
   * Walks the element tree depth-first and returns an id-to-element index.
   * @param root The element to start indexing from.
   */
  private static indexById(root: UmlElement): ReadonlyMap<string, UmlElement> {
    const index = new Map<string, UmlElement>();
    const pending: UmlElement[] = [root];
    while (pending.length > 0) {
      const element = pending.pop() as UmlElement;
      if (element.id) {
        index.set(element.id, element);
      }
      pending.push(...element.children);
    }
    return index;
  }
}
