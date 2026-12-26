import { cpSync, createReadStream, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, normalize } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// The PDF viewer decodes some scans with WebAssembly and draws unembedded
// fonts from its own files. Without them those pages come out blank, so they
// are served from the app beside the viewer.
const PDFJS = dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
const PARTS = ["wasm", "iccs", "standard_fonts"];

function pdfjsFiles(): Plugin {
  let out = "dist";
  return {
    name: "pdfjs-files",
    apply: () => !process.env.VITEST,
    configResolved: (config) => void (out = config.build.outDir),
    configureServer(server) {
      server.middlewares.use("/pdfjs", (req, res, next) => {
        const file = normalize((req.url ?? "").split("?")[0]).replace(/^\/+/, "");
        const path = join(PDFJS, file);
        if (!PARTS.includes(file.split("/")[0]) || !existsSync(path)) return next();
        if (path.endsWith(".wasm")) res.setHeader("Content-Type", "application/wasm");
        createReadStream(path).pipe(res);
      });
    },
    closeBundle() {
      for (const part of PARTS) cpSync(join(PDFJS, part), join(out, "pdfjs", part), { recursive: true });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), pdfjsFiles()],
  build: { outDir: "dist", emptyOutDir: true },
  server: {
    proxy: {
      "/api": { target: `http://localhost:${process.env.API_PORT ?? 8791}`, changeOrigin: true },
    },
  },
});
