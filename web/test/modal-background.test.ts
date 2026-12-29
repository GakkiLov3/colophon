import assert from "node:assert/strict";
import test from "node:test";

test("lockModalBackground keeps the dialog's own contents interactive", async () => {
  class FakeElement {
    children: FakeElement[] = [];
    parentElement: FakeElement | null = null;
    inert = false;
    tag: string;
    constructor(tag: string) {
      this.tag = tag;
    }
    append(child: FakeElement) {
      child.parentElement = this;
      this.children.push(child);
      return child;
    }
  }
  const body = new FakeElement("body");
  const root = body.append(new FakeElement("div"));
  const shell = root.append(new FakeElement("div"));
  const head = shell.append(new FakeElement("header"));
  const main = shell.append(new FakeElement("main"));
  const dialog = root.append(new FakeElement("div"));
  const title = dialog.append(new FakeElement("h2"));
  const label = dialog.append(new FakeElement("label"));
  const button = dialog.append(new FakeElement("button"));

  const prevHTMLElement = globalThis.HTMLElement;
  const prevDocument = globalThis.document;
  (globalThis as unknown as { HTMLElement: unknown }).HTMLElement = FakeElement;
  (globalThis as unknown as { document: unknown }).document = { body };
  try {
    const { lockModalBackground } = await import("../src/lib/useModalFocus.ts");
    const unlock = lockModalBackground(dialog as unknown as HTMLElement);
    assert.equal(shell.inert, true);
    assert.equal(head.inert, false);
    assert.equal(main.inert, false);
    assert.equal(dialog.inert, false);
    assert.equal(title.inert, false);
    assert.equal(label.inert, false);
    assert.equal(button.inert, false);
    unlock();
    assert.equal(shell.inert, false);
    assert.equal(dialog.inert, false);
    assert.equal(title.inert, false);
  } finally {
    (globalThis as unknown as { HTMLElement: unknown }).HTMLElement = prevHTMLElement;
    (globalThis as unknown as { document: unknown }).document = prevDocument;
  }
});
