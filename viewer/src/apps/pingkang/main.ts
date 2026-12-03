import "./style.css";
import { area, type Court, doorPath, type Home, type Land, landColors, planWard, type Point, type Rect, SITES, WARD } from "./plan.ts";
import type { SceneView, createScene } from "./scene.ts";

const plan = planWard();
function element<T extends HTMLElement>(id: string): T {
    const node = document.getElementById(id);
    if (!node) throw new Error(`Missing #${id}`);
    return node as T;
}
const map = element("plan");
const canvas = element<HTMLCanvasElement>("scene");
const status = element("scene-status");
const selection = element("selection");
const reset = element<HTMLButtonElement>("reset-view");
const courts = new Map(plan.courts.map((court) => [court.id, court]));
const homes = new Map(plan.courts.flatMap((court) => court.homes.map((home) => [home.id, { court, home }] as const)));
const names: Record<Land, string> = { housing: "住宅院落", road: "道路与巷道", site: "寺观与宅第", open: "公共留白", wall: "坊墙用地" };
const fmt = new Intl.NumberFormat("zh-CN");
element("total").textContent = fmt.format(homes.size);
element("courts").textContent = fmt.format(courts.size);
element("sectors").innerHTML = (["西北", "东北", "西南", "东南"] as const).map((sector) => {
    const rows = plan.courts.filter((court) => court.sector === sector);
    const count = rows.reduce((n, court) => n + court.homes.length, 0);
    return `<tr><th scope="row">${sector}</th><td>${count}</td><td>${rows.length}</td></tr>`;
}).join("");
element("legend").innerHTML = Object.entries(names).map(([kind, label]) => {
    const size = plan.ground.filter((g) => g.kind === kind).reduce((n, g) => n + area(g.rect), 0);
    return `<div class="legend-row"><i style="background:${landColors[kind as Land]}"></i><span>${label}</span><span>${(size / 10_000).toFixed(2)} 公顷</span></div>`;
}).join("");

const sy = (y: number) => WARD.h - y;
const drawRect = (r: Rect, attributes: string) => `<rect x="${r.x}" y="${sy(r.y + r.h)}" width="${r.w}" height="${r.h}" ${attributes}/>`;
const line = (points: Point[]) => points.map((p) => `${p.x},${sy(p.y)}`).join(" ");
const labels = [
    ...SITES.map((site) => ({ name: site.name, x: site.rect.x + site.rect.w / 2, y: site.rect.y + site.rect.h / 2 })),
    { name: "十字街", x: 318, y: 237 },
    { name: "南门", x: 489, y: -16 },
    { name: "北门†", x: 489, y: 531 },
    { name: "西门", x: -25, y: 238 },
    { name: "东门？†", x: 994, y: 238 },
];
map.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-63 -34 1085.5 585" role="img" aria-labelledby="plan-title plan-desc">
    <title id="plan-title">天宝平康坊用地与户数试绘</title>
    <desc id="plan-desc">平康坊四区、十字街、支巷、寺观和住户分布。右侧清册可查找住户和院落。</desc>
    ${plan.ground.map(({ kind, rect }) => drawRect(rect, `fill="${landColors[kind]}"`)).join("")}
    ${plan.courts.map((court) => `<g data-court="${court.id}">
        ${drawRect(court.rect, 'fill="transparent" stroke="#866a4d" stroke-width="0.8"')}
        ${court.homes.map((home) => `<g data-home="${home.id}">${drawRect(home.cell, 'fill="transparent" stroke="#f3dcc1" stroke-width="0.55" stroke-dasharray="2 2"')}${drawRect(home.house, 'fill="#666553"')}</g>`).join("")}
        <circle cx="${court.gate.x}" cy="${sy(court.gate.y)}" r="1.1" fill="#f7e8cb" pointer-events="none"/>
    </g>`).join("")}
    <g fill="#382f25" text-anchor="middle" dominant-baseline="central" paint-order="stroke" stroke="#ede2ce" stroke-width="3" stroke-linejoin="round" pointer-events="none" font-size="14">
        ${labels.map(({ name, x, y }) => `<text x="${x}" y="${sy(y)}">${name}</text>`).join("")}
    </g>
    <g fill="#584733" font-size="13" text-anchor="middle" transform="translate(975 21)">
        <text x="0" y="-15">北</text><path d="M0 -8 l-4 13 l4 -2 l4 2 Z"/>
    </g>
    <g fill="#584733" font-size="11" transform="translate(15 532)">
        <path d="M0 0v-5m0 3h100m0 2v-5" fill="none" stroke="#584733" stroke-width="1.4"/><text x="108" y="2">100 米</text>
    </g>
    <g id="map-selection" pointer-events="none"></g>
