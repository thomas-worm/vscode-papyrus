import { UmlElement } from "../domain/model/UmlElement";
import { ElementNode } from "./PropertiesProtocol";

/**
 * Builds the element hierarchy shown by the comment annotation picker.
 *
 * The tree mirrors the model's containment so a target can be navigated to
 * rather than found in a flat list. Every element is selectable except the
 * annotating comment itself and any element lacking a stable id.
 * @param root The model's root element.
 * @param commentId The id of the comment whose annotation is being edited.
 */
export function buildAnnotationTree(root: UmlElement, commentId: string): ElementNode {
  return toNode(root, commentId);
}

/**
 * Maps an element and its descendants into an {@link ElementNode}.
 * @param element The element to map.
 * @param commentId The id of the comment being edited.
 */
function toNode(element: UmlElement, commentId: string): ElementNode {
  return {
    id: element.id,
    label: element.name ?? `«${element.metaclass}»`,
    metaclass: element.metaclass,
    selectable: element.id.length > 0 && element.id !== commentId,
    children: element.children.map((child) => toNode(child, commentId)),
  };
}
