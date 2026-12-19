#!/bin/bash
# Build swipe-invest.html: inv-shell.html + inv.js
cd "$(dirname "$0")"
node --check inv.js || exit 1
python3 - <<'PY'
s=open('inv-shell.html').read(); j=open('inv.js').read()
open('../../swipe-invest.html','w').write(s.replace('/*__JS__*/', '{\n'+j+'\n}'))
PY
echo built $(wc -c < ../../swipe-invest.html)
