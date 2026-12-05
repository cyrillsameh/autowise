import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In development the website runs on :5173 and forwards /api and /uploads to the Node server on :3000,
// so the browser sees ONE address and login cookies just work.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3000",
      "/uploads": "http://localhost:3000"
    }
  }
});
