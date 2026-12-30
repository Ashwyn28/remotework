#!/usr/bin/env bash
# Run the Mauritius edition on this machine: the backend on 127.0.0.1:8795 and the site on
# 127.0.0.1:3001, opened as http://localhost:3001. Ctrl-C stops both.
#
#   BACKEND=<backend worktree>  DATA=<folder holding data/board.json>  MU_NO_OPEN=1
set -euo pipefail

SITE="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND="${BACKEND:-$HOME/remotework-backend-mu}"
SITE_PORT=3001
API_PORT=8795
ORIGIN="http://localhost:$SITE_PORT"

fail() {
	echo "mauritius: $*" >&2
	exit 1
}

[ -f "$BACKEND/jobapi/devserver.py" ] || fail "no backend at $BACKEND. Set BACKEND to the Mauritius backend worktree."
if [ -z "${DATA:-}" ]; then
	# the first of these that holds a board: built here, or in the feed's own worktree
	FEED="$HOME/remotework-backend/.claude/worktrees/mauritius-feed"
	DATA="$BACKEND/.local/site-data-mu"
	for candidate in "$DATA" "$BACKEND/.local/mu-site-data" "$FEED/.local/site-data-mu" "$FEED/.local/mu-site-data"; do
		if [ -f "$candidate/data/board.json" ]; then
			DATA="$candidate"
			break
		fi
	done
fi
[ -f "$DATA/data/board.json" ] || fail "no board file at $DATA/data/board.json. Build it with the feed, or set DATA to the folder that holds it."
for port in $API_PORT $SITE_PORT; do
	if lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1; then
		fail "port $port is already in use (lsof -nP -iTCP:$port -sTCP:LISTEN shows by what). UK local development also uses 3001."
	fi
done
[ -x "$SITE/node_modules/.bin/svelte-kit" ] || fail "run 'npm ci' in $SITE first."

PYTHON="$BACKEND/.local/venv/bin/python"
if [ ! -x "$PYTHON" ]; then
	PYTHON=python3
	echo "mauritius: no $BACKEND/.local/venv, so using python3. Google sign-in and Claude replies need google-auth and anthropic."
fi

pids=()
stop() {
	trap - EXIT INT TERM
	[ ${#pids[@]} -eq 0 ] || kill "${pids[@]}" 2>/dev/null || true
	wait 2>/dev/null || true
}
trap stop EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

cd "$BACKEND"
"$PYTHON" -m jobapi.devserver --region mu --data "$DATA" --port $API_PORT \
	--site-origin "$ORIGIN" --accept-test-credentials &
pids+=($!)

cd "$SITE"
# everything stays local: the board, accounts and the agent come from the backend above, and
# analytics has no key
VITE_REGION=mu \
	LOCAL_API="http://127.0.0.1:$API_PORT" \
	BOARD_ORIGIN="http://127.0.0.1:$API_PORT" \
	AGENT_API="http://127.0.0.1:$API_PORT" \
	VITE_POSTHOG_KEY= \
	node_modules/.bin/svelte-kit dev --host 127.0.0.1 --port $SITE_PORT &
pids+=($!)

opened=${MU_NO_OPEN:+yes}
# until either process stops
while kill -0 "${pids[0]}" 2>/dev/null && kill -0 "${pids[1]}" 2>/dev/null; do
	if [ -z "$opened" ] && curl -s -o /dev/null --max-time 30 "http://127.0.0.1:$SITE_PORT/"; then
		opened=yes
		echo "mauritius: open $ORIGIN (not 127.0.0.1: sign-in and saving need this address)"
		command -v open >/dev/null && open "$ORIGIN"
	fi
	sleep 1
done
fail "a server stopped; see the messages above."
