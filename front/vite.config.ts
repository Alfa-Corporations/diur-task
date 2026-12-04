import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    ...(command === "serve"
      ? [
          {
            name: "disable-dev-manifest",
            transformIndexHtml(html: string) {
              return html.replace(
                /\s*<link rel="manifest" href="\/manifest\.webmanifest"\s*\/>/,
                "",
              );
            },
          },
        ]
      : []),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      manifest: false,
      workbox: {
        navigateFallback: "/index.html",
        globPatterns: ["**/*.{js,css,html,svg,webmanifest}"],
      },
    }),
  ],
  server: {
    proxy: {
      "/api/v1": {
        target: "http://localhost:1811",
        changeOrigin: true,
        headers: { origin: "http://localhost:5173" },
      },
    },
  },
}));
