import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import solid from "@solidjs/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import wails from "@wailsio/runtime/plugins/vite";

// The app's version is written once, in the file the installers are built from.
const config = readFileSync(new URL("../build/config.yml", import.meta.url), "utf8");
const version = /^ +version: "([^"]+)"/m.exec(config)?.[1];
if (!version) throw new Error("no version in build/config.yml");

// https://vitejs.dev/config/
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: {
    host: "127.0.0.1",
    port: Number(process.env.WAILS_VITE_PORT) || 9245,
    strictPort: true,
  },
  plugins: [solid(), tailwindcss(), wails("./bindings")],
});
