#!/usr/bin/env bash
# Send a milestone/blocking message to $NOTIFY_URL, or print it when unset.
set -euo pipefail

if [ "$#" -lt 1 ]; then
    echo "usage: $0 <message>" >&2
    exit 2
fi

message="$1"
if [ -z "${NOTIFY_URL:-}" ]; then
    printf '%s\n' "$message"
    exit 0
fi

curl -s -d "$message" "$NOTIFY_URL"
