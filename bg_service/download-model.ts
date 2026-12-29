import { createHash } from "node:crypto";
import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

const URL = "https://huggingface.co/onnx-community/ormbg-ONNX/resolve/034e2d884afbab897e10e78fc5bb566b29533fd6/onnx/model.onnx";
const SHA256 = "2830b6f461809cdc7e2f15d19fc1a898b14ad53504640d4147b525d53ebb09c9";
const dir = join(import.meta.dirname, "models");
const file = join(dir, "ormbg.onnx");

console.log("Downloading ormbg (176 MB)...");
const res = await fetch(URL);
if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
const data = Buffer.from(await res.arrayBuffer());
if (createHash("sha256").update(data).digest("hex") !== SHA256) throw new Error("Checksum mismatch, model not saved");

await mkdir(dir, { recursive: true });
await writeFile(`${file}.tmp`, data);
await rename(`${file}.tmp`, file); // an interrupted write never leaves a broken model
console.log(`Saved ${file}`);
