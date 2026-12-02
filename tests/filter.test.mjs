import { test } from "node:test";
import assert from "node:assert/strict";
import { initFilters } from "../public/js/site.js";

// Minimal DOM stub: just what initFilters touches.
function el(attrs = {}) {
  const listeners = {};
  return { hidden: false, dataset: attrs, attrs: {}, listeners,
    setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener(t, f) { listeners[t] = f; }, click() { listeners.click?.({ preventDefault() {} }); } };
}
function setup() {
  const buttons = ["all", "dt", "web", "ai"].map((f) => el({ filter: f }));
  const cats = ["dt", "web", "ai", "web", "web"];
  const cards = cats.map((c) => el({ category: c }));
  const group = { querySelectorAll: () => buttons };
  const root = { querySelector: () => group, querySelectorAll: (q) => (q.includes("category") ? cards : []) };
  initFilters(root);
  const shown = () => cards.filter((c) => !c.hidden).length;
  const pressed = () => buttons.filter((b) => b.attrs["aria-pressed"] === "true").length;
  return { buttons, shown, pressed };
}
test("filters show the right number of cards", () => {
  const { buttons, shown, pressed } = setup();
  const [all, dt, web, ai] = buttons;
  ai.click(); assert.equal(shown(), 1); assert.equal(pressed(), 1);
  web.click(); assert.equal(shown(), 3);
  dt.click(); assert.equal(shown(), 1);
  all.click(); assert.equal(shown(), 5); assert.equal(pressed(), 1);
});
