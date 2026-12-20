// Build config for the page pre-renderer (src/entry-server.jsx). Used by `npm run build`.
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

const stub = path.resolve(__dirname, "./src/ssr/stub.jsx");

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      // Browser-only libraries used by dashboard screens.
      { find: /^react-quill$/, replacement: stub },
      { find: /^react-quill\/.*\.css$/, replacement: stub },
    ],
  },
  ssr: { noExternal: true },
  build: { ssr: "src/entry-server.jsx", outDir: "dist-ssr", emptyOutDir: true },
});
