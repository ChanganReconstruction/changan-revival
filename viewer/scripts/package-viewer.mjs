import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const viewer = fileURLToPath(new URL("../", import.meta.url));
const output = fileURLToPath(new URL("../../build/", import.meta.url));
const archive = "changan-viewer.tar.gz";

await mkdir(output, { recursive: true });
const staging = await mkdtemp(join(output, ".viewer-package-"));
try {
    const dist = join(staging, "dist");
    await build({ root: viewer, publicDir: false, build: { outDir: dist } });
    const license = "OFL-Noto-Serif-SC.txt";
    await copyFile(
        join(viewer, "src/assets/fonts/OFL.txt"),
        join(dist, license),
    );
    const temporary = join(staging, archive);
    execFileSync(
        "tar",
        [
            "-C",
            dist,
            "-czf",
            temporary,
            "index.html",
            "pingkang.html",
            "house-study.html",
            "assets",
            license,
        ],
        { stdio: "inherit" },
    );
    await rename(temporary, join(output, archive));
    console.log(`Viewer 发布包：${join(output, archive)}`);
} finally {
    await rm(staging, { recursive: true, force: true });
}
