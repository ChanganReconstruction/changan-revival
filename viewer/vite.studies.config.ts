import { defineConfig } from "vite";

export default defineConfig({
    appType: "mpa",
    server: {
        host: "0.0.0.0",
        port: 5175,
        strictPort: true,
        open: true,
    },
    plugins: [
        {
            name: "studies-home",
            configureServer(server) {
                server.middlewares.use((request, _response, next) => {
                    const url = request.url ?? "";
                    if (url === "/" || url.startsWith("/?")) {
                        request.url = `/house-study.html${url.slice(1)}`;
                    }
                    next();
                });
            },
        },
    ],
});
