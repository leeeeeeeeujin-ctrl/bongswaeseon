// node export_save.js [out.json]  — server.js를 끈 상태에서, profile에 남은 세이브를 파일로 꺼낸다(게임 코드는 돌리지 않음).
// 판을 건너뛰게 할 때: 꺼낸 JSON에서 "stages"의 그 판을 {"stars": 1, "clears": 1}로 고치고, profile 폴더를 지운 뒤 SAVE=out.json node server.js 로 다시 띄운다.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const DIR = process.env.DIR || __dirname, GAME = process.env.GAME || 'http://127.0.0.1:8772/index.html';
const out = process.argv[2] || path.join(DIR, 'save_export.json');
(async () => {
  const ctx = await chromium.launchPersistentContext(path.join(DIR, 'profile'), { serviceWorkers: 'block' });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto(new URL('/__no_such_page__', GAME).href).catch(() => {});   // 같은 출처의 빈 페이지(404여도 됨): 게임은 안 뜨고 저장소만 읽힌다
  const s = await page.evaluate(() => localStorage.getItem('bsl_save_dev'));
  await ctx.close();
  if (!s) { console.log('세이브 없음 (GAME 주소가 플레이할 때와 같은지 확인)'); process.exit(1); }
  fs.writeFileSync(out, JSON.stringify(JSON.parse(s), null, 1)); console.log('saved ' + out);
})();
