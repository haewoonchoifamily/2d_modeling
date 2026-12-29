# 말로 CAD

말이나 손스케치로 설명하면 Claude가 치수까지 넣은 2D 도면을 그려 주는 웹앱입니다. Cloudflare Workers(정적 파일 + API)로 동작하고, 도면 생성은 Worker가 Claude API를 불러서 합니다.

- **그리기**: "가로 120, 세로 80 철판에 지름 10 구멍 4개, 정면도와 측면도"처럼 적으면 외형선·숨은선·중심선·치수·해칭을 구분한 도면을 그립니다. 3각법 투상, 건축 평면도(벽·문·창)도 그립니다.
- **이어서 수정**: 그린 뒤에는 "이 도면 수정" 모드로 바뀌어 "구멍을 6개로" 같은 말로 고칠 수 있습니다. 작업 기록에서 이전 버전으로 돌아갈 수 있습니다.
- **스케치 첨부**: 손으로 그린 사진을 같이 보내면 형상과 배치를 참고합니다.
- **내보내기**: SVG, PNG, DXF(R12), JSON.

## 폴더 구조

```
malro-cad/
  wrangler.jsonc     Workers 설정 (정적 파일 ASSETS)
  package.json       @anthropic-ai/sdk, wrangler
  public/index.html  화면 (도면 렌더링, 확대/이동, 내보내기)
  src/index.js       Workers 진입점 (POST /api/draw 는 Claude 호출, 나머지는 정적 파일)
  src/rules.js       도면 JSON 형식과 제도 규칙을 설명하는 지시문
```

## Cloudflare Workers로 배포 (Git 연결)

1. Cloudflare 대시보드 → Workers & Pages → 만들기 → **Import a repository** → `haewoonchoi/session-rsvp`
2. 프로젝트 이름 `malro-cad`, 브랜치 `main`, 루트 디렉터리 `malro-cad`
3. 빌드 명령은 비우고, 배포 명령은 기본값(`npx wrangler deploy`) 그대로
4. 배포가 끝나면 Worker → 설정 → **변수 및 비밀**에서 **비밀**로 추가
   - `ANTHROPIC_API_KEY`: Claude API 키 (필수, https://console.anthropic.com 에서 발급)
   - `APP_PIN`: 접근 PIN (권장). 설정하면 PIN을 아는 사람만 도면을 그릴 수 있습니다. 비워 두면 주소를 아는 누구나 API 키 비용으로 그릴 수 있습니다.
5. 주소: `https://malro-cad.<계정 서브도메인>.workers.dev`

이후 `main`에 푸시하면 자동으로 다시 배포됩니다.

## 비용

도면 한 장마다 Claude Opus 5.5(`claude-opus-5-5`)를 한 번 부릅니다. 모델은 `src/index.js`의 `MODEL`에서 바꿀 수 있습니다.

## 로컬 실행

```
cd malro-cad
npm install
echo 'ANTHROPIC_API_KEY=sk-ant-...' > .dev.vars
npx wrangler dev
```

## 라이선스

말로 CAD는 GPL-3.0(또는 이후 버전)으로 배포됩니다. Developed by Hae Woon Choi, 2026.
DWG 읽기에 LibreDWG 기반 [libredwg-web](https://github.com/mlightcad/libredwg-web) 0.8.2(GPL-3.0)를 `public/lib/`에 포함합니다.
라이선스 전문은 `LICENSE`, 변경 기록은 `CHANGELOG.md`를 보세요.
