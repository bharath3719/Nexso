import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const allowedHosts = (env.VITE_ALLOWED_HOSTS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      // "@/…" → src/. Used by the shadcn/ui components in src/components/ui.
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      port: Number(env.VITE_DEV_PORT || 5173),
      host: env.VITE_DEV_HOST || true,
      allowedHosts: allowedHosts.length ? allowedHosts : true,
    },
    build: {
      rollupOptions: {
        output: {
          // App.jsx lazy-loads each portal. An icon used by two portals would
          // otherwise become its own sub-1 kB chunk; keep every lucide icon
          // in one small chunk instead.
          manualChunks(id) {
            if (id.includes("/node_modules/lucide-react/")) return "icons";
          },
        },
      },
    },
    preview: {
      port: Number(env.VITE_PREVIEW_PORT || 4173),
      host: env.VITE_PREVIEW_HOST || "0.0.0.0",
    },
  };
});
