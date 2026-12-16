#!/usr/bin/env bash
# BlockBattle — Copyright (C) 2026 Arvin Zaman
# Original source: https://github.com/Arvin2A/BlockBattle
# Licensed under the GNU GPL v3 only. See LICENSE.

set -euo pipefail

APP_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/.." && pwd)"
DATA_DIR="${BB_DATA_DIR:-$APP_DIR/server-data}"
SOCKET="${BB_ADMIN_SOCKET:-$DATA_DIR/admin.sock}"
NODE="${NODE:-$(command -v node || echo /usr/bin/node)}"

if [[ -S "$SOCKET" && ! -w "$SOCKET" ]]; then
    OWNER="$(stat -c %U "$SOCKET")"
    exec sudo -u "$OWNER" env BB_ADMIN_SOCKET="$SOCKET" "$NODE" "$APP_DIR/server/adminCli.js" "$@"
fi

BB_ADMIN_SOCKET="$SOCKET" exec "$NODE" "$APP_DIR/server/adminCli.js" "$@"
