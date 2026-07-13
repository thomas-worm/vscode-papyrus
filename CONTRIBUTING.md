# Contributing to Papyrus for VS Code

Thanks for your interest in improving this extension! This guide is for **human
contributors**. It covers how to set up the project, the conventions we follow,
and how to get a change merged.

> Looking for the exhaustive architecture reference? [AGENTS.md](AGENTS.md) holds
> the authoritative deep dive (it is also what AI coding agents consume). This
> file is the friendly entry point; AGENTS.md is the detail.

## Ways to contribute

- **Report a bug** or **request a feature** via
  [GitHub issues](https://github.com/thomas-worm/vscode-papyrus/issues). Include
  the VS Code version, the extension version, and — for parsing or editing bugs —
  a small `.uml` snippet that reproduces the problem.
- **Open a pull request** for a fix or feature. For anything non-trivial, please
  open an issue first so we can agree on the approach before you invest time.

## Prerequisites

- **Node.js 20+**
- **VS Code 1.96+**
- Git

## Getting started

```bash
git clone https://github.com/thomas-worm/vscode-papyrus.git
cd vscode-papyrus
npm install
npm run build      # bundle the extension into dist/
npm test           # unit + integration tests
```

Press **F5** in VS Code to launch the **Run Extension** configuration. It opens
the bundled sample model in [fixtures/sample-model/](fixtures/sample-model/) so
you can exercise the extension immediately.

## Everyday commands

| Task | Command |
| --- | --- |
| Type-check | `npm run check-types` |
| Lint | `npm run lint` |
| Format (write / check) | `npm run format` / `npm run format:check` |
| Bundle the extension | `npm run build` |
| Unit tests (fast, pure domain) | `npm run test:unit` |
| Integration tests (VS Code host) | `npm run test:integration` |
| All tests | `npm test` |

`npm run build` emits the bundle to `dist/`; the test compiler emits to `out/`.
Both directories are git-ignored.

## Project structure

The code follows a clean architecture with domain-driven slices; dependencies
point inward and the domain layer never imports `vscode`.

```
src/
  domain/       Pure model, parsing, editing and discovery logic (no vscode). 100% unit-tested.
  common/       Shared identifiers and helpers.
  workspace/    Loading, discovery and file watching.
  selection/    The active model and element, plus change events.
  explorer/     The Models and Model Explorer tree views.
  properties/   The properties webview.
  comments/     The virtual Markdown documents that back comment bodies.
  commands/     Command registrations.
  extension.ts  The single composition root — the only place services are constructed.
  test/         Unit, integration and shared fixtures.
```

See [AGENTS.md](AGENTS.md) for the full architecture, the Papyrus file format
notes, and the round-trip editing model.

## Coding standards

These are hard requirements — please match them so review stays about substance:

- **Doc comments on every class and member**, including `private` and
  `protected` ones. Use `/** … */` and document parameters with `@param`.
- **No inline comments.** If code needs a comment to be understood, rename or
  extract until it reads on its own.
- **Small units, single responsibility.** A method does one thing; a class has
  one reason to change. Prefer another small class over a big one.
- **Keep the domain layer pure.** Nothing under `src/domain/` may import `vscode`
  or Node APIs — that is what keeps it unit-testable.
- **Edits are minimal-diff.** Model changes are computed as single
  character-range replacements against the original source, never by
  re-serializing, so untouched bytes (formatting, attribute order, `xmi:id`s,
  diagram files) stay identical and the file remains Papyrus-compatible.
- **Icons are codicons only.** Do not bundle Eclipse Papyrus artwork; it is
  EPL-licensed and would complicate this project's Apache-2.0 license.
- TypeScript runs in `strict` mode with `noUnusedLocals`, `noUnusedParameters`
  and `noImplicitReturns`. Keep the build warning-free.
- Formatting is [Prettier](https://prettier.io) and linting is
  [ESLint](https://eslint.org); both must pass.

## Testing expectations

- **Domain logic is unit-tested against the real fixture** in
  `fixtures/sample-model/example.uml`. New parser or editor behavior needs a unit
  test that parses the fixture and asserts a round trip.
- **Wiring is integration-tested** in the VS Code extension host. Integration
  tests must **not** save the fixture to disk — mutate the in-memory document and
  restore it in a `finally` block (see `src/test/integration/`).
- Add well-known `xmi:id`s to `src/test/support/fixtures.ts` rather than
  hard-coding them in individual tests.

## Pull request checklist

Before you open a PR, please make sure:

- [ ] `npm run check-types`, `npm run lint`, and `npm run format:check` pass.
- [ ] `npm test` passes (unit **and** integration).
- [ ] New or changed behavior is covered by tests.
- [ ] Public classes and members have doc comments.
- [ ] [CHANGELOG.md](CHANGELOG.md) has an entry under the unreleased section.
- [ ] The change is focused; unrelated refactors go in a separate PR.

Write clear, imperative commit messages (e.g. `Add diagram nodes to the model
explorer`) and keep each PR to one logical change.

## Code of conduct

Please be respectful and constructive in issues, reviews, and discussions. We
want this to be a welcoming project for contributors of all backgrounds.

## License

By contributing, you agree that your contributions are licensed under the
project's [Apache-2.0](LICENSE) license.
