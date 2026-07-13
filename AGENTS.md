# AGENTS.md

Authoritative guide for AI coding agents (Claude Code, Codex, etc.) and human
contributors working on **vscode-papyrus**. Read this before making changes.

## 1. What this project is

A VS Code extension that lets users browse and edit **Eclipse Papyrus /
Papyrus-Desktop** UML models (`.uml` UML2 XMI files) without leaving the editor.
The extension is deliberately non-destructive: it edits the semantic model with
minimal, surgical text changes and never rewrites the diagram files.

### MVP feature set

- Discover every Papyrus model in the workspace.
- An activity-bar container **Papyrus** with two tree views:
  - **Models** — pick the model to work on.
  - **Model Explorer** — the element hierarchy of the active model, one codicon
    per metaclass, with each diagram shown (read-only) beneath the element it is
    placed on.
- A **Properties** webview in the panel area (next to Terminal/Output) that edits
  the selected element's `name`, and for comments its `annotatedElement`.
- Double-activating a comment opens its Markdown body in an editor that works
  with VS Code's built-in Markdown preview.

## 2. The Papyrus file format (only `.uml` matters here)

A Papyrus model is a set of files that share a base name:

| File | Meaning | Used by this extension |
| --- | --- | --- |
| `*.uml` | UML2 semantic model (EMF/XMI) | **Yes** — parsed, displayed, edited |
| `*.di` | Papyrus architecture context | Only as a discovery sibling marker |
| `*.notation` | GMF diagram layout (legacy) | Discovery marker; **read-only** — parsed for diagrams, never written |
| `*.aird` | Sirius diagram representations | Discovery marker; **read-only** — parsed for diagrams, never written |
| `*.pdst` | Papyrus-Desktop project marker | Discovery sibling marker |
| `.project` | Eclipse project descriptor | Ignored |

Relevant `.uml` facts the code relies on:

- Elements carry a stable `xmi:id` and an `xmi:type` such as `uml:Package`.
- Containment is expressed by nested elements (`packagedElement`, `ownedComment`,
  …). A child is treated as a tree node **iff it has an `xmi:id`**.
- A `uml:Comment` has a `<body>` child (Markdown, XML-entity-encoded) and an
  optional space-separated `annotatedElement` attribute (multi-valued in UML; the
  MVP edits a single target).
- Comments have **no** `name`. Named elements do.
- Diagrams live in the companion files, not the `.uml`. Each references the
  semantic element it is placed on: a `notation:Diagram` via its `element`
  reference (or a `PapyrusDiagramStyle` owner), a Sirius `DRepresentationDescriptor`
  via its `target`. The reference's `href` fragment (after `#`) is that element's
  `xmi:id`. `DiagramParser` reads these into `Diagram`s.

## 3. Architecture

Clean architecture with domain-driven slices. Dependencies point inward: the
domain never imports `vscode`.

```
src/
  domain/            PURE. No vscode import. 100% unit-tested.
    model/           SourceRange, ElementSource, UmlElement, PapyrusModel, UmlMetaclass, Diagram
    parsing/         UmlModelParser (XMI -> tree, retaining offsets), DiagramParser (companions -> diagrams)
    editing/         XmlText, XmlTextEdit, AttributeEditor, CommentBodyEditor
    discovery/       ModelIdentity — is-a-model predicate, companion-path helpers
  common/            Contributions (ids), Nonce
  workspace/         ModelLoader, ModelDocumentEditor, ModelDiscoveryService, WorkspaceWatchers
  selection/         ActiveModelService — active model + element, events
  explorer/          ModelSelectorProvider, ModelExplorerProvider, icons, presentation
  properties/        PropertiesViewProvider (+ Html, Protocol) — panel webview
  comments/          CommentUri, CommentFileSystemProvider — papyrus-comment: scheme
  commands/          CommandRegistry
  extension.ts       Composition root — the only place that constructs services
  test/{unit,integration,support}
```

### Key invariants — do not break these

1. **The domain layer is pure.** Nothing under `src/domain/` may import `vscode`
   or Node APIs beyond standard library types. This keeps it unit-testable
   without an extension host.
2. **Edits are minimal-diff.** The domain never re-serializes a model. Every edit
   is an `XmlTextEdit` (a single `SourceRange` replacement) computed from source
   offsets, so untouched bytes — formatting, attribute order, `xmi:id`s, diagram
   files — stay identical and the file remains Papyrus-compatible.
