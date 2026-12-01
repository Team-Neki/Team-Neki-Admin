import assert from "node:assert/strict";
import test from "node:test";

import { FIRST_PAGE, PAGE_SIZE_OPTIONS, serverPagination } from "../app/admin/shared/ui/server-pagination.ts";

test("offers 20/50/100 within the server size limit and resets to page 1 when the size changes", () => {
  assert.deepEqual(PAGE_SIZE_OPTIONS, [20, 50, 100]);
  assert.deepEqual(FIRST_PAGE, { page: 1, size: 20 });
  const changes = [];
  const props = serverPagination({ page: 3, size: 20 }, 230, (next) => changes.push(next));
  assert.equal(props.current, 3);
  assert.equal(props.pageSize, 20);
  assert.equal(props.showSizeChanger, true);
  props.onChange(4, 20);
  props.onChange(4, 50);
  assert.deepEqual(changes, [{ page: 4, size: 20 }, { page: 1, size: 50 }]);
});
