import * as assert from "assert";
import { Diagram } from "../../domain/model/Diagram";
import { DiagramParser } from "../../domain/parsing/DiagramParser";
import { UmlModelParser } from "../../domain/parsing/UmlModelParser";
import {
  readSampleAird,
  readSampleNotation,
  readSampleUml,
  SampleDiagrams,
  SampleIds,
  SAMPLE_UML_PATH,
} from "../support/fixtures";

describe("PapyrusModel diagrams", () => {
  const diagramParser = new DiagramParser();
  const bareModel = new UmlModelParser().parse(SAMPLE_UML_PATH, readSampleUml());
  const diagrams = [
    ...diagramParser.parse(readSampleNotation()),
    ...diagramParser.parse(readSampleAird()),
  ];
  const model = bareModel.withDiagrams(diagrams);

  it("carries the diagrams attached to it", () => {
    assert.strictEqual(model.diagrams.length, 2);
    assert.strictEqual(bareModel.diagrams.length, 0);
  });

  it("returns the diagrams placed on a given element", () => {
    const placed = model.diagramsFor(SampleIds.buildingBlockPackage);
    assert.deepStrictEqual(
      placed.map((diagram) => diagram.name).sort(),
      [SampleDiagrams.notation.name, SampleDiagrams.aird.name].sort(),
    );
  });

  it("returns no diagrams for an element that has none", () => {
    assert.deepStrictEqual(model.diagramsFor(SampleIds.administratorActor), []);
  });

  it("reports diagrams whose context element is missing as orphans", () => {
    const orphan = new Diagram("_x", "Loose", "Class Diagram", "_missing");
    const withOrphan = bareModel.withDiagrams([orphan]);
    assert.deepStrictEqual(withOrphan.orphanDiagrams(), [orphan]);
    assert.deepStrictEqual(model.orphanDiagrams(), []);
  });

  it("treats an empty-context diagram as an orphan only, never claimed by an element", () => {
    const orphan = new Diagram("_x", "Loose", "Class Diagram", "");
    const withOrphan = bareModel.withDiagrams([orphan]);
    assert.deepStrictEqual(withOrphan.diagramsFor(""), []);
    assert.deepStrictEqual(withOrphan.orphanDiagrams(), [orphan]);
  });
});
