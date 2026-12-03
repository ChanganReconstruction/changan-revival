import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { resolveSceneAssets } from '../../../src/apps/city/scene-assets.ts';

const configUrl = new URL('https://viewer.example/viewer/assets.config.json');

test('相对资源使用配置前缀，完整资源地址原样保留，视频可省略', () => {
  const config = {
    baseUrl: '/changan-assets',
    scenes: {
      a: { sceneUrl: 'old/jianfusi.html', videoUrl: 'https://cdn.example/intro.mp4' },
      b: { sceneUrl: 'another.html' },
    },
  };
  const assets = resolveSceneAssets(config, 'a', configUrl);
  assert.equal(assets.scene.href, 'https://viewer.example/changan-assets/old/jianfusi.html');
  assert.equal(assets.video?.href, 'https://cdn.example/intro.mp4');
  assert.equal(resolveSceneAssets({ ...config, baseUrl: './local/' }, 'b', configUrl).scene.href,
    'https://viewer.example/viewer/local/another.html');
  assert.equal(resolveSceneAssets(config, 'b', configUrl).video, undefined);
});

test('拒绝缺少的场景、非 HTTP(S) 地址和带凭据地址', () => {
  assert.throws(() => resolveSceneAssets({ scenes: {} }, 'a', configUrl), /未配置场景/);
  for (const sceneUrl of ['', 'file:///tmp/scene.html', 'https://user:pass@host/a']) {
    assert.throws(() => resolveSceneAssets({
      baseUrl: '/', scenes: { a: { sceneUrl } },
    }, 'a', configUrl));
  }
});

test('生成脚本从任意工作目录读取清单，命令环境优先于显式 env 文件', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'viewer-assets-'));
  try {
    const envFile = join(workspace, 'deploy.env');
    const out = join(workspace, 'assets.config.json');
    await writeFile(envFile, 'ASSET_BASE_URL="https://env.example/changan/"\n');
    const script = fileURLToPath(new URL('../../../scripts/prepare-assets-config.mjs', import.meta.url));
    const env = { ...process.env };
    delete env.ASSET_BASE_URL;
    for (const baseUrl of ['https://env.example/changan/', 'https://override.example/assets/']) {
      execFileSync(process.execPath, [script, '--env-file', 'deploy.env', '--out', 'assets.config.json'],
        { cwd: workspace, env });
      const config = JSON.parse(await readFile(out, 'utf8'));
      assert.equal(config.baseUrl, baseUrl);
      assert.equal(resolveSceneAssets(config, 'jianfusi-courtyard', configUrl).scene.href,
        `${baseUrl}jianfusi.html`);
      env.ASSET_BASE_URL = 'https://override.example/assets/';
    }
  } finally {
    await rm(workspace, { recursive: true });
  }
});
