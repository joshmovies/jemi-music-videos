# joins the two files into the one that goes into Apps Script
cd "$(dirname "$0")"; { sed '/^if (typeof module/d' ../state.js; echo; sed '/^if (typeof module/d; /^.use strict.;$/d' ../coach.js; echo; cat Code.gs; } > paste.gs; cp paste.gs /tmp/p.js; node --check /tmp/p.js && wc -c paste.gs
