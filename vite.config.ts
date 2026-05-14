import { defineConfig } from "vite";

export default defineConfig(({ command, mode }) => {
  const fullPublicBuild = process.env.INK_WUXIA_FULL_PUBLIC_BUILD === "1" || mode === "full-public";

  return {
    publicDir: command === "build" && !fullPublicBuild ? false : "public",
    build: {
      chunkSizeWarningLimit: 1600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes("node_modules/phaser")) {
              return "phaser";
            }
          },
        },
      },
    },
  };
});
