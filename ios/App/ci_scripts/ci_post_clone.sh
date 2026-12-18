#!/bin/sh
set -eu

stage="repository setup"
trap 'status=$?; if [ "$status" -ne 0 ]; then printf "\nViktio preparation failed at: %s (exit %s). Read this script log before any later Swift package errors.\n" "$stage" "$status" >&2; fi' 0

if [ -z "${CI_PRIMARY_REPOSITORY_PATH:-}" ]; then
  echo "CI_PRIMARY_REPOSITORY_PATH is missing; run this hook through Xcode Cloud or set the repository path." >&2
  exit 1
fi
cd "$CI_PRIMARY_REPOSITORY_PATH"

echo "=== Viktio Xcode Cloud: preparing web + Capacitor ==="

stage="Node.js installation"
NODE_OK=0
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
  if [ "$NODE_MAJOR" -ge 22 ]; then
    NODE_OK=1
  fi
fi
if [ "$NODE_OK" -ne 1 ]; then
  export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1 HOMEBREW_NO_ENV_HINTS=1
  attempt=1
  until brew install node@22; do
    if [ "$attempt" -ge 3 ]; then
      echo "Installing Node 22 failed after $attempt attempts." >&2
      exit 1
    fi
    attempt=$((attempt + 1))
    echo "Node 22 install was interrupted. Trying again ($attempt of 3)..."
    sleep 10
  done
  export PATH="$(brew --prefix node@22)/bin:$PATH"
fi
echo "Node: $(node --version)"
echo "npm: $(npm --version)"

stage="npm dependency installation"
# The web build needs Vite and TypeScript even if the workflow sets NODE_ENV=production.
npm ci --include=dev --no-audit --no-fund

stage="native package verification"
node --input-type=module <<'JS'
import fs from 'node:fs';
const config = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const native = Object.keys(config.dependencies).filter((name) => fs.existsSync(`node_modules/${name}/ios`) || fs.existsSync(`node_modules/${name}/Package.swift`));
for (const name of native) {
  if (!fs.existsSync(`node_modules/${name}/Package.swift`)) throw new Error(`Missing Package.swift for native plugin ${name}.`);
}
console.log(`Native plugins ready: ${native.length}`);
JS

# .env is not in git, so a clean checkout has no backend settings. Without them Vite
# inlines empty strings and the app cannot sign in, while the upload still succeeds.
# Set VITE_SUPABASE_ANON_KEY under the workflow's Environment Variables in App Store Connect.
stage="production environment validation"
VITE_SUPABASE_URL="${VITE_SUPABASE_URL:-https://supabase.viktio.vibogruppen.se}"
export VITE_SUPABASE_URL
case "$VITE_SUPABASE_URL" in
  https://*) ;;
  *) echo "VITE_SUPABASE_URL must use HTTPS." >&2; exit 1 ;;
esac
if [ -z "${VITE_SUPABASE_ANON_KEY:-}" ]; then
  echo "VITE_SUPABASE_ANON_KEY is missing. Add it as an environment variable in the Xcode Cloud workflow." >&2
  exit 1
fi
# The anon key is a public JWT; a service role key must never ship in the app.
node --input-type=module <<'JS'
const part = (process.env.VITE_SUPABASE_ANON_KEY.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
let role = '';
try { role = JSON.parse(Buffer.from(part, 'base64').toString('utf8')).role ?? ''; } catch {}
if (role !== 'anon') throw new Error(`VITE_SUPABASE_ANON_KEY must be the public anon key (role was "${role || 'unknown'}").`);
console.log('Backend settings: HTTPS URL and public anon key.');
JS

stage="web build"
npx vite build

stage="Capacitor iOS sync"
npx cap sync ios

echo "=== Viktio Xcode Cloud preparation complete ==="
