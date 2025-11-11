import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
// Restarting server to clear cache
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: ["@emailjs/browser"],
  },
  root: "./", // Explicitly define the root of the project
  build: {
    outDir: "dist", // Explicitly define the output directory for builds
  },
  server: {
    host: true, // listen on all addresses, including LAN
    port: 5173,
    strictPort: false,
    open: true,
    proxy: {
      "/api": {
        target: "http://localhost:3002",
        changeOrigin: true,
      },
    },
  },
});
