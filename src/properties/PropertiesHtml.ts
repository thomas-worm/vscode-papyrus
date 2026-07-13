/**
 * Renders the static HTML shell of the properties webview.
 *
 * The page is intentionally content-free: the extension pushes the selected
 * element with a `show` message and the inline script builds the form via DOM
 * APIs, so no user text is ever interpolated into markup. A strict
 * Content-Security-Policy and a per-render nonce guard the single inline script.
 */
export class PropertiesHtml {
  /**
   * Builds the webview HTML.
   * @param nonce A single-use nonce authorizing the inline script.
   * @param cspSource The webview's {@link vscode.Webview.cspSource} value.
   */
  public static render(nonce: string, cspSource: string): string {
    return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; style-src ${cspSource} 'nonce-${nonce}'; script-src 'nonce-${nonce}';"
    />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <style nonce="${nonce}">
      body {
        padding: 0.75rem 1rem;
        color: var(--vscode-foreground);
        font-family: var(--vscode-font-family);
        font-size: var(--vscode-font-size);
      }
      .placeholder {
        color: var(--vscode-descriptionForeground);
      }
      table {
        border-collapse: collapse;
        width: 100%;
        max-width: 720px;
      }
      th {
        text-align: left;
        font-weight: 600;
        vertical-align: top;
        padding: 0.35rem 1rem 0.35rem 0;
        white-space: nowrap;
        width: 11rem;
        color: var(--vscode-descriptionForeground);
      }
      td {
        padding: 0.35rem 0;
      }
      input[type="text"],
      select {
        width: 100%;
        box-sizing: border-box;
        padding: 0.25rem 0.4rem;
        color: var(--vscode-input-foreground);
        background: var(--vscode-input-background);
        border: 1px solid var(--vscode-input-border, transparent);
        border-radius: 2px;
        font-family: inherit;
        font-size: inherit;
      }
      .mono {
        font-family: var(--vscode-editor-font-family, monospace);
        color: var(--vscode-descriptionForeground);
        word-break: break-all;
      }
      button {
        color: var(--vscode-button-foreground);
        background: var(--vscode-button-background);
        border: none;
        padding: 0.3rem 0.8rem;
        border-radius: 2px;
        cursor: pointer;
      }
      button:hover {
        background: var(--vscode-button-hoverBackground);
      }
      .section {
        margin-top: 1rem;
        max-width: 720px;
      }
      .section h3 {
        margin: 0 0 0.4rem 0;
        font-size: inherit;
        color: var(--vscode-descriptionForeground);
      }
      .toolbar {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        margin-bottom: 0.4rem;
      }
      .toolbar .current {
        color: var(--vscode-descriptionForeground);
      }
      .link {
        color: var(--vscode-textLink-foreground);
        cursor: pointer;
      }
      .tree {
        max-height: 260px;
        overflow: auto;
        border: 1px solid var(--vscode-input-border, var(--vscode-panel-border));
        border-radius: 2px;
      }
      .row {
        display: flex;
        align-items: center;
        padding: 2px 4px;
        white-space: nowrap;
      }
      .row.selected {
        background: var(--vscode-list-activeSelectionBackground);
        color: var(--vscode-list-activeSelectionForeground);
      }
      .twistie {
        width: 16px;
        flex: 0 0 16px;
        text-align: center;
        cursor: pointer;
        user-select: none;
        color: var(--vscode-descriptionForeground);
      }
      .label {
        flex: 1 1 auto;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .label.clickable {
        cursor: pointer;
      }
      .label.clickable:hover {
        text-decoration: underline;
      }
      .label.disabled {
        color: var(--vscode-descriptionForeground);
      }
      .meta {
        flex: 0 0 auto;
        margin-left: 0.5rem;
        color: var(--vscode-descriptionForeground);
        font-size: 0.85em;
      }
      .row.selected .meta {
        color: inherit;
      }
    </style>
  </head>
  <body>
    <div id="root"><p class="placeholder">Select an element to edit its properties.</p></div>
    <script nonce="${nonce}">
      const vscode = acquireVsCodeApi();
      const root = document.getElementById("root");
      const expanded = new Set();
      let renderedId = null;

      function placeholder(text) {
        root.replaceChildren();
        const p = document.createElement("p");
        p.className = "placeholder";
        p.textContent = text;
        root.appendChild(p);
      }

      function row(label, valueNode) {
        const tr = document.createElement("tr");
        const th = document.createElement("th");
        th.textContent = label;
        const td = document.createElement("td");
        td.appendChild(valueNode);
        tr.append(th, td);
        return tr;
      }

      function textNode(value, className) {
        const span = document.createElement("span");
        if (className) span.className = className;
        span.textContent = value;
        return span;
      }

      function propertyControl(field) {
        if (field.kind === "boolean") {
          const input = document.createElement("input");
          input.type = "checkbox";
          input.checked = field.value === "true";
          input.addEventListener("change", () =>
            vscode.postMessage({
              type: "setProperty",
              key: field.key,
              value: input.checked ? "true" : "false",
            })
          );
          return input;
        }
        if (field.kind === "enum") {
          const select = document.createElement("select");
          for (const option of field.options || []) {
            const el = document.createElement("option");
            el.value = option.value;
            el.textContent = option.label;
            select.appendChild(el);
          }
          select.value = field.value;
          select.addEventListener("change", () =>
            vscode.postMessage({ type: "setProperty", key: field.key, value: select.value })
          );
          return select;
        }
        const input = document.createElement("input");
        input.type = "text";
        input.value = field.value;
        input.addEventListener("change", () =>
          vscode.postMessage({ type: "setProperty", key: field.key, value: input.value })
        );
        return input;
      }

      function findNode(node, id) {
        if (!node) return null;
        if (node.id === id) return node;
        for (const child of node.children) {
          const found = findNode(child, id);
          if (found) return found;
        }
        return null;
      }

      function collectAncestors(node, id, trail, out) {
        if (!node) return false;
        if (node.id === id) {
          for (const ancestor of trail) out.add(ancestor.id);
          return true;
        }
        trail.push(node);
        for (const child of node.children) {
          if (collectAncestors(child, id, trail, out)) {
            trail.pop();
            return true;
          }
        }
        trail.pop();
        return false;
      }

      function renderTreeInto(container, root, current) {
        container.replaceChildren();
        const walk = (node, depth) => {
          const rowEl = document.createElement("div");
          rowEl.className = node.id === current ? "row selected" : "row";
          rowEl.style.paddingLeft = 4 + depth * 14 + "px";

          const twistie = document.createElement("span");
          twistie.className = "twistie";
          if (node.children.length > 0) {
            twistie.textContent = expanded.has(node.id) ? "▾" : "▸";
            twistie.addEventListener("click", () => {
              if (expanded.has(node.id)) expanded.delete(node.id);
              else expanded.add(node.id);
              renderTreeInto(container, root, current);
            });
          } else {
            twistie.textContent = "";
          }
          rowEl.appendChild(twistie);

          const label = document.createElement("span");
          label.textContent = node.label;
          label.className = node.selectable ? "label clickable" : "label disabled";
          if (node.selectable) {
            label.addEventListener("click", () =>
              vscode.postMessage({ type: "changeAnnotatedElement", targetId: node.id })
            );
          }
          rowEl.appendChild(label);
          rowEl.appendChild(textNode(node.metaclass, "meta"));
          container.appendChild(rowEl);

          if (expanded.has(node.id)) {
            for (const child of node.children) walk(child, depth + 1);
          }
        };
        walk(root, 0);
      }

      function renderAnnotation(section, annotation) {
        const heading = document.createElement("h3");
        heading.textContent = "Annotated element";
        section.appendChild(heading);

        if (annotation.multiValued) {
          section.appendChild(
            textNode((annotation.current || "") + " (multiple — read-only)", "placeholder")
          );
          return;
        }
        if (!annotation.root) {
          section.appendChild(textNode("No elements available.", "placeholder"));
          return;
        }

        const toolbar = document.createElement("div");
        toolbar.className = "toolbar";
        const currentNode = findNode(annotation.root, annotation.current);
        toolbar.appendChild(
          textNode("Current: " + (currentNode ? currentNode.label : "(none)"), "current")
        );
        const clear = textNode("Clear", "link");
        clear.addEventListener("click", () =>
          vscode.postMessage({ type: "changeAnnotatedElement", targetId: null })
        );
        toolbar.appendChild(clear);
        section.appendChild(toolbar);

        const tree = document.createElement("div");
        tree.className = "tree";
        renderTreeInto(tree, annotation.root, annotation.current);
        section.appendChild(tree);
      }

      function seedExpansion(element) {
        expanded.clear();
        if (element.annotation && element.annotation.root) {
          expanded.add(element.annotation.root.id);
          collectAncestors(element.annotation.root, element.annotation.current, [], expanded);
        }
      }

      function render(element) {
        if (!element) {
          placeholder("Select an element to edit its properties.");
          renderedId = null;
          return;
        }
        if (element.id !== renderedId) {
          seedExpansion(element);
          renderedId = element.id;
        }
        root.replaceChildren();

        const table = document.createElement("table");
        table.appendChild(row("Type", textNode(element.metaclass)));
        table.appendChild(row("Id", textNode(element.id, "mono")));
        for (const field of element.properties) {
          table.appendChild(row(field.label, propertyControl(field)));
        }
        root.appendChild(table);

        if (element.annotation) {
          const section = document.createElement("div");
          section.className = "section";
          renderAnnotation(section, element.annotation);
          root.appendChild(section);
        }

        if (element.canEditBody) {
          const section = document.createElement("div");
          section.className = "section";
          const heading = document.createElement("h3");
          heading.textContent = "Body";
          section.appendChild(heading);
          const button = document.createElement("button");
          button.textContent = "Edit body in Markdown editor";
          button.addEventListener("click", () => vscode.postMessage({ type: "editBody" }));
          section.appendChild(button);
          root.appendChild(section);
        }
      }

      window.addEventListener("message", (event) => {
        const message = event.data;
        if (message && message.type === "show") {
          render(message.element);
        }
      });

      vscode.postMessage({ type: "ready" });
    </script>
  </body>
</html>`;
  }
}
