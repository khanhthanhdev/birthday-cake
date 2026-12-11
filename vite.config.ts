import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// https://vite.dev/config/
// The Cloudflare plugin runs the Worker and a local R2 bucket inside `vite dev`.
export default defineConfig({
  plugins: [react(), cloudflare()],
});
