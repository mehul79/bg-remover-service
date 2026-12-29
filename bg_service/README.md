# Background remover API

Node + TypeScript, CPU only. Uses the [ormbg](https://huggingface.co/onnx-community/ormbg-ONNX) model (Apache-2.0).

```bash
npm install
npm run model   # downloads the 176 MB model into models/
npm start       # http://localhost:3001
```

Needs Node 22.18 or newer, which runs `.ts` files directly. Also: `npm run dev`, `npm test`, `npm run typecheck`.

## API

`POST /remove-bg` takes the raw image file as the request body and returns a transparent PNG at the same size.

```ts
const res = await fetch("http://localhost:3001/remove-bg", { method: "POST", body: file });
if (!res.ok) throw new Error(await res.text());
const url = URL.createObjectURL(await res.blob());
```

- Formats: JPG, PNG, WebP, AVIF, GIF (first frame), TIFF. iPhone HEIC is not supported.
- Limits: 10 MB and 50 megapixels.
- Errors: 400 unreadable image, 413 file too large, 500 processing failed.

`GET /health` returns `ok`.

## Settings (environment variables)

| Name | Default | |
|---|---|---|
| `PORT` | `3001` | |
| `FRONTEND_URL` | `http://localhost:5173` | The one site allowed to call this from a browser |

## Before going live

There is no login or rate limit: anyone who finds the URL can use up your CPU. Images are processed one at a time, so simultaneous requests wait in line.

Measured on an 8-core laptop: about 2.2 s per photo up to 1200 px, and 4 s for a 48-megapixel photo (which returned a 39 MB PNG). Memory peaked at about 1.5 GB, so use a server with at least 2 GB.

