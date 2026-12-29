# Background remover

Removes the background from photos on a normal CPU, no GPU needed. Upload an image, get back a transparent PNG at the same size.

| Folder | What's in it |
|---|---|
| [`bg_service/`](bg_service/README.md) | Node + TypeScript API, using the [ormbg](https://huggingface.co/onnx-community/ormbg-ONNX) model |
| `frontend/` | Small React + Vite page to try it and see how long each photo takes |

## Run it

Needs Node 22.18 or newer. Use two terminals, both starting from the repo root.

API on http://localhost:3001 (the model is a 176 MB one-time download):

```bash
cd bg_service
npm install
npm run model
npm start
```

Test page on http://localhost:5173:

```bash
cd frontend
npm install
npm run dev
```

To point the test page at an API somewhere else, set `VITE_API_URL`, and set `FRONTEND_URL` on the API to the page's address.

## What to expect

On an 8-core laptop, about 2 seconds per photo up to 1200 px. Memory peaked at about 1.5 GB, so use a server with at least 2 GB.

It works best on photos of people. Large, spread-out groups can cut out badly, and iPhone HEIC photos aren't supported.

The API has no login or rate limit, so add those before putting it online. API details and settings are in the [API README](bg_service/README.md).
