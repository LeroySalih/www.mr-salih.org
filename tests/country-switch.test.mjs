import { test } from "node:test";
import assert from "node:assert/strict";
import { initCountrySwitch } from "../public/js/site.js";

// What nginx does with the choice is checked in tests/nginx.test.sh, against the real container.
function setup(country) {
  let change;
  const select = { value: "sa", addEventListener: (t, f) => { if (t === "change") change = f; } };
  const form = { dataset: { country }, querySelector: () => select };
  const root = { cookie: "", querySelector: (q) => (q === ".country-switch" ? form : null) };
  let reloads = 0;
  initCountrySwitch(root, () => reloads++);
  return { root, select, pick: (v) => { select.value = v; change(); }, reloads: () => reloads };
}

test("the country drop-down starts on the country nginx is showing", () => {
  assert.equal(setup("uk").select.value, "uk");
  assert.equal(setup("sa").select.value, "sa");
});

test("choosing a country remembers it for the whole preview and reloads the page", () => {
  const s = setup("sa");
  s.pick("uk");
  assert.match(s.root.cookie, /^preview_country=uk; path=\/;/);
  assert.equal(s.reloads(), 1);
});

test("a page without the drop-down (the live sites) is left alone", () => {
  assert.doesNotThrow(() => initCountrySwitch({ querySelector: () => null }));
});
