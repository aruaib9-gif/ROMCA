import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// Relative paths, so the built folder can be hosted at any address.
export default defineConfig({ base: "./", plugins: [react()], build: { chunkSizeWarningLimit: 1300 } });
