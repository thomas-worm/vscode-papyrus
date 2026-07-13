import * as assert from "assert";
import { DiagramParser } from "../../domain/parsing/DiagramParser";
import { readSampleAird, readSampleNotation, SampleDiagrams, SampleIds } from "../support/fixtures";

describe("DiagramParser", () => {
  const parser = new DiagramParser();

  it("reads a legacy GMF .notation diagram with its context element", () => {
    const diagrams = parser.parse(readSampleNotation());
    assert.strictEqual(diagrams.length, 1);
    const [diagram] = diagrams;
    assert.strictEqual(diagram.id, SampleDiagrams.notation.id);
    assert.strictEqual(diagram.name, SampleDiagrams.notation.name);
    assert.strictEqual(diagram.kind, SampleDiagrams.notation.kind);
    assert.strictEqual(diagram.contextElementId, SampleIds.buildingBlockPackage);
  });

  it("reads a Sirius .aird representation with its target element", () => {
    const diagrams = parser.parse(readSampleAird());
    assert.strictEqual(diagrams.length, 1);
    const [diagram] = diagrams;
    assert.strictEqual(diagram.id, SampleDiagrams.aird.id);
    assert.strictEqual(diagram.name, SampleDiagrams.aird.name);
    assert.strictEqual(diagram.kind, SampleDiagrams.aird.kind);
    assert.strictEqual(diagram.contextElementId, SampleIds.buildingBlockPackage);
  });

  it("returns no diagrams for an unrelated document", () => {
    const architecture =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<architecture:ArchitectureDescription xmlns:architecture="urn:a"/>';
    assert.deepStrictEqual(parser.parse(architecture), []);
  });

  it("returns no diagrams for empty text", () => {
    assert.deepStrictEqual(parser.parse(""), []);
  });

  it("reads several diagrams from an xmi:XMI notation wrapper", () => {
    const wrapped =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<xmi:XMI xmlns:xmi="http://www.omg.org/XMI" xmlns:notation="urn:n">' +
      '<notation:Diagram xmi:id="_a" type="PapyrusUMLClassDiagram" name="First">' +
      '<element href="example.uml#_one"/></notation:Diagram>' +
      '<notation:Diagram xmi:id="_b" type="PapyrusUMLUseCaseDiagram" name="Second">' +
      '<element href="example.uml#_two"/></notation:Diagram>' +
      "</xmi:XMI>";
    const diagrams = parser.parse(wrapped);
    assert.deepStrictEqual(
      diagrams.map((diagram) => [diagram.id, diagram.name, diagram.kind, diagram.contextElementId]),
      [
        ["_a", "First", "Class Diagram", "_one"],
        ["_b", "Second", "Use Case Diagram", "_two"],
      ],
    );
  });

  it("falls back to the PapyrusDiagramStyle owner when no element reference exists", () => {
    const styled =
      '<notation:Diagram xmlns:notation="urn:n" xmi:id="_c" type="PapyrusUMLComponentDiagram" ' +
      'xmlns:xmi="http://www.omg.org/XMI" name="Owned">' +
      '<element xsi:nil="true" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"/>' +
      '<styles xmi:type="style:PapyrusDiagramStyle" xmlns:style="urn:s">' +
      '<owner href="example.uml#_owned"/></styles>' +
      "</notation:Diagram>";
    const [diagram] = parser.parse(styled);
    assert.strictEqual(diagram.contextElementId, "_owned");
  });

  it("ignores nested element references when reading a notation context", () => {
    const nested =
      '<notation:Diagram xmlns:notation="urn:n" xmlns:xmi="http://www.omg.org/XMI" ' +
      'xmi:id="_d" type="PapyrusUMLComponentDiagram" name="Nested">' +
      '<children xmi:id="_shape"><element href="example.uml#_inner"/></children>' +
      '<element href="example.uml#_outer"/>' +
      "</notation:Diagram>";
    const [diagram] = parser.parse(nested);
    assert.strictEqual(diagram.contextElementId, "_outer");
  });

  it("labels an unknown diagram kind generically", () => {
    const untyped =
      '<notation:Diagram xmlns:notation="urn:n" xmlns:xmi="http://www.omg.org/XMI" ' +
      'xmi:id="_e" name="Untyped"><element href="example.uml#_x"/></notation:Diagram>';
    const [diagram] = parser.parse(untyped);
    assert.strictEqual(diagram.kind, "Diagram");
  });
});
