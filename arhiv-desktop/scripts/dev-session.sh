#!/usr/bin/env bash
set -euo pipefail

# Invoked by `just desktop` from the repository root with the shared dev environment.
export ARHIV_BIN="$PWD/target/debug/arhiv"
export ARHIV_UI_OUT_DIR="$PWD/arhiv/public"
export ELECTRON_OZONE_PLATFORM_HINT=wayland

pnpm --filter ./arhiv-desktop run build
cargo build -p arhiv-cli

watch_logs=$(mktemp -d)
watcher_pids=()
stop_watchers() {
  if ((${#watcher_pids[@]})); then
    kill -- "${watcher_pids[@]/#/-}" 2>/dev/null || true
    wait "${watcher_pids[@]}" 2>/dev/null || true
  fi
  rm -rf -- "$watch_logs"
}

watch_ui() {
  local bundle=$1 status=0
  shift
  pnpm --filter ./arhiv run "$@" 2>&1 | tee "$watch_logs/$bundle" || status=$?
  printf 'Desktop %s watcher stopped (exit %s). Restart just desktop to resume rebuilds.\n' \
    "$bundle" "$status" >&2
}

wait_for_first_build() {
  local bundle=$1 pid=$2 marker=$3 deadline=$((SECONDS + 30))
  until [[ -f $watch_logs/$bundle ]] && grep -Fq -- "$marker" "$watch_logs/$bundle"; do
    if ! kill -0 "$pid" 2>/dev/null || ((SECONDS >= deadline)); then
      printf 'Desktop startup failed: no successful initial %s build.\n' "$bundle" >&2
      return 1
    fi
    sleep 0.1
  done
}

trap stop_watchers EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# Isolate the watcher process trees; keep Electron in the terminal's foreground group.
set -m
watch_ui JS watch:js </dev/null &
watcher_pids+=("$!")
watch_ui CSS build:css --watch=always </dev/null &
watcher_pids+=("$!")
set +m

# The watchers build immediately. Wait for completion, not for stale files on disk.
wait_for_first_build JS "${watcher_pids[0]}" 'Arhiv JS watcher: first build succeeded'
wait_for_first_build CSS "${watcher_pids[1]}" 'Done in '

pnpm --filter ./arhiv-desktop run start "$@"
