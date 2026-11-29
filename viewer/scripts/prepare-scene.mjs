import { createReadStream, createWriteStream, existsSync } from "node:fs";
import {
    link,
    mkdir,
    mkdtemp,
    open,
    readdir,
    rm,
    stat,
} from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const usage = `pnpm prepare:scene
pnpm prepare:scene --input <原始目录或HTML> --output <发布目录或HTML>`;
const isHtml = (path) => path.toLowerCase().endsWith(".html");
const marker = Buffer.from("const T = globalThis.THREE");
const ready = "$('gate').hidden=true;startWalking();";
const draw = "  viewer?.update();viewer?.render();";
const launch = "requestAnimationFrame(frame);loadScene();";

// 当前只支持已有的高斯漫游导出模板；未知模板不猜测注入位置。
function bridgeWalkthrough(tail) {
    for (const anchor of [ready, draw, launch, "</script>"]) {
        if (tail.split(anchor).length !== 2)
            throw new Error(`不支持此 HTML 导出模板：缺少唯一标记 ${anchor}`);
    }

    // 沿用已发布 Viewer 接收的消息类型，不要求重新部署前端。
    return tail
        .replace(
            ready,
            "$('gate').hidden=true;if(embedded)paused();else startWalking();",
        )
        .replace(
            draw,
            `${draw}
  if(embedded && !firstFrame) {
    firstFrame=true;
    requestAnimationFrame(()=>sendToCity('ready'));
  }`,
        )
        .replace(
            launch,
            `
const embedParams = new URLSearchParams(location.search);
const parentOrigin = embedParams.get('parentOrigin') || location.origin;
const embedded = parent !== window && embedParams.get('embed') === '1';
let firstFrame = false;
const sendToCity = (state) => parent.postMessage({type:'changan:jianfusi',state},parentOrigin);
if(embedded){
 addEventListener('message',event=>{
  if(event.source===parent && event.origin===parentOrigin &&
     event.data?.type==='changan:jianfusi-activate')startWalking();
 });
 addEventListener('webglcontextlost',()=>sendToCity('error'),true);
 addEventListener('error',()=>sendToCity('error'));
 addEventListener('unhandledrejection',()=>sendToCity('error'));
}
requestAnimationFrame(frame);
loadScene().then(()=>{if(embedded && !ready)sendToCity('error')});
`,
        )
        .replace(
            "</script>",
            '</script><template id="changan-courtyard-demo"></template>',
        );
}

async function readTail(input) {
    const handle = await open(input, "r");
    try {
        const { size } = await handle.stat();
        const offset = Math.max(0, size - 64 * 1024);
        const buffer = Buffer.alloc(size - offset);
        let read = 0;
        while (read < buffer.length) {
            const { bytesRead } = await handle.read(
                buffer,
                read,
                buffer.length - read,
                offset + read,
            );
            if (bytesRead === 0) throw new Error("未能读取完整的 HTML 末尾。");
            read += bytesRead;
        }
        const start = buffer.lastIndexOf(marker);
        if (start === -1)
            throw new Error("不支持此 HTML 导出模板：未找到漫游脚本。");
        return {
            prefixLength: offset + start,
            tail: new TextDecoder("utf-8", { fatal: true }).decode(
                buffer.subarray(start),
            ),
        };
    } finally {
        await handle.close();
    }
}

async function prepareScene(input, output) {
    if (input === output) throw new Error("输入和输出不能是同一个文件。");
    const { prefixLength, tail } = await readTail(input);
    const patched = bridgeWalkthrough(tail);
    const parent = dirname(output);
    await mkdir(parent, { recursive: true });
    const staging = await mkdtemp(join(parent, ".scene-"));
    const temporary = join(staging, "scene.html");
    try {
        async function* scene() {
            // 内嵌模型按字节流复制，不把整个大文件载入内存。
            if (prefixLength > 0)
                yield* createReadStream(input, { end: prefixLength - 1 });
            yield patched;
        }
        await pipeline(scene(), createWriteStream(temporary, { flags: "wx" }));
        // 原子发布且不覆盖已有文件，包括指向原件的软链接或硬链接。
        await link(temporary, output);
    } finally {
        await rm(staging, { recursive: true, force: true });
    }
}

async function prepareDirectory(input, output) {
    const outputFromInput = relative(input, output);
    if (
        outputFromInput === "" ||
        (!isAbsolute(outputFromInput) &&
            outputFromInput !== ".." &&
            !outputFromInput.startsWith(`..${sep}`))
    )
        throw new Error("发布目录不能与原始目录相同或位于其内部。");

    const entries = await readdir(input, {
        recursive: true,
        withFileTypes: true,
    });
    const files = entries
        .filter((entry) => entry.isFile() && isHtml(entry.name))
        .map((entry) => relative(input, join(entry.parentPath, entry.name)))
        .sort();
    let generated = 0;
    let skipped = 0;
    let failed = 0;
    for (const file of files) {
        const target = join(output, file);
        try {
            if (!existsSync(target)) {
                await prepareScene(join(input, file), target);
                generated += 1;
                console.log(`已生成：${target}`);
                continue;
            }
        } catch (error) {
            if (error.code !== "EEXIST") {
                failed += 1;
                console.error(`${file}：${error.message}`);
                continue;
            }
        }
        skipped += 1;
        console.log(`跳过（输出已存在）：${target}`);
    }
    console.log(
        `扫描 ${files.length} 个 HTML：生成 ${generated}，跳过 ${skipped}，失败 ${failed}。`,
    );
    if (failed > 0) process.exitCode = 1;
}

try {
    const { values } = parseArgs({
        options: {
            input: { type: "string" },
            output: { type: "string" },
            help: { type: "boolean", short: "h" },
        },
    });
    if (values.help) {
        console.log(usage);
    } else if (values.input === undefined && values.output === undefined) {
        await prepareDirectory(
            fileURLToPath(new URL("../../scene-sources/", import.meta.url)),
            fileURLToPath(
                new URL("../../build/scene-assets/", import.meta.url),
            ),
        );
    } else {
        if (!values.input || !values.output)
            throw new Error(`请同时指定输入和输出。用法：${usage}`);
        const input = resolve(values.input);
        const output = resolve(values.output);
        if ((await stat(input)).isDirectory()) {
            await prepareDirectory(input, output);
        } else {
            if (!isHtml(input) || !isHtml(output))
                throw new Error(`输入和输出都必须是 HTML。用法：${usage}`);
            await prepareScene(input, output);
            console.log(`已生成发布版 HTML：${output}`);
        }
    }
} catch (error) {
    console.error(
        error.code === "EEXIST"
            ? "输出已存在，不会覆盖。请使用新的输出路径。"
            : error.message,
    );
    process.exitCode = 1;
}
