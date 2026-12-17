# Project Desk (노션 연동 위젯)

## Cloudflare Pages 배포 (설정 없이 바로)
1. Cloudflare 대시보드 → Workers & Pages → Create → Pages → **Upload assets**
2. 이 zip 파일을 그대로 올리면 끝 (index.html, _worker.js가 zip 최상위에 있어야 함)
   - 또는 압축을 푼 폴더에서 `npx wrangler pages deploy .`
3. `_worker.js`가 `/api/notion/*` 를 노션 API로 대신 전달합니다 (CORS 회피). 추가 설정 없음.

## 노션 준비
1. https://www.notion.so/profile/integrations → 내부 통합 생성 → 토큰 복사
2. DB를 만들 페이지 ⋯ → 연결 → 만든 통합 추가
3. 위젯 첫 화면: 토큰 입력 → 연결 확인 → 페이지 선택 → DB 이름 → 만들기
   (같은 이름의 DB가 있으면 불러오고, 예전 DB에는 새 열(Slot/Est/Rest/Note)을 자동 추가)

## 노션 임베드
배포 URL을 `/embed` 로 붙이고 높이를 600px 이상으로 늘리세요.

## DB 열
Name, Type(project/todo/log/memo), Project, Todo, Done, Date, Tags, Progress, Minutes, Color, Note,
Slot(타임테이블 시간대), Est(예상 분), Rest(휴식 분), Html(메모 서식)

## 사진으로 저장
html2canvas.min.js 가 zip에 포함되어 있어 별도 설정 없이 동작합니다 (없으면 cdnjs에서 자동 로드).