3. **Offsets come from the parser.** `@xml-tools` token `endOffset` is
   **inclusive**; convert to the half-open `SourceRange` with `endOffset + 1`.
   See `UmlModelParser` for the exact token semantics (`openBody`,
   `attributesRange`, `closeBody`).
4. **The composition root owns lifetimes.** Construct services only in
   `extension.ts` and register every disposable with the extension context.
5. **Icons are codicons only.** Do not bundle Eclipse Papyrus artwork; it is
   EPL-licensed and would complicate this project's Apache-2.0 license. Map new
   metaclasses in `UmlElementIcons`.

### How edits flow (round trip)

1. Webview / Markdown editor requests a change.
2. A domain editor (`AttributeEditor`, `CommentBodyEditor`) returns an
   `XmlTextEdit`.
3. `ModelDocumentEditor` turns it into a `vscode.WorkspaceEdit` on the `.uml`
   document (participates in undo, dirty state, save).
4. `WorkspaceWatchers` sees the document change and calls
   `ActiveModelService.reload()`, which re-parses and re-fires events.
5. The explorer and properties view re-render from the fresh model.

## 4. Coding conventions

- **Doc comments on every class and member**, including `private`/`protected`
  ones. Use `/** … */`. Document parameters with `@param`.
- **No inline comments.** If code needs explaining, rename or extract until it
  reads on its own. Names must be descriptive enough to remove the need.
- **Small units, single responsibility.** A method does one thing; a class has
  one reason to change. Prefer another small class over a big one.
- **Be precise, avoid sugar.** No speculative abstractions, no dead code, no
  needless options.
- TypeScript `strict` is on, plus `noUnusedLocals`, `noUnusedParameters`,
  `noImplicitReturns`. Keep the build warning-free.
- Formatting is Prettier (`npm run format`); linting is ESLint
  (`npm run lint`). Both must pass.

## 5. Commands

| Task | Command |
| --- | --- |
| Type-check | `npm run check-types` |
| Lint | `npm run lint` |
| Format | `npm run format` (check: `npm run format:check`) |
| Bundle the extension | `npm run build` |
| Unit tests (pure domain, fast) | `npm run test:unit` |
| Integration tests (VS Code host) | `npm run test:integration` |
| All tests | `npm test` |
| Run the extension | Press **F5** ("Run Extension") — opens `fixtures/sample-model` |

`npm run build` and the tests emit to `dist/` (bundle) and `out/` (tsc output for
tests) respectively; both are git-ignored.

## 6. Testing expectations

- **Domain logic is unit-tested against the real fixture** in
  `fixtures/sample-model/example.uml`. Any new parser/editor behavior needs a
  unit test that parses the fixture and asserts a round trip
  (`edit.applyTo(text)` then re-parse).
- **Wiring is integration-tested** in the extension host. Integration tests must
  not save the fixture to disk; mutate the in-memory document and restore it in a
  `finally` block (see `commentEditing.test.ts`).
- Add well-known `xmi:id`s to `src/test/support/fixtures.ts` rather than
  hard-coding them in tests.

## 7. Adding features — a checklist

- Semantic-model behavior → add it to `src/domain/` with unit tests first.
- New editable **attribute** property (text / enum / boolean) → add one entry to
  `DESCRIPTORS` in `ElementPropertyCatalog`. The properties view renders and
  applies it generically; setting a property to its default value removes the
  attribute to keep diffs minimal. No webview or protocol change is needed.
- New **structural** property with a custom control (like the comment
  `annotatedElement` tree or the body button) → extend `PropertiesProtocol`,
  `PropertiesHtml` (the inline script), and `PropertiesViewProvider`. The
  annotation tree is built by the pure `AnnotationTree` helper.
- New metaclass icon → `UmlElementIcons.ICONS_BY_METACLASS`.
- New diagram source format → extend `DiagramParser` to recognize the file's
  root and read each diagram's identity, name, kind and context `xmi:id`. The
  loader attaches the diagrams and the explorer nests them automatically; keep
  the reader pure and unit-test it against a fixture.
- New command/view → add the id to `common/Contributions.ts`, wire it in
  `extension.ts`, and declare it in `package.json` `contributes`.
- Keep `package.json` contributions and `common/Contributions.ts` in sync.

## 8. Licensing

Apache-2.0 (`LICENSE`, `NOTICE`). Runtime dependencies (`@xml-tools/*`) are
Apache-2.0. Do not add EPL-licensed assets or code. Prefer built-in VS Code
capabilities (codicons, Markdown preview) over vendoring Eclipse artifacts.
