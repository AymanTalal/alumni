#!/bin/sh
# How the production container starts (Dockerfile CMD; Week 12, going live). In order:
#   1. the migrations (scripts/migrate.mjs up). If one fails, the container STOPS with the reason, and
#      the app never starts on a half-migrated database (on Render the old version keeps running).
#   2. the admin from ADMIN_EMAIL and ADMIN_PASSWORD (scripts/seed-admin.mjs: creates or promotes,
#      safe to run on every start, never prints the password) — only when BOTH are set; otherwise
#      skipped without a word. If it fails (e.g. a weak password) the reason is printed and the app
#      still starts: the site works, only the admin login has to be fixed.
#   3. the app: Next.js's standalone server on 0.0.0.0 and PORT (default 3000; Render sets its own).
# `exec` hands the process over to node, so a stop signal reaches the server directly.

set -u

node scripts/migrate.mjs up || {
  echo "✖ The migrations failed (reason above), so the app was not started." >&2
  exit 1
}

if [ -n "${ADMIN_EMAIL:-}" ] && [ -n "${ADMIN_PASSWORD:-}" ]; then
  node scripts/seed-admin.mjs || echo "⚠ The admin could not be created or updated (reason above). The app starts anyway." >&2
fi

export HOSTNAME=0.0.0.0
export PORT="${PORT:-3000}"
echo "Starting the app on ${HOSTNAME}:${PORT}"
exec node server.js
