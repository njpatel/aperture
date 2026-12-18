#!/usr/bin/env bash
set -euo pipefail
cd "${1:?path to prepared T3 checkout}"
export PATH="$PWD/node_modules/.bin:$PATH"
unset VITE_HTTP_URL VITE_WS_URL
effect-tsgo tsc --noEmit -p apps/web/tsconfig.json
cd apps/web
vp test run src/components/ChatView.browser.test.tsx src/components/Sidebar*.test.* \
  src/components/spaces/spaceStatus.test.ts src/components/settings/settingsSearch.test.ts \
  src/components/threadActionMenu.logic.test.ts src/hooks/useThreadActionMenu.test.ts \
  src/hooks/useThreadActions.*.test.ts
T3CODE_WEB_SOURCEMAP=0 vp build
node scripts/verify-built-boot.ts
