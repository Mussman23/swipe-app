#!/bin/bash
# Build the web client into the Spring Boot static folder.
#   frontend/<app>-src  ->  backend/src/main/resources/static/<app>/{index.html,app.js}
# Each page loads /js/api.js, API.init(app), then the app; the app ends with API.attach(getState, rerender).
set -e
cd "$(dirname "$0")"
OUT=../backend/src/main/resources/static
ATTACH='API.attach(() => S, () => rerender());'
mkdir -p $OUT/js $OUT/services $OUT/finance $OUT/invest $OUT/account
cp web/js/api.js $OUT/js/api.js
mkdir -p $OUT/img && cp -r web/img/. $OUT/img/

page() { # page <shell.html> <title> <app> <out dir>
  python3 -I - "$1" "$2" "$3" "$4" <<'PY'
import sys, re
shell, title, app, out = sys.argv[1:]
s = open(shell).read()
s = re.sub(r'<title>[^<]*</title>', '<title>' + title + '</title>', s)
s = s.replace('<script>\n/*__JS__*/</script>', '<script src="/js/api.js"></script>\n<script>API.init(' + repr(app) + ')</script>\n<script src="' + out + 'app.js"></script>')
assert 'API.init' in s, shell
open('../backend/src/main/resources/static' + out + 'index.html', 'w').write(s)
PY
}

# services: modules in order, one block scope
( echo '{'; cat services-src/{core,food,express,market,water,flowers,ride,account,boot}.js; echo "$ATTACH"; echo '}' ) > $OUT/services/app.js
page services-src/shell.html 'swipe services' svc /services/

# finance: kit (helpers, UI, router from services core.js) + bank.js, as in finance-src/build.sh
C=services-src/core.js
{ echo '{'; sed -n 1,39p $C; sed -n 1,35p finance-src/bank.js | sed 's/ const addrBtn = () => .*kit compatibility//'
  sed -n 96,158p $C | sed "s/^const TABS = .*/const TABS = [['home', 'Home', I.home], ['payments', 'Payments', I.send], ['cards', 'Cards', I.card], ['insights', 'Spending', I.pie]];/"
  echo "const SHEETS = {}, RADIO = {}; on('sheet', k => SHEETS[k] && SHEETS[k]()); on('r', (g, t) => { if (!t.disabled && RADIO[g]) RADIO[g](t.dataset.v, t); });"
  sed -n '36,$p' finance-src/bank.js; echo "$ATTACH"; echo '}'; } > $OUT/finance/app.js
page services-src/shell.html 'SwipeFinance' fin /finance/

# invest: inv.js is already one block
python3 -I -c "import sys; s=open(sys.argv[1]).read().rstrip(); assert s.endswith('}'); open(sys.argv[2],'w').write(s[:-1] + sys.argv[3] + '\\n}\\n')" invest-src/inv.js $OUT/invest/app.js "$ATTACH"
page invest-src/inv-shell.html 'SwipeFinance invest' inv /invest/

# account: sign in / create account, on the services shell
( echo '{'; cat account-src/account.js; echo '}' ) > $OUT/account/app.js
page services-src/shell.html 'swipe account' account /account/

# super app home
cp swipe-home.html $OUT/index.html

for f in services finance invest account; do node --check $OUT/$f/app.js; done
node --check $OUT/js/api.js
echo "built into $OUT"
