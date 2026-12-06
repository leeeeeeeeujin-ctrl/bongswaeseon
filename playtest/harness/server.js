// 플레이 조작 틀(이식용). 실제 브라우저 하나를 띄워 게임을 열고, 127.0.0.1:PORT 의 http 요청으로만 조작한다.
// 전투 시간은 멈춰 둔다(window.__tdScale = 0). /advance 동안만 흐른다. 전투 밖(이야기·메뉴)은 평소대로 흐른다.
//   준비: npm i playwright && npx playwright install chromium
//   실행: node server.js            (기본 게임 주소 = 배포된 dev 빌드)
//   환경변수: GAME=게임 주소, PORT=8790, DIR=이 폴더, SAVE=세이브 JSON(처음 한 번, 그 주소에 세이브가 없을 때만 넣음)
// 원본(original_harness/server.js)에 있던 관리자 eval 엔드포인트는 뺐다: 테스트하는 쪽이 게임 상태를 직접 건드리면 안 되므로.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const DIR = process.env.DIR || __dirname, PROFILE = path.join(DIR, 'profile'), SHOTS = path.join(DIR, 'shots'), PORT = +(process.env.PORT || 8790);
const GAME = process.env.GAME || 'http://127.0.0.1:8772/index.html';   // the repo's own dev/ build, served by BRIEF step 0
const SAVE = process.env.SAVE ? fs.readFileSync(process.env.SAVE, 'utf8') : null;
fs.mkdirSync(SHOTS, { recursive: true });
let ctx, page, busy = Promise.resolve(); const log = (s) => fs.appendFileSync(path.join(DIR, 'actions.log'), new Date().toISOString().slice(11, 19) + ' ' + s + '\n');
let n = fs.readdirSync(SHOTS).length;
async function boot() {
  try { if (ctx) await ctx.close(); } catch (e) {}
  const opts = { serviceWorkers: 'block', viewport: { width: 1280, height: 720 },   // 서비스워커 막음: 늘 지금 배포된 빌드
    args: process.env.GPU ? ['--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
  // (12/7) the full Chromium in new headless mode, not the stripped headless shell Playwright picks by default: a cloud box took 5-30 s per screenshot with the shell
  try { ctx = await chromium.launchPersistentContext(PROFILE, Object.assign({ channel: process.env.PWCHANNEL || 'chromium' }, opts)); }
  catch (e) { log('channel chromium unavailable (' + String(e.message).slice(0, 80) + '), default browser'); ctx = await chromium.launchPersistentContext(PROFILE, opts); }   // cloud: CPU renderer (GPU=1 on a PC with a graphics card)
  page = ctx.pages()[0] || await ctx.newPage();
  await page.addInitScript(({ save, lowgfx }) => {
    window.__tdScale = 0;          // 전투 시간 정지
    if (lowgfx) { try { localStorage.setItem('bsl_qmode', '0'); localStorage.setItem('bsl_fps', '30'); } catch (e) {} }   // 클라우드: 가장 낮은 화질·30fps (CPU만으로 그리므로)
    // (12/7) 그리기는 명령을 처리하는 동안에만: 생각하는 동안(대부분의 시간) 화면을 다시 그리지 않아 PC가 거의 놀게 된다.
    // 게임의 프레임은 한 번에 최대 0.05초만 진행하므로(멈췄다 다시 그려도 시간이 튀지 않음) 안전하다
    (() => { const raf = window.requestAnimationFrame.bind(window); let q = []; window.__rafOn = true;
      window.requestAnimationFrame = (cb) => { if (window.__rafOn) return raf(cb); q.push(cb); return -q.length; };
      window.__rafSet = (on) => { window.__rafOn = on; if (on) { const c = q; q = []; c.forEach((f) => raf(f)); } }; })();
    window.__bslStrict = true;     // 새 유저와 같은 해금 순서(dev 빌드는 원래 전부 열려 있음)
    try { if (save && !localStorage.getItem('bsl_save_dev')) localStorage.setItem('bsl_save_dev', save); } catch (e) {}
  }, { save: SAVE, lowgfx: process.env.LOWGFX !== '0' });
  page.on('pageerror', (e) => log('PAGEERROR ' + e.message));
  await page.goto(GAME + '?t=' + Date.now()); await page.waitForTimeout(4000); await draw(false); log('booted ' + GAME);   // 매번 새 index(캐시된 옛 빌드 방지)
}
// 브라우저가 어떤 이유로든 닫혀 있으면(오래 놀았을 때 등) 다음 명령에서 같은 profile로 다시 띄운다: 세이브는 profile에 남아 있으니 그대로 이어진다
async function alive() { let ok = false; try { ok = !!page && !page.isClosed() && (await page.evaluate(() => 1)) === 1; } catch (e) { ok = false; } if (!ok) { log('browser was closed: rebooting'); await boot(); } }
const draw = (on) => page.evaluate((v) => { if (window.__rafSet) window.__rafSet(v); }, on).catch(() => {});
const gameT = () => page.evaluate(() => { const g = window.__tdGame && window.__tdGame(); return g && !g.over ? g.t : null; });
const H = {
  async shot() { const f = path.join(SHOTS, String(++n).padStart(5, '0') + '.jpg'); await page.screenshot({ path: f, type: 'jpeg', quality: 80, animations: 'disabled', caret: 'initial', timeout: 25000 }); return { file: f }; },
  async click(q) { await page.mouse.click(+q.x, +q.y); await page.waitForTimeout(+(q.ms || 350)); return { ok: 1 }; },
  async dclick(q) { await page.mouse.dblclick(+q.x, +q.y); await page.waitForTimeout(350); return { ok: 1 }; },
  async drag(q) { await page.mouse.move(+q.x1, +q.y1); await page.mouse.down(); const N = 14; for (let i = 1; i <= N; i++) { await page.mouse.move(+q.x1 + (q.x2 - q.x1) * i / N, +q.y1 + (q.y2 - q.y1) * i / N); await page.waitForTimeout(25); }
    await page.waitForTimeout(150); await page.mouse.up(); await page.waitForTimeout(350); return { ok: 1 }; },
  async hold(q) { await page.mouse.move(+q.x, +q.y); await page.mouse.down(); await page.waitForTimeout(+(q.ms || 800)); await page.mouse.up(); await page.waitForTimeout(300); return { ok: 1 }; },
  async key(q) { await page.keyboard.press(q.k); await page.waitForTimeout(300); return { ok: 1 }; },
  async type(q) { await page.keyboard.type(q.t, { delay: 30 }); await page.waitForTimeout(200); return { ok: 1 }; },
  async scroll(q) { await page.mouse.move(+q.x, +q.y); await page.mouse.wheel(+(q.dx || 0), +(q.dy || 0)); await page.waitForTimeout(400); return { ok: 1 }; },
  async wait(q) { await page.waitForTimeout(Math.min(+q.ms || 1000, 15000)); return { ok: 1 }; },
  async advance(q) { const s = Math.min(Math.max(+q.s || 1, 0.2), 10), t0 = await gameT(); if (t0 == null) return { note: 'no battle running (outside battle the game runs by itself; use wait)' };
    await page.evaluate(() => { window.__tdScale = null; }); const until = Date.now() + (s * 5 + 4) * 1000; let t = t0;
    while (Date.now() < until) { await page.waitForTimeout(40); t = await gameT(); if (t == null || t >= t0 + s) break; }
    await page.evaluate(() => { window.__tdScale = 0; }); await page.waitForTimeout(150);
    if (t == null) return { note: 'the battle ended' }; const d = +(t - t0).toFixed(2); return d < s * 0.5 ? { advanced: d, note: 'time barely moved: the game may be waiting for you to do something' } : { advanced: d }; },
};
http.createServer(async (req, res) => { const u = new URL(req.url, 'http://x'), q = Object.fromEntries(u.searchParams), name = u.pathname.slice(1), fn = H[name];
  if (!fn) { res.end(JSON.stringify({ error: 'unknown command' })); return; }
  busy = busy.then(async () => { let out; const T0 = Date.now(), tm = []; try { await alive(); tm.push(Date.now() - T0); await draw(true); tm.push(Date.now() - T0); if (name === 'shot') await page.waitForTimeout(250); out = await fn(q); tm.push(Date.now() - T0); if (name !== 'shot') await page.waitForTimeout(200); await draw(false); tm.push(Date.now() - T0); } catch (e) { out = { error: String(e.message).slice(0, 200) }; } log(name + ' ' + JSON.stringify(q) + ' -> ' + JSON.stringify(out) + ' [ms alive/draw/done/end ' + tm.join('/') + ']'); res.end(JSON.stringify(out)); });   // (12/7) step times: a cloud box took 6-28 s for a shot
}).on('error', (e) => { log('LISTEN FAIL ' + e.message + ' (이미 다른 server.js가 이 포트를 쓰고 있음: 그 프로세스를 끄고 다시)'); process.exit(1); })
  .listen(PORT, '127.0.0.1', () => { fs.writeFileSync(path.join(DIR, 'server.pid'), String(process.pid)); boot().catch((e) => { log('BOOT FAIL ' + e.message); process.exit(1); }); });
