#!/bin/bash
# Installs this folder as the mod the app loads. It builds and tests first, then
# backs up the installed copy, and only then replaces it.
set -euo pipefail

SOURCE="$(cd "$(dirname "$0")" && pwd)"
INSTALLED="${SCENES_INSTALLED:-$HOME/.claude/skills/scenes}"
BACKUPS="${SCENES_BACKUPS:-$(dirname "$SOURCE")/backups}"
# The types folder is the app's own, and this script has no use once installed.
SKIP=(--exclude=/.claude-plugin/types --exclude=/install.sh --exclude=.DS_Store)

stop() {
  echo "Stopped: $1 The installed mod was not changed." >&2
  exit 1
}

find_claude() {
  if command -v claude; then return; fi
  if [ -x "${CLAUDE_CODE_EXECPATH:-}" ]; then echo "$CLAUDE_CODE_EXECPATH"; return; fi
  # The desktop app's own copy, newest first.
  find "$HOME/Library/Application Support/Claude/claude-code" -path '*/MacOS/claude' -type f 2>/dev/null | sort -rV | head -1
}

CLAUDE="$(find_claude)"
[ -n "$CLAUDE" ] || stop "could not find the claude command, which runs the tests."

echo "Building and testing..."
node "$SOURCE/source/build.mjs" || stop "a theme did not build."
"$CLAUDE" plugin validate "$SOURCE" >/dev/null || stop "the mod is not valid. Run: claude plugin validate \"$SOURCE\""
"$CLAUDE" plugin test "$SOURCE" >/dev/null || stop "a test failed. Run: claude plugin test \"$SOURCE\""

BACKUP=""
if [ -d "$INSTALLED" ]; then
  BACKUP="$BACKUPS/scenes-$(date +%Y-%m-%d-%H%M%S)"
  [ ! -e "$BACKUP" ] || stop "a backup with this name already exists."
  mkdir -p "$BACKUPS" || stop "could not make the backups folder."
  cp -Rp "$INSTALLED" "$BACKUP" || stop "could not make a backup."
  diff -r "$INSTALLED" "$BACKUP" >/dev/null || stop "the backup does not match the installed mod."
  echo "Backed up to $BACKUP"
fi

restore_hint() {
  [ -z "$BACKUP" ] || printf 'To go back to it, run:\n  rsync -a --delete "%s/" "%s/"\n' "$BACKUP" "$INSTALLED"
}

mkdir -p "$INSTALLED"
if ! rsync -a --delete "${SKIP[@]}" "$SOURCE/" "$INSTALLED/"; then
  echo "The install did not finish, so the installed mod may be incomplete." >&2
  restore_hint >&2
  exit 1
fi

echo "Installed to $INSTALLED"
restore_hint
