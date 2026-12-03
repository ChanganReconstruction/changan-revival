import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../scripts/prepare-scene.mjs', import.meta.url));
const prefix = '<!doctype html><script type="application/octet-stream">' + '模型'.repeat(20_001)
  + '</script><script>\n';
const app = `const T = globalThis.THREE;
function openGate() { $('gate').hidden=true;startWalking(); }
function frame() {
  viewer?.update();viewer?.render();
}
requestAnimationFrame(frame);loadScene();
</script>`;

function prepare(input: string, output: string) {
  return spawnSync(process.execPath, [script, '--input', input, '--output', output], {
    encoding: 'utf8',
  });
}

test('场景处理只改发布副本的应用脚本，完整保留内嵌模型字节', () => {
  const root = mkdtempSync(join(tmpdir(), 'prepare-scene-'));
  try {
    const input = join(root, '原始场景.html');
    const output = join(root, 'release', '场景.html');
    const original = Buffer.from(prefix + app);
    writeFileSync(input, original);
    const result = prepare(input, output);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(readFileSync(input), original);
    const published = readFileSync(output);
    const originalPrefix = Buffer.from(prefix);
    assert.deepEqual(published.subarray(0, originalPrefix.length), originalPrefix);
  const tail = published.subarray(originalPrefix.length).toString();
  assert.match(tail, /sendToCity\('ready'\)/);
  assert.match(tail, /changan:jianfusi-activate/);
  assert.match(tail, /<\/script><template id="changan-courtyard-demo"><\/template>/);
    assert.deepEqual(readdirSync(join(root, 'release')), ['场景.html']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('拒绝未知模板、非 HTML 和覆盖已有文件', () => {
  const root = mkdtempSync(join(tmpdir(), 'prepare-scene-'));
  try {
    const input = join(root, 'input.html');
    const output = join(root, 'published.html');
    writeFileSync(input, '<html>其他模板</html>');
    const unsupported = prepare(input, output);
    assert.equal(unsupported.status, 1);
    assert.match(unsupported.stderr, /不支持/);
    assert.deepEqual(readdirSync(root), ['input.html']);
    writeFileSync(input, prefix + app);
    writeFileSync(output, '已发布');
    assert.match(prepare(input, output).stderr, /输出已存在/);
    assert.equal(readFileSync(output, 'utf8'), '已发布');
    assert.match(prepare(input, input).stderr, /同一个文件/);
    assert.equal(readFileSync(input, 'utf8'), prefix + app);
    assert.match(prepare(input, join(root, 'video.mp4')).stderr, /必须是 HTML/);
    assert.deepEqual(readdirSync(root).sort(), ['input.html', 'published.html']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('递归处理 HTML，保留目录结构，跳过视频和已有输出，单个失败不影响后续文件', () => {
  const root = mkdtempSync(join(tmpdir(), 'prepare-scenes-'));
  try {
    const input = join(root, 'sources');
    const output = join(root, 'published');
    mkdirSync(join(input, 'nested'), { recursive: true });
    mkdirSync(output);
    writeFileSync(join(input, 'a-invalid.html'), '<html>其他模板</html>');
    writeFileSync(join(input, 'b-existing.html'), prefix + app);
    writeFileSync(join(input, 'nested', 'c-scene.HTML'), prefix + app);
    writeFileSync(join(input, 'nested', 'video.mp4'), '不处理');
    writeFileSync(join(output, 'b-existing.html'), '已有发布版');

    const result = prepare(input, output);
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /a-invalid\.html：不支持/);
    assert.match(result.stdout, /扫描 3 个 HTML：生成 1，跳过 1，失败 1/);
    assert.equal(readFileSync(join(output, 'b-existing.html'), 'utf8'), '已有发布版');
    assert.deepEqual(readdirSync(output).sort(), ['b-existing.html', 'nested']);
    assert.deepEqual(readdirSync(join(output, 'nested')), ['c-scene.HTML']);
    assert.match(readFileSync(join(output, 'nested', 'c-scene.HTML'), 'utf8'), /sendToCity\('ready'\)/);
    assert.match(prepare(input, join(input, 'published')).stderr, /发布目录不能/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
