import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    sourcemap: false,
    manifest: true,
    rolldownOptions: {
      input: {
        landing: "index.html",
        app: "app/index.html",
        adminStats: "admin/stats/index.html",
      },
    },
  },
});
