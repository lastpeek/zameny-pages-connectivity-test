import { test } from "node:test";
import assert from "node:assert/strict";
import { COLOR_MODE_KEY, applyColorMode, colorMode, themeBootstrap } from "../src/ui/appearance";

test("theme bootstrap only restores light or dark and never touches accent colours", () => {
  assert.ok(themeBootstrap.includes(COLOR_MODE_KEY));
  assert.ok(themeBootstrap.includes('dataset.mode'));
  assert.ok(!themeBootstrap.includes("accent"));
  assert.equal(colorMode("dark"), "dark");
  assert.equal(colorMode("light"), "light");
  assert.equal(colorMode("purple"), "light");
  assert.equal(colorMode(null), "light");
});

test("applying a theme updates the root attribute and browser chrome colours", () => {
  const attrs: Record<string, string> = {};
  const dataset: Record<string, string> = {};
  const fakeDocument = {
    documentElement: { dataset },
    querySelector(selector: string) {
      return {
        setAttribute(name: string, value: string) {
          attrs[selector + ":" + name] = value;
        },
      };
    },
  };
  (globalThis as any).document = fakeDocument;
  try {
    applyColorMode("dark");
    assert.equal(dataset.mode, "dark");
    assert.equal(attrs['meta[name="theme-color"]:content'], "#121211");
    assert.equal(attrs['meta[name="color-scheme"]:content'], "dark");
    applyColorMode("light");
    assert.equal(dataset.mode, "light");
    assert.equal(attrs['meta[name="theme-color"]:content'], "#faf9f7");
    assert.equal(attrs['meta[name="color-scheme"]:content'], "light");
  } finally {
    delete (globalThis as any).document;
  }
});
