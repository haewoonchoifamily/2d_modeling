#!/usr/bin/env bash
# 말로 CAD 로컬 실행 (macOS / Linux): 터미널에서 ./run-mac-linux.sh
set -e
cd "$(dirname "$0")"
export WRANGLER_SEND_METRICS=false

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js가 설치되어 있지 않아요. https://nodejs.org 에서 LTS 버전을 설치한 뒤 다시 실행하세요."
  exit 1
fi

if [ ! -d node_modules ]; then
  echo "처음 실행이라 패키지를 설치해요. 1분 정도 걸려요..."
  npm install --no-fund --no-audit
fi

if [ ! -f .dev.vars ]; then
  echo
  echo "(선택) 기본으로 쓸 Anthropic API 키를 입력하세요 (sk-ant- 로 시작)."
  echo "Enter만 누르면 건너뛰고, 브라우저 화면에서 각자 키로 로그인해요."
  read -r -s -p "API 키 (건너뛰려면 Enter): " KEY || true; echo
  if [ -n "${KEY:-}" ]; then printf 'ANTHROPIC_API_KEY=%s\n' "$KEY" > .dev.vars; else : > .dev.vars; fi
  chmod 600 .dev.vars
fi

echo
echo "말로 CAD를 http://localhost:8787 에서 실행해요. 끝내려면 Ctrl+C."
( sleep 8; (command -v open >/dev/null && open http://localhost:8787) || (command -v xdg-open >/dev/null && xdg-open http://localhost:8787) || true ) &
exec npx wrangler dev --local --port 8787
