import assert from "node:assert/strict";
import test from "node:test";

import { clickableRow } from "../app/admin/shared/ui/clickable-row.ts";

const key = (row, key, target = row) => {
  let prevented = false;
  row.onKeyDown({ key, target, currentTarget: row, preventDefault: () => { prevented = true; } });
  return prevented;
};

test("a clickable row opens on click and on Enter or Space only when the row itself is focused", () => {
  let opened = 0;
  const row = clickableRow(() => { opened++; });
  assert.equal(row.className, "clickable-row");
  assert.equal(row.tabIndex, 0);
  row.onClick();
  assert.equal(key(row, "Enter"), true);
  assert.equal(key(row, " "), true);
  assert.equal(opened, 3);
  // 행 안의 링크·버튼에서 올라온 Enter 와 다른 키는 행을 열지 않는다.
  assert.equal(key(row, "Enter", {}), false);
  assert.equal(key(row, "Tab"), false);
  assert.equal(opened, 3);
});
