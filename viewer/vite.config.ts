import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
    build: {
        rollupOptions: {
            input: {
                city: fileURLToPath(new URL("./index.html", import.meta.url)),
                pingkang: fileURLToPath(
                    new URL("./pingkang.html", import.meta.url),
                ),
                houseStudy: fileURLToPath(
                    new URL("./house-study.html", import.meta.url),
                ),
            },
        },
    },
});
