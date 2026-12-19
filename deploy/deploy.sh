#!/usr/bin/env bash
# Deploys the storefront on the shared AWS server. CI runs it; by hand: bash deploy/deploy.sh in /home/projects/maxxparcel-fe
# nginx serves ./dist. The new build goes to ./dist-next and only replaces ./dist once it built and looks right,
# so visitors never see a half-written site. The previous build stays in ./dist-prev for a quick rollback:
#   mv dist dist-bad && mv dist-prev dist
set -euo pipefail
cd "${APP_DIR:-$(dirname "$0")/..}"

echo "--- 1. Pulling latest code (main) ---"
PREV=$(git rev-parse HEAD)
git fetch -q origin main
# Never throw away commits that only exist on the server
if ! git merge-base --is-ancestor HEAD origin/main; then
  echo "Server has commits that are not on main, deploy stopped"
  exit 1
fi
git checkout -q -B main origin/main
echo "Deploying: $(git log -1 --oneline)"

rollback() {
  echo "$1, going back to $(git log -1 --oneline "$PREV")"
  git checkout -q -B main "$PREV"
  [ "${DEPS_CHANGED:-0}" = 1 ] && npm ci --no-audit --no-fund --loglevel=error
  rm -rf dist-next
  exit 1
}

echo "--- 2. Dependencies ---"
DEPS_CHANGED=0
if [ ! -d node_modules ] || ! git diff --quiet "$PREV" HEAD -- package-lock.json; then
  DEPS_CHANGED=1
  npm ci --no-audit --no-fund --loglevel=error || rollback "npm ci failed"
else
  echo "package-lock.json unchanged, keeping node_modules"
fi

echo "--- 3. Build into dist-next (production settings from .env.production.local) ---"
# 3.7 GB server shared with Bidalot: cap Node's memory so the build can't starve the APIs
export NODE_OPTIONS=--max-old-space-size=1536
rm -rf dist-next
npx tsc -b || rollback "Type check failed"
npx vite build --outDir dist-next --emptyOutDir --logLevel warn || rollback "Build failed"
[ -s dist-next/index.html ] && [ -s dist-next/sitemap.xml ] || rollback "Build is missing index.html or sitemap.xml"

echo "--- 4. Going live ---"
# Visitors who loaded the old page keep fetching its chunks, so the last release's own assets stay
# available for one more release (.dist-assets lists them; older carried-over files are dropped)
ls dist-next/assets > .dist-assets.next
if [ -d dist/assets ]; then
  if [ -f .dist-assets ]; then
    while read -r f; do
      if [ -f "dist/assets/$f" ] && [ ! -e "dist-next/assets/$f" ]; then cp "dist/assets/$f" dist-next/assets/; fi
    done < .dist-assets
  else
    cp -n dist/assets/* dist-next/assets/ 2>/dev/null || true
  fi
fi
mv .dist-assets.next .dist-assets
rm -rf dist-prev
[ -d dist ] && mv dist dist-prev
mv dist-next dist

echo "--- 5. Health check ---"
check() {
  local html js
  html=$(curl -fsS --max-time 10 --resolve maxxparcel.com:443:127.0.0.1 https://maxxparcel.com/) || return 1
  js=$(printf '%s' "$html" | grep -oE '/assets/index-[A-Za-z0-9_-]+\.js' | head -1)
  [ -n "$js" ] && curl -fsS -o /dev/null --max-time 10 --resolve maxxparcel.com:443:127.0.0.1 "https://maxxparcel.com$js"
}
if check; then
  echo "--- Deployed $(git log -1 --oneline), sitemap has $(grep -c '<loc>' dist/sitemap.xml) pages ---"
else
  echo "Health check failed, putting the previous build back"
  rm -rf dist && mv dist-prev dist
  git checkout -q -B main "$PREV"
  exit 1
fi
