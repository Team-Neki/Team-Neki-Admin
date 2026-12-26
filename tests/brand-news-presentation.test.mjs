import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("gallery defaults to whole-image fit and preserves keyboard-accessible recovery and preview", async () => {
  const root = new URL("../app/admin/features/brand-news/ui/", import.meta.url);
  const [gallery, image, css] = await Promise.all(["NewsGallery.tsx", "NewsImage.tsx", "BrandNewsScreen.module.css"].map((name) => readFile(new URL(name, root), "utf8")));
  assert.match(gallery, /useState<"contain" \| "width">\("contain"\)/);
  assert.match(gallery, /<Segmented<"contain" \| "width"> name=/);
  assert.match(gallery, /<div key=\{current\}/); // Switching fit must not remount/reload the image.
  assert.match(gallery, /focusable=\{\{ trap: true, focusTriggerAfterClose: true \}\}/);
  assert.match(gallery, /destroyOnHidden/);
  assert.match(gallery, /images\.length > 1/);
  assert.match(gallery, /aria-pressed=\{index === current\}/);
  assert.match(image, /key=\{attempt\} src=\{src\}/);
  assert.match(image, /referrerPolicy="no-referrer"/);
  assert.match(image, /onLoad=\{\(\) => setState\("ready"\)\}/);
  assert.match(image, /onError=\{\(\) => setState\("error"\)\}/);
  assert.match(css, /\.hero \{ height: clamp\([^}]+overflow: auto/);
  assert.match(css, /\.image img \{ display: block;[^}]+object-fit: contain/);
  assert.match(css, /\.image\[data-fit="width"\] img \{ height: auto/);
});
