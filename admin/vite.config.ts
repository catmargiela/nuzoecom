import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/** In development the API runs apart (backend/): these paths are passed on, so cookies stay on one origin. */
const API = "http://127.0.0.1:8080";

export default defineConfig({
  plugins: [react()],
  server: { port: 5180, strictPort: true, proxy: { "/api": API, "/media": API } },
});
