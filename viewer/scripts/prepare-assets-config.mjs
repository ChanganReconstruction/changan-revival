import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseArgs, parseEnv } from "node:util";
import { resolveSceneAssets } from "../src/apps/city/scene-assets.ts";

const { values } = parseArgs({
    options: {
        "env-file": { type: "string" },
        out: { type: "string" },
    },
});
const envFile = values["env-file"] ?? new URL("../.env", import.meta.url);
const output =
    values.out ?? new URL("../public/assets.config.json", import.meta.url);
const scenes = JSON.parse(
    await readFile(new URL("../config/scenes.json", import.meta.url), "utf8"),
);
let assetBase;
try {
    assetBase = parseEnv(await readFile(envFile, "utf8")).ASSET_BASE_URL;
} catch (error) {
    if (values["env-file"] !== undefined || error.code !== "ENOENT")
        throw error;
}
const baseUrl = process.env.ASSET_BASE_URL ?? assetBase ?? "/changan-assets/";
const config = { baseUrl, scenes };
for (const id of Object.keys(scenes)) {
    resolveSceneAssets(
        config,
        id,
        new URL("https://viewer.example/assets.config.json"),
    );
}
if (values.out === undefined)
    await mkdir(new URL("./", output), { recursive: true });
await writeFile(output, `${JSON.stringify(config, null, 4)}\n`);
