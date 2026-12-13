#!/bin/sh
set -eu

SITE_DIR=public
OUT_DIR=pdf
PORT=${PDF_PORT:-8137}

die() {
	printf 'print-pdf: %s\n' "$1" >&2
	exit 1
}

find_chrome() {
	if [ -n "${CHROME:-}" ]; then
		printf '%s\n' "$CHROME"
		return
	fi
	for name in google-chrome google-chrome-stable chromium chromium-browser; do
		if command -v "$name" >/dev/null 2>&1; then
			command -v "$name"
			return
		fi
	done
	mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
	[ -x "$mac" ] || die 'no Chrome or Chromium found. Set CHROME to its path.'
	printf '%s\n' "$mac"
}

require_site() {
	[ -f "$1/print/index.html" ] || die "no print pages in $1. Run task build first."
	command -v python3 >/dev/null 2>&1 || die 'python3 is needed to serve the site'
	command -v curl >/dev/null 2>&1 || die 'curl is needed to wait for the server'
}

# start_server stores the process ID of the server in server_pid.
start_server() {
	python3 -m http.server "$2" --bind 127.0.0.1 --directory "$1" >/dev/null 2>&1 &
	server_pid=$!
	trap 'kill "$server_pid" 2>/dev/null || true' EXIT INT TERM
}

wait_for_server() {
	tries=0
	until curl -sf -o /dev/null "$1"; do
		tries=$((tries + 1))
		[ "$tries" -lt 100 ] || die "the server at $1 did not start"
		sleep 0.1
	done
}

list_print_pages() {
	printf 'all-tutorials=/print/\n'
	for dir in "$1"/print/series/*/; do
		[ -f "$dir/index.html" ] || continue
		name=$(basename "$dir")
		printf '%s=/print/series/%s/\n' "$name" "$name"
	done
	for dir in "$1"/print/*/; do
		name=$(basename "$dir")
		[ "$name" != series ] || continue
		[ -f "$dir/index.html" ] || continue
		printf '%s=/print/%s/\n' "$name" "$name"
	done
}

print_pdf() {
	chrome=$1
	url=$2
	out=$3
	profile=$(mktemp -d)
	# shellcheck disable=SC2086
	"$chrome" --headless --disable-gpu --no-first-run --user-data-dir="$profile" \
		--no-pdf-header-footer --generate-pdf-document-outline \
		--run-all-compositor-stages-before-draw \
		--virtual-time-budget=15000 ${CHROME_FLAGS:-} \
		--print-to-pdf="$out" "$url" 2>/dev/null || die "Chrome could not print $url"
	rm -rf "$profile"
	[ -s "$out" ] || die "Chrome wrote no PDF file for $url"
	printf 'wrote %s\n' "$out"
}

main() {
	require_site "$SITE_DIR"
	chrome=$(find_chrome)
	start_server "$SITE_DIR" "$PORT"
	wait_for_server "http://127.0.0.1:$PORT/print/"

	mkdir -p "$OUT_DIR"
	out_dir=$(cd "$OUT_DIR" && pwd)
	pages=$(list_print_pages "$SITE_DIR")
	for page in $pages; do
		url="http://127.0.0.1:$PORT${page#*=}"
		print_pdf "$chrome" "$url" "$out_dir/${page%%=*}.pdf"
		print_pdf "$chrome" "$url?phone" "$out_dir/${page%%=*}-phone.pdf"
	done
}

main "$@"
