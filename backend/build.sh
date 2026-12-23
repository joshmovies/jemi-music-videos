# joins the two files into the one that is pasted into Apps Script
cd "$(dirname "$0")"; { sed '/^if (typeof module/d' ../state.js; echo; cat Code.gs; } > paste.gs; node -c /dev/stdin < paste.gs && wc -c paste.gs
