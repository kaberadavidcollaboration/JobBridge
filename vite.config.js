import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const modulePath = id.replace(/\\/g, "/");
          if (!modulePath.includes("/node_modules/")) return undefined;
          if (modulePath.includes("/@supabase/")) return "supabase-vendor";
          if (modulePath.includes("/@react-three/fiber/")) return "fiber-vendor";
          if (modulePath.includes("/three/")) return "three-vendor";
          if (modulePath.includes("/react-router")) return "router-vendor";
          if (modulePath.includes("/react/") || modulePath.includes("/react-dom/") || modulePath.includes("/scheduler/")) {
            return "react-vendor";
          }
          return "vendor";
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": "http://localhost:3001",
    },
  },
});
