import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

export default defineConfig(() => {
  return {
    build: { rollupOptions: { input: ["index.html", "discover.html"] } },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "arina-chart-sample",
        async transformIndexHtml(html, ctx) {
          if (!ctx.filename.endsWith("discover.html")) return html;
          const { readFileSync } = await import("node:fs");
          const { history } = JSON.parse(
            readFileSync("public/data/dse-history.json", "utf8"),
          );
          const sample = Object.fromEntries(
            ["RENATA", "BRACBANK", "GP"].map((code) => [
              code,
              (history[code] || []).slice(-41),
            ]),
          );
          return html.replace("<!--CHART_DATA-->", () =>
            JSON.stringify(sample).replaceAll("<", "\\u003c"),
          );
        },
      },
    ],
    resolve: {
      alias: {
        "@": path.resolve("."),
      },
    },
    server: {
      host: "0.0.0.0",
      port: 3000,
      strictPort: true,
      hmr: {
        clientPort: 443,
      },
      watch: process.env.DISABLE_HMR === "true" ? null : {},
    },
  };
});
