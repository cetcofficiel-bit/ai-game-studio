#!/bin/bash
# Installe les dépendances au démarrage d'une session Claude Code Web.
# Sans effet sur un ordinateur personnel, ni dans un dépôt sans package-lock.json (l'atelier).
set -euo pipefail
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cd "${CLAUDE_PROJECT_DIR:-.}"
[ -f package-lock.json ] || exit 0

hashes=node_modules/.session-start.sha256
if ! sha256sum --check --status "$hashes" 2>/dev/null; then
  rm -f "$hashes"
  npm install --no-audit --no-fund --loglevel=error
  sha256sum .claude/hooks/session-start.sh package.json package-lock.json > "$hashes" || rm -f "$hashes"
  echo "Dépendances installées."
fi
