import * as fs from "fs";
import * as path from "path";

/** Absolute path of the bundled sample Papyrus model directory. */
export const SAMPLE_MODEL_DIR = path.resolve(process.cwd(), "fixtures", "sample-model");

/** Absolute path of the sample model's `.uml` file. */
export const SAMPLE_UML_PATH = path.join(SAMPLE_MODEL_DIR, "example.uml");

/** Absolute path of the sample model's legacy GMF `.notation` file. */
export const SAMPLE_NOTATION_PATH = path.join(SAMPLE_MODEL_DIR, "example.notation");

/** Absolute path of the sample model's Sirius `.aird` file. */
export const SAMPLE_AIRD_PATH = path.join(SAMPLE_MODEL_DIR, "example.aird");

/** Reads the sample model's `.uml` source text. */
export function readSampleUml(): string {
  return fs.readFileSync(SAMPLE_UML_PATH, "utf8");
}

/** Reads the sample model's `.notation` source text. */
export function readSampleNotation(): string {
  return fs.readFileSync(SAMPLE_NOTATION_PATH, "utf8");
}

/** Reads the sample model's `.aird` source text. */
export function readSampleAird(): string {
  return fs.readFileSync(SAMPLE_AIRD_PATH, "utf8");
}

/** Well-known `xmi:id`s from the sample model, used across tests. */
export const SampleIds = {
  /** The root `uml:Model`. */
  model: "_LvO-AGqAEfGhz_JEWM1XrA",
  /** The `Documentation` package. */
  documentationPackage: "_Sc8MIGqAEfGhz_JEWM1XrA",
  /** The `Introduction and Goals` package. */
  introductionPackage: "_gsb7QGqBEfGhz_JEWM1XrA",
  /** The first comment on the `Documentation` package (arc42 preamble). */
  aboutComment: "_Nur30GqBEfGhz_JEWM1XrA",
  /** A comment nested inside another comment, with no `annotatedElement`. */
  nestedComment: "_0zTg4GqXEfGhz_JEWM1XrA",
  /** The `Administrator` actor. */
  administratorActor: "_HisyEGsCEfGhz_JEWM1XrA",
  /** The `System X` component. */
  systemXComponent: "_rud94GtIEfGhz_JEWM1XrA",
  /** The `Building Block View` package that both sample diagrams are placed on. */
  buildingBlockPackage: "_ABhCkGqUEfGhz_JEWM1XrA",
} as const;

/** Well-known diagram identities from the sample model's companion files. */
export const SampleDiagrams = {
  /** The GMF `.notation` component diagram. */
  notation: { id: "_DjtpcGsBEfGhz_JEWM1XrA", name: "BuildingBlockView", kind: "Component Diagram" },
  /** The Sirius `.aird` component diagram. */
  aird: { id: "_GREgMGsEEfGhz_JEWM1XrA", name: "BuildingBlockView2", kind: "Component Diagram" },
} as const;
