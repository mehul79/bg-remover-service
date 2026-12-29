import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import * as ort from "onnxruntime-node";
import sharp from "sharp";

const SIZE = 1024; // ormbg's fixed input size
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_PIXELS = 50_000_000; // a small file can decode to gigabytes
const session = await ort.InferenceSession.create(join(import.meta.dirname, "models/ormbg.onnx"));

class BadImage extends Error {}

async function removeBg(input: Buffer): Promise<Buffer> {
  // rotate() applies the phone's EXIF orientation
  const { data: rgb, info } = await sharp(input, { limitInputPixels: MAX_PIXELS })
    .rotate().flatten({ background: "#fff" }).toColourspace("srgb").raw()
    .toBuffer({ resolveWithObject: true })
    .catch((err) => { throw new BadImage("Could not read image", { cause: err }); });
  const { width, height } = info;
  const image = sharp(rgb, { raw: { width, height, channels: 3 } });

  const px = await image.clone().resize(SIZE, SIZE, { fit: "fill", kernel: "linear" }).raw().toBuffer();
  const x = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++)
    for (let c = 0; c < 3; c++) x[c * SIZE * SIZE + i] = px[i * 3 + c] / 255;

  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, SIZE, SIZE]) });
  const mask = out[session.outputNames[0]].data as Float32Array; // already 0..1
  const alpha = Buffer.from(Uint8ClampedArray.from(mask, (v) => v * 255));

  const fullAlpha = await sharp(alpha, { raw: { width: SIZE, height: SIZE, channels: 1 } })
    .resize(width, height, { fit: "fill", kernel: "linear" }).extractChannel(0).raw().toBuffer();
  return image.joinChannel(fullAlpha, { raw: { width, height, channels: 1 } }).png().toBuffer();
}

// One image at a time, so simultaneous requests don't multiply memory use.
// shortcut: the queue is unbounded and in-process, add a limit or more instances if waits get long
let queue: Promise<unknown> = Promise.resolve();
function enqueue(input: Buffer): Promise<Buffer> {
  const job = queue.then(() => removeBg(input));
  queue = job.catch(() => {});
  return job;
}

export const server = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", process.env.FRONTEND_URL ?? "http://localhost:5173");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  if (req.method === "GET" && req.url === "/health") return res.end("ok");
  if (req.method !== "POST" || req.url !== "/remove-bg") return res.writeHead(404).end("Not found");
  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      // keep reading past the limit: closing mid-upload hides the 413 from the client
      if (size <= MAX_BYTES) chunks.push(chunk);
    }
    if (size > MAX_BYTES) return res.writeHead(413).end("Image too large (10 MB max)");
    if (size === 0) return res.writeHead(400).end("Send the image as the request body");
    const png = await enqueue(Buffer.concat(chunks));
    res.writeHead(200, { "Content-Type": "image/png" }).end(png);
  } catch (err) {
    if (err instanceof BadImage) return res.writeHead(400).end(err.message);
    console.error(err);
    res.writeHead(500).end("Background removal failed");
  }
}).listen(process.env.PORT ?? 3001, () => console.log(`Listening on port ${(server.address() as AddressInfo).port}`));