</svg>`;
const overlay = map.querySelector<SVGGElement>("#map-selection");
if (!overlay) throw new Error("Missing map overlay");
const mapSelection = overlay;
function select(court: Court, home?: Home) {
    const points = home ? doorPath(court, home) : [court.gate, court.street];
    mapSelection.innerHTML = [
        drawRect(court.rect, 'fill="#fff2c7" fill-opacity=".36" stroke="#923929" stroke-width="2"'),
        home ? drawRect(home.house, 'fill="#913e32"') : "",
        `<polyline points="${line(points)}" fill="none" stroke="#8d382b" stroke-width="1.65" stroke-dasharray="2.5 1.3"/>`,
        ...points.filter((_, i) => i === 0 || i === points.length - 1).map((p) => `<circle cx="${p.x}" cy="${sy(p.y)}" r="2.2" fill="#8d382b" stroke="#fff0d2" stroke-width=".9"/>`),
    ].join("");
    const info = `${court.sector}片 · ${court.id} 院 · ${court.homes.length} 户共用一门`;
    selection.textContent = home ? `${home.id} 户 · ${info}。红虚线：户门 → 共用院门 → 支巷。` : `${info}。红虚线：院门 → 支巷。`;
}
map.addEventListener("click", (event) => {
    if (!(event.target instanceof Element)) return;
    const id = event.target.closest("[data-court]")?.getAttribute("data-court");
    const homeId = event.target.closest("[data-home]")?.getAttribute("data-home");
    const court = id && courts.get(id);
    if (court) select(court, homeId ? homes.get(homeId)?.home : undefined);
});
element<HTMLFormElement>("lookup").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = element<HTMLInputElement>("home-id");
    const [, prefix, digits] = /^([HY])0*(\d+)$/i.exec(input.value.trim()) ?? [];
    const mode = prefix?.toUpperCase();
    const home = mode === "H" ? homes.get(`H${digits.padStart(4, "0")}`) : undefined;
    const court = mode === "Y" ? courts.get(`Y${digits.padStart(3, "0")}`) : undefined;
    if (!home && !court) {
        selection.textContent = "未找到该编号。试试 H0001 或 Y001。";
        return;
    }
    void show("plan");
    if (home) select(home.court, home.home);
    else if (court) select(court);
});

type View = "plan" | SceneView;
const captions: Record<View, string> = {
    plan: "点选一间住宅或一座院落，查看从户门到支巷的出入路径。",
    overview: "一千户与寺宅留白同框。拖动旋转，滚轮缩放，右键拖动平移。",
    lane: "从南门入坊后向东，在菩提寺以北看支巷、院门和成排的民居。",
};
const buttons = [...document.querySelectorAll<HTMLButtonElement>("[data-view]")];
let view: View = "plan";
let scene: ReturnType<typeof createScene> | undefined;
async function show(next: View) {
    view = next;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.view === next));
    map.hidden = next !== "plan";
    canvas.hidden = next === "plan";
    status.hidden = true;
    reset.hidden = next === "plan";
    element("caption").textContent = captions[next];
    if (next === "plan") {
        scene?.hide();
        return;
    }
    try {
        if (!scene) {
            status.textContent = "正在铺设三维坊图…";
            status.hidden = false;
            const { createScene: makeScene } = await import("./scene.ts");
            if (next !== view) return;
            scene ??= makeScene(canvas, plan);
        }
        scene.show(next);
        status.hidden = true;
    } catch (error) {
        console.warn("Pingkang preview:", error);
        status.textContent = "当前浏览器无法打开三维场景；仍可查看用地与户数。";
        status.hidden = false;
        reset.hidden = true;
    }
}
for (const button of buttons) {
    button.addEventListener("click", () => void show(button.dataset.view as View));
}
reset.addEventListener("click", () => void show(view));
