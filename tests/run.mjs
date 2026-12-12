// 사용법: node tests/run.mjs [테스트이름]
// 헤드리스 크롬으로 index.html 을 띄우고 tests/*.test.js 를 끼워 실행한다.
// 각 테스트는 window.__RES = {pass, fail:[], err} 를 채우고 <pre id="RES"> 로 남긴다.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);

const CHROME = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find(p => p && fs.existsSync(p));

if (!CHROME) {
  console.error('크롬을 찾지 못했습니다. CHROME 환경변수로 경로를 지정하세요.');
  process.exit(2);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pkm-test-'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const fileUrl = f => 'file:///' + f.replace(/\\/g, '/').replace(/^\//, '');

function dumpDom(file, profile) {
  return new Promise((res) => {
    let out = '';
    const c = spawn(CHROME, [
      '--headless=new', '--disable-gpu', '--no-sandbox',
      '--user-data-dir=' + profile,
      '--virtual-time-budget=2400000',
      '--allow-file-access-from-files',
      '--dump-dom', fileUrl(file),
    ], { stdio: ['ignore', 'pipe', 'pipe'] });
    c.stdout.on('data', d => out += d);
    let err = '';
    c.stderr.on('data', d => err += d);
    c.on('close', () => res({ out, err }));
  });
}

async function runOne(name) {
  const js = fs.readFileSync(path.join(here, name), 'utf8');
  const file = path.join(tmp, name + '.html');
  // 테스트 스크립트를 본문 끝에 끼운다. 상대 경로가 깨지지 않게 <base> 를 넣는다.
  const page = html
    .replace('<head>', `<head>\n<base href="${fileUrl(root)}/">`)
    .replace('</body>', `<script>\n${js}\n</script></body>`);
  fs.writeFileSync(file, page);

  const { out, err } = await dumpDom(file, path.join(tmp, 'p_' + name));
  const m = [...out.matchAll(/<pre id="RES">RESULT ([\s\S]*?)<\/pre>/g)].pop();
  if (!m) {
    const hint = (err.match(/Uncaught[^\n]*/g) || []).slice(0, 3).join(' | ');
    return { name, ok: false, info: '결과 없음' + (hint ? ' · ' + hint : '') };
  }
  let r;
  try { r = JSON.parse(unesc(m[1])); }
  catch (e) { return { name, ok: false, info: '결과 파싱 실패: ' + e.message }; }

  const bad = [...(r.fail || []), ...(r.err ? [r.err] : [])];
  const note = (r.log || []).length ? '\n   ' + r.log.join('\n   ') : '';
  return { name, ok: !bad.length, info: (bad.length ? bad.join('\n   ') : `통과 ${r.pass}`) + note };
}

const only = process.argv[2];
let jobs = fs.readdirSync(here).filter(f => f.endsWith('.test.js'));
if (only) jobs = jobs.filter(f => f.includes(only));
if (!jobs.length) { console.error('테스트 파일이 없습니다.'); process.exit(2); }

const results = [];
for (const j of jobs) results.push(await runOne(j));   // 순차 실행 (프로필 충돌 방지)

let fail = 0;
for (const r of results) {
  console.log(`${r.ok ? '✔' : '✘'} ${r.name}: ${r.info}`);
  if (!r.ok) fail++;
}
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
console.log(`\n${results.length - fail}/${results.length} 통과`);
process.exit(fail ? 1 : 0);
