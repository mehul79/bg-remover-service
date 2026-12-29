import { useState } from "react";
import { createRoot } from "react-dom/client";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:3001";

function App() {
  const [original, setOriginal] = useState("");
  const [result, setResult] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(file: File) {
    URL.revokeObjectURL(original);
    URL.revokeObjectURL(result);
    setOriginal(URL.createObjectURL(file));
    setResult("");
    setStatus("Removing background...");
    setBusy(true);
    const start = performance.now();
    try {
      const res = await fetch(`${API}/remove-bg`, { method: "POST", body: file });
      if (!res.ok) throw new Error(await res.text());
      const png = await res.blob();
      const seconds = ((performance.now() - start) / 1000).toFixed(1);
      setResult(URL.createObjectURL(png));
      const mb = (n: number) => (n / 1e6).toFixed(1);
      setStatus(`Done in ${seconds} s (sent ${mb(file.size)} MB, got ${mb(png.size)} MB)`);
    } catch (err) {
      // fetch throws TypeError when it can't reach the server
      setStatus(err instanceof TypeError ? `Can't reach the API at ${API}. Is it running?` : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>Background remover test</h1>
      <label>
        Choose a photo:{" "}
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // lets the same photo be picked again
            if (file) upload(file);
          }}
        />
      </label>
      <p role="status">{status}</p>
      <div className="images">
        {original && (
          <figure>
            <img src={original} alt="Original upload" />
            <figcaption>Original</figcaption>
          </figure>
        )}
        {result && (
          <figure>
            <img className="checker" src={result} alt="Background removed" />
            <figcaption>
              <a href={result} download="no-bg.png">Download PNG</a>
            </figcaption>
          </figure>
        )}
      </div>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
