import assert from "node:assert/strict";
import test from "node:test";

import { adminApi, AdminApiError, adminImageUrl, toQueryString } from "../app/admin/shared/api/admin-api-client.ts";
import { uploadAdminImages } from "../app/admin/shared/api/media-upload.ts";

const realFetch = globalThis.fetch;
test.afterEach(() => { globalThis.fetch = realFetch; });

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("unwraps BaseResponse data and drops empty query values", async () => {
  let requested;
  globalThis.fetch = async (url, init) => { requested = { url, init }; return json({ resultCode: "S-01", message: "ok", data: { id: 1 } }); };
  assert.deepEqual(await adminApi("/admin/brand", { query: { page: 0, size: 10, supportsQr: undefined, exposeToMap: false, keyword: "" } }), { id: 1 });
  assert.equal(requested.url, "/admin/brand?page=0&size=10&exposeToMap=false");
  assert.equal(requested.init.method, "GET");
  assert.equal(toQueryString({}), "");
});

test("turns ExceptionMsg into AdminApiError with the server message", async () => {
  globalThis.fetch = async () => json({ resultCode: "D-04", message: "존재하지 않는 데이터입니다." }, 400);
  await assert.rejects(adminApi("/admin/pose/1", { method: "DELETE" }), (error) => error instanceof AdminApiError && error.status === 400 && error.code === "D-04" && error.message === "존재하지 않는 데이터입니다.");
  globalThis.fetch = async () => new Response("", { status: 401 });
  await assert.rejects(adminApi("/admin/brand"), (error) => error.status === 401 && error.message === "로그인이 필요합니다.");
  globalThis.fetch = async () => { throw new TypeError("network"); };
  await assert.rejects(adminApi("/admin/brand"), (error) => error.status === 0);
});

test("uploads files with presigned tickets and returns storage keys in order", async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    if (url === "/admin/media/upload") {
      return json({ data: { method: "PUT", expiresAt: "2026-11-30T00:00:00Z", items: [
        { storageKey: "pose/a.webp", uploadTicket: "https://s3.example/a", contentType: "image/webp" },
        { storageKey: "pose/b.webp", uploadTicket: "https://s3.example/b", contentType: "image/webp" },
      ] } });
    }
    return new Response(null, { status: 200 });
  };
  const files = [new File(["a"], "a.webp", { type: "image/webp" }), new File(["bb"], "b.webp", { type: "image/webp" })];
  assert.deepEqual(await uploadAdminImages(files, "POSE"), ["pose/a.webp", "pose/b.webp"]);
  assert.deepEqual(JSON.parse(calls[0].init.body), { items: [{ mediaType: "POSE", contentType: "image/webp", size: 1 }, { mediaType: "POSE", contentType: "image/webp", size: 2 }] });
  assert.deepEqual(calls.slice(1).map((call) => [call.url, call.init.method]), [["https://s3.example/a", "PUT"], ["https://s3.example/b", "PUT"]]);
  await assert.rejects(uploadAdminImages([new File(["x"], "x.png", { type: "image/png" })], "POSE"), (error) => error.status === 400);
});

test("builds same-origin image paths from storage keys", () => {
  assert.equal(adminImageUrl("logo/2026/a b.webp"), "/file/image/logo/2026/a%20b.webp");
});
