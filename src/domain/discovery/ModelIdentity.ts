/**
 * Pure rules that decide whether a file is a Papyrus model worth surfacing.
 *
 * A `.uml` file counts as a discoverable model only when it is accompanied by a
 * Papyrus companion file that shares its base name, which distinguishes an
 * editable project model from a bare imported library.
 */
export class ModelIdentity {
  /** File extension of a UML semantic model. */
  public static readonly MODEL_EXTENSION = ".uml";

  /** Companion extensions that mark a `.uml` file as part of a Papyrus project. */
  public static readonly SIBLING_EXTENSIONS: readonly string[] = [
    ".di",
    ".pdst",
    ".notation",
    ".aird",
  ];

  /** Companion extensions whose files define diagrams placed on model elements. */
  public static readonly DIAGRAM_EXTENSIONS: readonly string[] = [".notation", ".aird"];

  /**
   * Whether a file name denotes a UML semantic model.
   * @param fileName A file name, without directory.
   */
  public static isModelFile(fileName: string): boolean {
    return fileName.toLowerCase().endsWith(ModelIdentity.MODEL_EXTENSION);
  }

  /**
   * Returns the base name of a model file, i.e. the name without its extension.
   * @param modelFileName A `.uml` file name.
   */
  public static baseName(modelFileName: string): string {
    return modelFileName.slice(0, modelFileName.length - ModelIdentity.MODEL_EXTENSION.length);
  }

  /**
   * Whether any sibling file marks the model file as part of a Papyrus project.
   * @param modelFileName A `.uml` file name.
   * @param siblingFileNames File names found in the same directory.
   */
  public static hasPapyrusSibling(
    modelFileName: string,
    siblingFileNames: readonly string[],
  ): boolean {
    const base = ModelIdentity.baseName(modelFileName);
    const expected = new Set(
      ModelIdentity.SIBLING_EXTENSIONS.map((extension) => `${base}${extension}`),
    );
    return siblingFileNames.some((name) => expected.has(name));
  }

  /**
   * Whether a file is a discoverable Papyrus model: a `.uml` file with a Papyrus
   * companion sibling.
   * @param modelFileName A file name, without directory.
   * @param siblingFileNames File names found in the same directory.
   */
  public static isModelResource(
    modelFileName: string,
    siblingFileNames: readonly string[],
  ): boolean {
    return (
      ModelIdentity.isModelFile(modelFileName) &&
      ModelIdentity.hasPapyrusSibling(modelFileName, siblingFileNames)
    );
  }

  /**
   * Removes the final extension from a file path, e.g. `a/b.notation` becomes
   * `a/b`. A path whose last segment has no dot is returned unchanged.
   * @param filePath A file path using either separator style.
   */
  public static withoutExtension(filePath: string): string {
    const lastDot = filePath.lastIndexOf(".");
    const lastSeparator = Math.max(filePath.lastIndexOf("/"), filePath.lastIndexOf("\\"));
    return lastDot > lastSeparator ? filePath.slice(0, lastDot) : filePath;
  }

  /**
   * Whether two file paths are companions, i.e. they sit in the same directory
   * and share a base name, differing only by extension.
   * @param filePath One file path.
   * @param otherFilePath Another file path.
   */
  public static areCompanions(filePath: string, otherFilePath: string): boolean {
    return (
      ModelIdentity.withoutExtension(filePath) === ModelIdentity.withoutExtension(otherFilePath)
    );
  }
}
