/**
 * A diagram defined in a Papyrus companion file (`.notation` or `.aird`) and
 * placed on a semantic element of the model.
 *
 * Diagrams are surfaced read-only: the explorer shows each one beneath the
 * element it was created on, but the extension never edits the diagram files.
 */
export class Diagram {
  /** Stable identifier of the diagram within its companion file. */
  public readonly id: string;

  /** Human-readable diagram name shown in the tree. */
  public readonly name: string;

  /** Human-readable diagram kind, e.g. `Component Diagram`. */
  public readonly kind: string;

  /** `xmi:id` of the semantic element the diagram is placed on. */
  public readonly contextElementId: string;

  /**
   * Creates a diagram descriptor.
   * @param id Stable identifier within the companion file.
   * @param name Human-readable diagram name.
   * @param kind Human-readable diagram kind.
   * @param contextElementId `xmi:id` of the element the diagram is placed on.
   */
  public constructor(id: string, name: string, kind: string, contextElementId: string) {
    this.id = id;
    this.name = name;
    this.kind = kind;
    this.contextElementId = contextElementId;
  }
}
