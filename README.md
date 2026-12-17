# Project Desk (노션 연동 위젯)

## 1. 배포
이 폴더에는 `wrangler.jsonc` 가 들어 있어서 **Workers 방식**(npx wrangler deploy / Workers Builds)과 **Pages 방식** 모두 지원합니다.

**Workers 방식 (wrangler 로그에 workers.dev 경고가 보이는 경우)**
- 압축을 푼 폴더에서 `npx wrangler deploy` (또는 이 폴더 내용을 GitHub 저장소 루트에 올리고 Workers Builds 배포 명령을 `npx wrangler deploy` 로)
- `wrangler.jsonc` 가 `_worker.js` 를 실행 코드로, 나머지 파일을 정적 파일로 배포합니다. (`.assetsignore` 가 _worker.js 등을 공개 파일에서 제외)
- 로그의 workers_dev / preview_urls 경고는 무해한 안내이며 이 설정 파일에서 이미 명시해 두었습니다.

**Pages 방식**
- Workers & Pages → Create → Pages → Upload assets 에 zip 업로드 (index.html, _worker.js 가 최상위)

배포가 끝나면 `https://내도메인/api/notion/ping` 을 열어보세요.
- `{"ok":true}` → 정상, 위젯에서 바로 연결
- 404 또는 위젯 화면 → 아래 2번

## 2. "연결 실패 404"가 나올 때
위젯 첫 화면 위쪽에 "프록시 정상 / 프록시 없음" 상태가 표시됩니다.
**방법 A (권장, 가장 확실)**: 별도 Worker 1개 만들기
1. Cloudflare → Workers & Pages → Create → **Create Worker** → 이름 입력 → Deploy
2. Edit code → `extras/notion-proxy-worker.js` 내용 전체를 붙여넣고 Deploy
3. 나온 주소(예: https://notion-proxy.내계정.workers.dev)를 위젯 첫 화면의 **"프록시 주소 직접 지정"** 칸에 입력 → "프록시 확인"
**방법 B**: Pages 프로젝트를 새로 만들어 zip을 다시 업로드 (프로젝트 유형이 Pages인지 확인), 또는 `npx wrangler pages deploy .`

## 3. 노션 준비
1. https://www.notion.so/profile/integrations → 내부 통합 생성 → 토큰 복사
2. DB를 만들 노션 페이지 ⋯ → 연결 → 만든 통합 추가
3. 위젯 첫 화면: 토큰 입력 → 연결 확인 → 페이지 선택 → DB 이름 → 만들기
   (같은 이름의 DB가 있으면 불러오고, 예전 DB에는 새 열을 자동 추가)

## 4. 노션 임베드
배포 URL을 `/embed` 로 붙이고 높이를 600px 이상으로 늘리세요.

## DB 열
Name, Type(project/todo/log/memo), Project, Todo, Done, Date, Tags, Progress, Minutes, Color, Note,
Slot, Est, Rest, Html
