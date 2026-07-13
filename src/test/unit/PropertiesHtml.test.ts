import * as assert from "assert";
import * as vm from "vm";
import { PropertiesHtml } from "../../properties/PropertiesHtml";

/** A fake DOM element recording enough state to drive the webview script. */
interface FakeElement {
  tagName: string;
  children: FakeElement[];
  style: Record<string, string>;
  className: string;
  textContent: string;
  id?: string;
  type?: string;
  value?: string;
  checked?: boolean;
  appendChild(child: FakeElement): FakeElement;
  append(...nodes: FakeElement[]): void;
  replaceChildren(...nodes: FakeElement[]): void;
  addEventListener(type: string, handler: () => void): void;
  fire(type: string): void;
}

/** A running instance of the webview script with a captured DOM and posted messages. */
interface Harness {
  posted: Array<Record<string, unknown>>;
  created: FakeElement[];
  show(element: unknown): void;
}

/** Extracts the inline script body from the rendered HTML. */
function extractScript(html: string): string {
  const match = html.match(/<script nonce="[^"]*">([\s\S]*?)<\/script>/);
  assert.ok(match, "the webview should contain an inline script");
  return (match as RegExpMatchArray)[1];
}

/** Builds a fresh DOM harness and runs the webview script inside it. */
function runWebview(): Harness {
  const posted: Array<Record<string, unknown>> = [];
  const created: FakeElement[] = [];
  let messageHandler: ((event: { data: unknown }) => void) | undefined;

  const makeElement = (tagName: string): FakeElement => {
    const handlers: Record<string, Array<() => void>> = {};
    const element: FakeElement = {
      tagName,
      children: [],
      style: {},
      className: "",
      textContent: "",
      appendChild(child) {
        this.children.push(child);
        return child;
      },
      append(...nodes) {
        this.children.push(...nodes);
      },
      replaceChildren(...nodes) {
        this.children = nodes;
      },
      addEventListener(type, handler) {
        (handlers[type] ||= []).push(handler);
      },
      fire(type) {
        (handlers[type] || []).forEach((handler) => handler());
      },
    };
    created.push(element);
    return element;
  };

  const rootElement = makeElement("div");
  rootElement.id = "root";

  const sandbox = {
    document: {
      getElementById: (id: string) => (id === "root" ? rootElement : null),
      createElement: makeElement,
    },
    window: {
      addEventListener: (type: string, handler: (event: { data: unknown }) => void) => {
        if (type === "message") {
          messageHandler = handler;
        }
      },
    },
    acquireVsCodeApi: () => ({
      postMessage: (message: Record<string, unknown>) => posted.push(message),
    }),
    console,
  };

  vm.createContext(sandbox);
  vm.runInContext(extractScript(PropertiesHtml.render("nonce", "csp")), sandbox);

  return {
    posted,
    created,
    show(element: unknown) {
      assert.ok(messageHandler, "the script should register a message handler");
      (messageHandler as (event: { data: unknown }) => void)({
        data: { type: "show", element },
      });
    },
  };
}

/** A comment view model with a small annotation tree. */
const COMMENT_VIEW = {
  id: "_c",
  metaclass: "Comment",
  isComment: true,
  properties: [],
  canEditBody: true,
  annotation: {
    current: "_pkg",
    multiValued: false,
    root: {
      id: "_m",
      label: "model",
      metaclass: "Model",
      selectable: true,
      children: [
        { id: "_pkg", label: "Docs", metaclass: "Package", selectable: true, children: [] },
        { id: "_c", label: "«Comment»", metaclass: "Comment", selectable: false, children: [] },
      ],
    },
  },
};

/** A named element with one of each property control kind. */
const NAMED_VIEW = {
  id: "_p",
  metaclass: "Package",
  isComment: false,
  canEditBody: false,
  annotation: null,
  properties: [
    { key: "name", label: "Name", kind: "text", value: "Docs" },
    {
      key: "visibility",
      label: "Visibility",
      kind: "enum",
      value: "public",
      options: [
        { value: "public", label: "public" },
        { value: "private", label: "private" },
      ],
    },
    { key: "isAbstract", label: "Abstract", kind: "boolean", value: "false" },
  ],
};

describe("Properties webview script", () => {
  it("posts a ready message on load", () => {
    const webview = runWebview();
    assert.ok(webview.posted.some((message) => message.type === "ready"));
  });

  it("renders the annotation tree and posts a target when a node is clicked", () => {
    const webview = runWebview();
    webview.show(COMMENT_VIEW);

    const docsLabel = webview.created.find(
      (element) => element.textContent === "Docs" && element.className.includes("clickable"),
    );
    assert.ok(docsLabel, "the Docs package should render as a clickable node");
    docsLabel?.fire("click");

    assert.strictEqual(
      JSON.stringify(webview.posted.at(-1)),
      JSON.stringify({ type: "changeAnnotatedElement", targetId: "_pkg" }),
    );
  });

  it("does not make the annotating comment itself selectable", () => {
    const webview = runWebview();
    webview.show(COMMENT_VIEW);

    const selfNode = webview.created.find((element) => element.textContent === "«Comment»");
    assert.ok(selfNode);
    assert.ok(selfNode?.className.includes("disabled"));
    assert.ok(!selfNode?.className.includes("clickable"));
  });

  it("posts setProperty from the enum control", () => {
    const webview = runWebview();
    webview.show(NAMED_VIEW);

    const select = webview.created.find((element) => element.tagName === "select");
    assert.ok(select);
    (select as FakeElement).value = "private";
    select?.fire("change");

    assert.strictEqual(
      JSON.stringify(webview.posted.at(-1)),
      JSON.stringify({ type: "setProperty", key: "visibility", value: "private" }),
    );
  });

  it("posts setProperty from the checkbox control", () => {
    const webview = runWebview();
    webview.show(NAMED_VIEW);

    const checkbox = webview.created.find((element) => element.type === "checkbox");
    assert.ok(checkbox);
    (checkbox as FakeElement).checked = true;
    checkbox?.fire("change");

    assert.strictEqual(
      JSON.stringify(webview.posted.at(-1)),
      JSON.stringify({ type: "setProperty", key: "isAbstract", value: "true" }),
    );
  });
});
