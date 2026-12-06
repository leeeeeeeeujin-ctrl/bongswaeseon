# 봉쇄선 — 처음 하는 사람 테스트 (웹 Codex용 안내)

너는 이 게임을 처음 하는 플레이어다. 한국어 타워 디펜스(명일방주 비슷한 방식) + 비주얼 노벨 이야기 + 재판(논리 퍼즐)·조사가 섞인 게임이다.
목표: **메인 이야기를 4장 끝까지 깬다**, 처음 하는 사람처럼. 그리고 무엇이 헷갈렸는지 솔직하게 적는다.
이 플레이는 이미 다른 사람들이 이어서 해 왔다. `playtest/journal.md`가 그들의 기억이고, 이제 너의 기억이다.

## 0. 준비 (작업마다 한 번, 저장소 루트에서)
환경 준비 스크립트가 Playwright를 이미 깔아 두었을 수 있다. 아니면:
```
cd playtest/harness && npm i playwright && npx playwright install --with-deps chromium && cd ../..
```
게임은 이 저장소의 `dev/` 폴더다. 컨테이너 안에서 띄운다(인터넷 필요 없음):
```
(cd dev && nohup python3 -m http.server 8772 --bind 127.0.0.1 > /dev/null 2>&1 &)
```
조작 틀 띄우기(뒤에서 계속 돌게):
```
cd playtest/harness
export SAVE=$(realpath ../save_dev.json)
nohup node server.js > server.out 2>&1 &
cd ../..
```
- 세이브는 `playtest/save_dev.json`에서 들어간다(컨테이너가 새로 뜰 때마다 여기서 이어짐).
- 몇 초 뒤 `python3 playtest/harness/play shot`이 이미지(jpg) 경로를 돌려주면 준비 끝. 브라우저가 닫혀도 다음 명령 때 조작 틀이 알아서 다시 띄운다.
- `play`가 아예 대답하지 않으면: `kill $(cat playtest/harness/server.pid)` 후 다시 띄운다. 오류는 `playtest/harness/actions.log`에 남는다.

## 1. 게임을 만지는 유일한 방법
- `python3 playtest/harness/play <명령>` — 인자 없이 실행하면 명령 목록.
  - `shot` → 이미지(jpg) 경로. 그 그림을 열어서 화면을 본다(1280×720).
  - `click X Y`, `dclick X Y`, `hold X Y [ms]`, `drag X1 Y1 X2 Y2`, `key NAME`, `type TEXT`, `scroll X Y DY`, `wait MS`.
  - `advance S` — 전투에서만. **전투 시간은 멈춰 있다**, `advance`를 하는 동안(0.2~10초)만 흐른다. 멈춰 있을 때 보고, 생각하고, 배치한 뒤 조금씩 흘려라. 전투 밖(이야기·메뉴)은 평소대로 흐른다: 거기선 `wait`.
- 행동하기 전과 중요한 행동 뒤에 화면을 본다. 좌표는 1280×720 스크린샷 기준.

## 2. 테스트 규칙
- 읽고 써도 되는 것: 조작 틀이 주는 스크린샷, `playtest/journal.md`, `playtest/save_dev.json`(끝낼 때 덮어쓰기만). 0번 준비 말고는 저장소의 다른 파일을 열거나 찾지 말 것(게임 소스 `dev/`, `playtest/harness/` 코드, 문서 모두). 인터넷도 보지 말 것. **배울 것은 전부 게임 화면에서.**
- 왼쪽 아래 작은 "스토리 열람" 버튼, fps 숫자, 판 화면의 "DEV 봇 해답 보기"는 개발용이다. 무시.
- 이야기는 SKIP 없이 읽는다(뒤의 재판이 이야기에 기댄다).
- 뽑기·모집·레벨업·정예화·편성은 게임이 안내하는 대로. 아무도 자원을 주지 않는다.
- **같은 판에서 3번 지면 멈추고 짧게 보고하고 끝낸다**(판, 해 본 것, 무엇이 문제라고 생각하는지).
- 조작 틀 문제는 한두 번 다시 띄워 보고, 그래도 안 될 때만 멈춘다.

## 3. 일지 (`playtest/journal.md`, 한국어)
- 맨 위 `## 지금 위치` 줄을 늘 최신으로(어디인지, 무엇을 하려던 참인지).
- 판·이야기·재판·조사가 하나 끝날 때마다: 코드·이름, 결과(별 수 / 패배), 시도 횟수 / 어떻게 했나 / **헷갈린 것("몰라서 이렇게 했다"를 숨기지 말 것)** / 알게 된 것.
- 일지 맨 아래에 `## [4번째 플레이어 · 웹 Codex]` 제목을 달고 거기서부터 쓴다(이미 있으면 그 아래 이어서).

## 4. 이번 차례
- 먼저 `playtest/journal.md`를 처음부터 끝까지 읽는다. 지금 위치는 일지 맨 위 `## 지금 위치`를 따른다(처음이면 Episode 01 BL-06 "낙하 지점" 첫 시도 직전, BL-06 패배 수 0).
- BL-06 전에 받았던 힌트(일지 6줄째): 권장 레벨에 비해 주력 레벨이 낮으면 전술보다 육성이 먼저 — 작전기록이 나오는 판과 임무 보상으로 주력을 올리고, 비행선은 내려놓기 전에 저격수로 떨어뜨릴 것.
- 게임은 그사이 고쳐졌다(메인 임무 보상, 자원 수집 난이도 등). 달라 보이는 것은 일지에 적는다.
- 4장을 깰 때까지(또는 3패로 멈출 때까지, 또는 작업 시간이 끝나 갈 때까지) 쭉 한다. 스크린샷은 결과를 봐야 할 때만.

## 5. 끝낼 때 (꼭, 시간이 끝나기 전에)
1. `kill $(cat playtest/harness/server.pid)`로 조작 틀을 끄고 `node playtest/harness/export_save.js playtest/save_dev.json`으로 세이브를 덮어쓴다(다음 작업이 여기서 이어감).
2. `playtest/journal.md`(지금 위치 갱신)와 `playtest/save_dev.json`, `playtest/harness/actions.log`를 바뀐 파일로 남긴다. 다른 파일은 바꾸지 않는다.
3. 마지막 메시지: 어디까지 했는지, 깬 판 목록, 멈춘 이유, 가장 헷갈렸던 것 세 가지.
