#!/usr/bin/env bash
set -euo pipefail

if [ "$#" -gt 0 ]; then
  if [ -f "$1" ]; then
    message=$(cat "$1")
  else
    message="$*"
  fi
else
  message=$(cat)
fi

pattern='\b(just|simply|seamless(ly)?|robust|comprehensive|delve|leverage|utilize|facilitate|streamline|effortless|revolutionary|game-changing|cutting-edge|ensure|crucial|pivotal|realm|underscore|testament|landscape|navigate|placeholder|TBD|tranche|process|WIP)\b|[Tt][0-9]+'

if printf '%s\n' "$message" | grep -Ei "$pattern"; then
  printf 'PROCESS_WORD_FAIL: commit message contains a process label or banned word.\n' >&2
  exit 1
fi

printf 'PROCESS_WORD_OK: commit message is clean.\n'
