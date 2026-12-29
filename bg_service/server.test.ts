import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import sharp from "sharp";

process.env.PORT = "0"; // any free port
const { server } = await import("./server.ts");
if (!server.listening) await new Promise((r) => server.once("listening", r));
const url = `http://localhost:${(server.address() as AddressInfo).port}/remove-bg`;
const post = (body: Buffer) => fetch(url, { method: "POST", body: new Uint8Array(body) });
after(() => { server.close(); server.closeAllConnections(); });

test("returns a transparent PNG, upright, at the original size", async () => {
  // orientation 6 = stored sideways, so 60x40 on disk is a 40x60 photo
  const jpg = await sharp({ create: { width: 60, height: 40, channels: 3, background: "red" } })
    .withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const res = await post(jpg);
  assert.equal(res.status, 200);
  const { format, width, height, hasAlpha } = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
  assert.deepEqual({ format, width, height, hasAlpha }, { format: "png", width: 40, height: 60, hasAlpha: true });
});

test("rejects bad uploads and keeps working", async () => {
  assert.equal((await post(Buffer.from("not an image"))).status, 400);
  assert.equal((await post(Buffer.alloc(0))).status, 400);
  assert.equal((await post(Buffer.alloc(11 * 1024 * 1024))).status, 413);
  const bomb = await sharp({ create: { width: 8000, height: 7000, channels: 3, background: "red" } }).png().toBuffer();
  assert.equal((await post(bomb)).status, 400);
  assert.equal((await fetch(url.replace("remove-bg", "health"))).status, 200);
});
