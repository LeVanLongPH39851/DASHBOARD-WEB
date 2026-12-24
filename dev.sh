#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Nạp NVM nếu môi trường hiện tại chưa có node/npm trong PATH
if ! command -v npm >/dev/null 2>&1; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    # shellcheck disable=SC1091
    . "$NVM_DIR/nvm.sh"
  elif [ -d "$HOME/.nvm/versions/node" ]; then
    LATEST_NODE_BIN="$(ls -d "$HOME"/.nvm/versions/node/*/bin 2>/dev/null | sort -V | tail -n 1 || true)"
    if [ -n "$LATEST_NODE_BIN" ]; then
      export PATH="$LATEST_NODE_BIN:$PATH"
    fi
  fi
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "❌ Không tìm thấy npm trong PATH. Vui lòng cài đặt Node.js hoặc cấu hình NVM." >&2
  exit 1
fi

for dir in backend api_gateway frontend; do
  if [ ! -d "$SCRIPT_DIR/$dir" ]; then
    echo "❌ Không tìm thấy thư mục: $SCRIPT_DIR/$dir" >&2
    exit 1
  fi
  if [ ! -d "$SCRIPT_DIR/$dir/node_modules" ]; then
    echo "⚠️  Chưa có node_modules trong $dir, đang chạy npm install..."
    (cd "$SCRIPT_DIR/$dir" && npm install)
  fi
done

PIDS=()
CLEANED_UP=0

kill_tree() {
  local pid="$1"
  local children
  children="$(pgrep -P "$pid" 2>/dev/null || true)"
  for child in $children; do
    kill_tree "$child"
  done
  kill -TERM "$pid" 2>/dev/null || true
}

cleanup() {
  if [ "$CLEANED_UP" -eq 1 ]; then
    return
  fi
  CLEANED_UP=1
  echo ""
  echo "🛑 Đang dừng tất cả dịch vụ (backend, api_gateway, frontend)..."
  for pid in "${PIDS[@]}"; do
    kill_tree "$pid"
  done
  wait 2>/dev/null || true
  echo "✅ Đã dừng toàn bộ dịch vụ."
}

trap cleanup INT TERM EXIT

start_service() {
  local name="$1"
  local color="$2"
  local dir="$3"
  shift 3

  (
    cd "$SCRIPT_DIR/$dir" || exit 1
    exec "$@"
  ) > >(awk -v prefix="${color}[${name}]\033[0m" '{ print prefix, $0; fflush(); }') \
    2> >(awk -v prefix="${color}[${name}]\033[0m" '{ print prefix, $0; fflush(); }' >&2) &

  PIDS+=("$!")
}

BLUE=$'\033[0;34m'
MAGENTA=$'\033[0;35m'
CYAN=$'\033[0;36m'

echo "🚀 Đang khởi chạy toàn bộ dự án trên local..."
echo "   - Backend:     http://localhost:5000"
echo "   - API Gateway: http://localhost:8090"
echo "   - Frontend:    http://localhost:5173"
echo "   (Nhấn Ctrl+C để dừng tất cả)"
echo ""

start_service "backend"     "$BLUE"    "backend"     npm run dev
start_service "api_gateway" "$MAGENTA" "api_gateway" npm run dev
start_service "frontend"    "$CYAN"    "frontend"    npm run dev

wait
