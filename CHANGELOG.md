# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.1.0] - Unreleased

### Added

- Workspace discovery of Papyrus `.uml` models that have a Papyrus companion file.
- **Papyrus** activity-bar container with a **Models** selector and a
  **Model Explorer** tree that shows the active model's element hierarchy with a
  codicon per UML metaclass.
- Diagrams from a model's companion files (`.notation`, `.aird`) shown read-only
  in the Model Explorer, nested beneath the element each is placed on. The tree
  refreshes when a companion file changes.
- **Papyrus Properties** panel webview for editing element attributes —
  `name`, `visibility`, package `URI`, classifier `isAbstract` — driven by an
  extensible property catalog, plus a comment's `annotatedElement` chosen from a
  collapsible hierarchy tree.
- Editing a comment's Markdown body in a virtual document (the `papyrus-comment:`
  scheme) compatible with VS Code's built-in Markdown preview.
- Minimal-diff, Papyrus-compatible write-back of all edits.
