export type SceneAssets = { scene: URL; video?: URL };

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : undefined;
}

function httpUrl(value: unknown, base: URL): URL {
  if (typeof value !== 'string' || !value.trim()) throw new Error('资源地址为空');
  const url = new URL(value.trim(), base);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('请使用不含凭据的 HTTP(S) 资源地址');
  }
  return url;
}

export function resolveSceneAssets(config: unknown, id: string, configUrl: URL): SceneAssets {
  const data = record(config);
  const scenes = record(data?.scenes);
  const entry = scenes && Object.hasOwn(scenes, id) ? record(scenes[id]) : undefined;
  if (!entry) throw new Error(`未配置场景：${id}`);
  const base = httpUrl(data?.baseUrl, configUrl);
  if (base.search || base.hash) throw new Error('资源地址前缀不能带查询或片段');
  if (!base.pathname.endsWith('/')) base.pathname += '/';
  return {
    scene: httpUrl(entry.sceneUrl, base),
    video: entry.videoUrl === undefined ? undefined : httpUrl(entry.videoUrl, base),
  };
}

export async function loadSceneAssets(id: string): Promise<SceneAssets> {
  const base = new URL(import.meta.env.BASE_URL, document.baseURI);
  const configUrl = new URL('assets.config.json', base);
  const response = await fetch(configUrl, { cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return resolveSceneAssets(await response.json(), id, configUrl);
}
