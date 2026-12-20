{
/* One script, two apps: SwipeInvest at /invest/ and SwipeCrypto at /crypto/. They share the account and its state; each shows only its own assets. */
const CX = location.pathname.startsWith('/crypto'), APP = CX ? 'crypto' : 'invest', APPN = CX ? 'SwipeCrypto' : 'SwipeInvest';
/* ───────── helpers ───────── */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico = (p, w=1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  back:'<path d="M15 5l-7 7 7 7"/>', star:'<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6L8.2 13.3l-4-3.7 5.4-.6z"/>',
  bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>', share:'<path d="M12 4v12M7 9l5-5 5 5"/><path d="M5 14v5h14v-5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', repeat:'<path d="M4 12a7 7 0 0 1 12-5l2 2M20 12a7 7 0 0 1-12 5l-2-2"/><path d="M18 4v5h-5M6 20v-5h5"/>',
  cal:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>', search:'<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  home:'<path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/>', chart:'<path d="M4 19h16"/><path d="M5 15l4-5 4 3 6-7"/>', list:'<path d="M6 4h12v16l-3-2-3 2-3-2-3 2z"/><path d="M9 9h6M9 13h6"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', swap:'<path d="M7 7h12l-3-3M17 17H5l3 3"/>', doc:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 13h5M10 17h5"/>',
  shield:'<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>', layers:'<path d="M12 4l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4M4 16l8 4 8-4"/>', coin:'<circle cx="12" cy="12" r="8"/><path d="M9 10h5a2 2 0 0 1 0 4H9M10 8v8"/>',
  spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>', bank:'<path d="M4 10l8-5 8 5"/><path d="M6 10v8M10 10v8M14 10v8M18 10v8M4 20h16"/>',
  check:'<path d="M5 12l5 5 9-10"/>', desk:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>', gauge:'<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>',
  card:'<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>', lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', round:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'
};
I.grid = '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>';
const nf = (v, dp=2) => Math.abs(v).toLocaleString('en-US', {minimumFractionDigits:dp, maximumFractionDigits:dp});
const money = (v, c='$', dp=2) => (v < 0 ? '−' : '') + c + nf(v, dp);
const smoney = (v, c='$') => (v < 0 ? '−' : '+') + c + nf(v);
const pct = v => (v < 0 ? '−' : '+') + nf(v) + '%';
const cls = v => v < 0 ? 'loss' : 'gain';
const qfmt = q => (+q).toLocaleString('en-US', {maximumFractionDigits:6});
const FX = {USD:42.85, EUR:50.10}; // sample rates, ₺ per unit
const TODAY = new Date(Date.UTC(2026, 11, 19));

/* ───────── sample market data ───────── */
const A = {
  NVDA:{n:'Nvidia',t:'stock',m:'US',x:'Nasdaq',p:142.30,ch:2.41,opt:1,sec:'Semiconductors',cap:'$3.49T',pe:'54.2',dy:'0.03%',lo:86.62,hi:153.13,vol:'212.4M',an:[52,6,1],tg:172.00,earn:'25 February',about:'Designs graphics and AI chips used in data centres, gaming computers and cars.'},
  AAPL:{n:'Apple',t:'stock',m:'US',x:'Nasdaq',p:248.10,ch:-0.62,opt:1,sec:'Consumer electronics',cap:'$3.75T',pe:'40.8',dy:'0.42%',lo:164.08,hi:255.00,vol:'48.1M',an:[29,12,3],tg:262.00,earn:'29 January',div:{amt:0.26,f:'Quarterly',next:'13 February',hist:[0.25,0.25,0.26,0.26]},about:'Makes the iPhone, Mac and iPad, and runs services such as the App Store and iCloud.'},
  MSFT:{n:'Microsoft',t:'stock',m:'US',x:'Nasdaq',p:436.60,ch:0.88,opt:1,sec:'Software',cap:'$3.25T',pe:'36.1',dy:'0.76%',lo:385.58,hi:468.35,vol:'21.7M',an:[48,5,0],tg:510.00,earn:'28 January',div:{amt:0.83,f:'Quarterly',next:'12 March',hist:[0.75,0.75,0.83,0.83]},about:'Builds Windows, Office and the Azure cloud platform.'},
  TSLA:{n:'Tesla',t:'stock',m:'US',x:'Nasdaq',p:421.06,ch:-3.12,opt:1,sec:'Cars and energy',cap:'$1.35T',pe:'115.4',dy:'—',lo:138.80,hi:488.54,vol:'96.3M',an:[17,18,14],tg:298.00,earn:'29 January',about:'Makes electric cars, batteries and solar products.'},
  AMZN:{n:'Amazon',t:'stock',m:'US',x:'Nasdaq',p:224.92,ch:1.05,opt:1,sec:'Online retail and cloud',cap:'$2.36T',pe:'47.9',dy:'—',lo:151.61,hi:231.20,vol:'38.0M',an:[63,3,0],tg:250.00,earn:'6 February',about:'Runs an online store, a logistics network and the AWS cloud.'},
  KO:{n:'Coca-Cola',t:'stock',m:'US',x:'NYSE',p:62.41,ch:0.21,opt:1,sec:'Drinks',cap:'$269B',pe:'25.6',dy:'3.11%',lo:57.93,hi:73.53,vol:'14.2M',an:[14,7,0],tg:72.00,earn:'11 February',div:{amt:0.485,f:'Quarterly',next:'1 April',hist:[0.485,0.485,0.485,0.485]},about:'Sells soft drinks, water and juice brands in more than 200 countries.'},
  SPY:{n:'S&P 500 ETF',t:'etf',m:'US',x:'NYSE Arca',p:591.15,ch:0.38,opt:1,sec:'Index fund, 500 large US companies',cap:'$620B assets',pe:'—',dy:'1.18%',lo:493.86,hi:609.07,vol:'45.9M',ter:'0.09%',about:'Tracks the S&P 500 index. One trade spreads your money across 500 US companies.'},
  QQQ:{n:'Nasdaq 100 ETF',t:'etf',m:'US',x:'Nasdaq',p:518.66,ch:0.74,opt:1,sec:'Index fund, 100 Nasdaq companies',cap:'$320B assets',pe:'—',dy:'0.55%',lo:413.07,hi:539.15,vol:'30.2M',ter:'0.20%',about:'Tracks the Nasdaq 100: large non-financial companies listed on Nasdaq.'},
  THYAO:{n:'Turkish Airlines',t:'stock',m:'BIST',x:'Borsa Istanbul',p:298.75,ch:1.53,sec:'Airlines',cap:'₺412B',pe:'3.9',dy:'—',lo:241.10,hi:327.50,vol:'₺6.1B',an:[11,2,0],tg:395.00,earn:'4 March',about:'Flag carrier flying to more countries than any other airline.'},
  ASELS:{n:'Aselsan',t:'stock',m:'BIST',x:'Borsa Istanbul',p:71.30,ch:-0.84,sec:'Defence electronics',cap:'₺325B',pe:'21.4',dy:'0.20%',lo:43.66,hi:79.20,vol:'₺3.4B',an:[9,3,0],tg:88.00,earn:'10 March',about:'Makes radar, communication and electronic systems for defence and security.'},
  BIMAS:{n:'BIM Stores',t:'stock',m:'BIST',x:'Borsa Istanbul',p:512.00,ch:0.39,sec:'Discount grocery',cap:'₺311B',pe:'14.8',dy:'2.10%',lo:401.25,hi:574.00,vol:'₺1.9B',an:[12,1,0],tg:640.00,earn:'3 March',div:{amt:5.50,f:'Twice a year',next:'May',hist:[3.00,4.50,4.50,5.50]},about:'Runs thousands of discount grocery stores in Türkiye, Morocco and Egypt.'},
  SAP:{n:'SAP',t:'stock',m:'EU',x:'Xetra',p:236.40,ch:0.67,sec:'Business software',cap:'€276B',pe:'48.3',dy:'0.93%',lo:160.30,hi:251.95,vol:'€0.6B',an:[25,4,1],tg:265.00,earn:'27 January',about:'Makes software that runs finance, supply chains and HR for large companies.'},
  ASML:{n:'ASML',t:'stock',m:'EU',x:'Euronext Amsterdam',p:688.20,ch:-1.18,sec:'Chip-making machines',cap:'€271B',pe:'35.7',dy:'0.89%',lo:601.30,hi:1021.80,vol:'€0.9B',an:[24,6,1],tg:850.00,earn:'29 January',about:'Builds the lithography machines used to make advanced chips.'},
  BTC:{n:'Bitcoin',t:'crypto',m:'Crypto',p:101240.00,ch:-1.84,cap:'$2.00T',vol:'$61.2B',lo:49050,hi:108260,about:'The first cryptocurrency. Supply is capped at 21 million coins.'},
  ETH:{n:'Ethereum',t:'crypto',m:'Crypto',p:3912.40,ch:-2.36,cap:'$471B',vol:'$29.8B',lo:2111,hi:4106,stake:3.10,about:'A network for running programs and tokens. Coins can be staked to help secure it.'},
  SOL:{n:'Solana',t:'crypto',m:'Crypto',p:214.55,ch:3.27,cap:'$103B',vol:'$5.1B',lo:91.2,hi:263.8,stake:6.20,about:'A fast, low-fee network for apps and tokens. Coins can be staked.'},
  AVAX:{n:'Avalanche',t:'crypto',m:'Crypto',p:46.80,ch:4.92,cap:'$19B',vol:'$1.2B',lo:17.3,hi:65.2,stake:7.40,about:'A network of connected blockchains for apps and tokens.'},
  USDT:{n:'Tether',t:'crypto',m:'Crypto',p:1.00,ch:0.01,cap:'$139B',vol:'$98.4B',lo:0.99,hi:1.01,about:'A stablecoin that aims to stay at one US dollar. It is not a bank deposit.'},
  SWL:{n:'Liquid money market fund',t:'fund',m:'TR',p:1.8423,ch:0.13,sri:1,fee:'0.85%',cut:'13:30',set:'Same day',cap:'₺18.4B fund size',about:'Invests in short-term government debt and deposits. Aims for low ups and downs.'},
  SWT:{n:'Global tech equity fund',t:'fund',m:'TR',p:4.2210,ch:1.12,sri:6,fee:'2.10%',cut:'13:30',set:'Two working days',cap:'₺2.7B fund size',about:'Holds large technology companies from the US and Europe.'},
  SWG:{n:'Gold fund',t:'fund',m:'TR',p:6.0814,ch:-0.21,sri:5,fee:'1.20%',cut:'13:30',set:'One working day',cap:'₺9.6B fund size',about:'Tracks the price of gold held in Borsa Istanbul precious metals market.'},
  XU030F:{n:'BIST 30 index future, February',t:'future',m:'VIOP',p:11250.50,ch:0.92,mult:10,mr:0.08,about:'A contract on the BIST 30 index. One contract equals index value × ₺10.'},
  USDTRYF:{n:'USD/TRY future, February',t:'future',m:'VIOP',p:44.1250,ch:0.11,mult:1000,mr:0.06,dp:4,about:'A contract on the dollar-lira rate. One contract equals 1,000 US dollars.'},
  GOLDF:{n:'Gold future, February',t:'future',m:'VIOP',p:3790.00,ch:-0.36,mult:1,mr:0.07,about:'A contract on gold in lira per gram. One contract equals 1 gram.'}
};
for (const [k, a] of Object.entries(A)) a.s = k;
const CUR = a => a.m === 'BIST' || a.m === 'TR' || a.m === 'VIOP' ? '₺' : a.m === 'EU' ? '€' : '$';
const TRYRATE = a => CUR(a) === '$' ? FX.USD : CUR(a) === '€' ? FX.EUR : 1;
const pdp = a => a.dp ?? (a.t === 'fund' ? 4 : a.p >= 1000 ? 2 : 2);
const price = a => money(a.p, CUR(a), pdp(a));
const KIND = {stock:'Stock', etf:'ETF', crypto:'Crypto', fund:'Fund', future:'Future'};
const INDICES = [['S&P 500','6,051.09',0.38],['Nasdaq','19,926.72',0.74],['BIST 100','10,123.45',1.21],['DAX','20,405.92',0.36],['Gold, gram','₺3,781.20',-0.31],['USD/TRY','42.85',0.08]];

/* deterministic price paths */
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const RANGES = [['1D','1 day',1],['1W','1 week',5],['1M','1 month',21],['3M','3 months',63],['1Y','1 year',252],['All','5 years',1260]];
const series = (key, p, chPct, range, n=64) => {
  const r = rng(hash(key + range));
  const drift = {'1D':chPct, '1W':chPct*1.8+ (r()-.5)*6, '1M':(r()-.35)*14, '3M':(r()-.3)*24, '1Y':(r()-.25)*48, 'All':(r()-.1)*160}[range];
  const start = p / (1 + drift / 100);
  const vol = {'1D':.004,'1W':.008,'1M':.014,'3M':.02,'1Y':.03,'All':.045}[range];
  const w = [0]; for (let i = 1; i < n; i++) w.push(w[i-1] + (r() - .5) * vol * 2);
  return w.map((x, i) => { const lin = start + (p - start) * i / (n - 1); return lin * (1 + x - w[n-1] * i / (n - 1)); });
};

/* ───────── persisted state ───────── */
const DEF = {
  cashUSD:1248.30, cashTRY:8420.50, cashEUR:0,
  pos:{NVDA:{q:12.5,c:98.40}, AAPL:{q:4.2,c:182.10}, SPY:{q:3,c:512.40}, THYAO:{q:150,c:268.20}, BTC:{q:0.0125,c:61200}, ETH:{q:0.4,c:2480}, SWL:{q:5000,c:1.71}},
  opts:[{k:'NVDA|1|lc|150', q:1, c:3.20}], futs:[],
  orders:[
    {id:'O-30418', s:'AAPL', side:'buy', type:'limit', q:2, lim:235.00, st:'open', when:'Thu 16:42', cur:'$'},
    {id:'O-30392', s:'THYAO', side:'buy', type:'market', q:50, px:291.40, st:'filled', when:'Wed 11:05', cur:'₺'},
    {id:'O-30355', s:'NVDA', side:'buy', type:'market', amt:250, px:138.12, q:1.81, st:'filled', when:'Mon 18:20', cur:'$'},
    {id:'O-30311', s:'BTC', side:'buy', type:'market', amt:100, px:98820, q:0.001012, st:'filled', when:'12 Dec', cur:'$'}
  ],
  transfers:[{t:'Converted ₺21,425.00 to dollars', v:'+$500.00', when:'10 Dec'},{t:'Dividend, Apple', v:'+$0.92', when:'14 Nov'}],
  alerts:[{s:'NVDA', k:'above', v:150}, {s:'BTC', k:'below', v:95000}],
  plans:[{s:'SPY', amt:50, f:'Monthly', d:'1st of each month', src:'Dollar cash'}],
  watchlists:{'My list':['TSLA','MSFT','ASELS','SOL','SWT'], 'Tech':['NVDA','MSFT','ASML','QQQ'], 'Lira':['THYAO','ASELS','BIMAS','SWL']}, wl:'My list',
  inbox:[
    {id:'n1', t:'Order filled', d:'Bought 50 Turkish Airlines shares at ₺291.40', go:'orderdetail/O-30392', when:'Wed 11:05', read:false},
    {id:'n2', t:'Price alert', d:'Bitcoin fell below $102,000', go:'coin/BTC', when:'Tue 09:12', read:false},
    {id:'n3', t:'Dividend paid', d:'Apple paid $0.92 to your dollar cash', go:'stock/AAPL', when:'14 Nov', read:true},
    {id:'n4', t:'Statement ready', d:'Your November statement is in Documents', go:'activity', when:'1 Dec', read:true}],
  lvl:0, risk:null, margin:false, drip:true, ext:true, interest:true, roundups:false, futAck:false, ccy:'₺', hide:false, points:1240,
  opened:true, theme:'light', ptab:'all', actf:'all', ctype:'line', sim:{offline:false, stale:false, halt:false}
};
const NEWUSER = {cashUSD:0, cashTRY:8420.50, cashEUR:0, pos:{}, opts:[], futs:[], orders:[], transfers:[], alerts:[], plans:[], opened:false, risk:null, lvl:0, points:1240,
  watchlists:{'My list':['NVDA','AAPL','THYAO','BTC']}, wl:'My list', inbox:[{id:'w1', t:'Welcome to SwipeInvest', d:'Open your account to start investing', go:'open', when:'Now', read:false}]};
let S;
try { S = Object.assign(structuredClone(DEF), JSON.parse(localStorage.getItem('swipe.inv') || '{}')); } catch (e) { S = structuredClone(DEF); }
if (S.watch) { S.watchlists['My list'] = S.watch; delete S.watch; }
if (!S.watchlists[S.wl]) S.wl = Object.keys(S.watchlists)[0];
S.sim = Object.assign({offline:false, stale:false, halt:false}, S.sim);
if (/demo=pro/.test(location.search)) { S.risk = S.risk || 'Balanced'; S.lvl = Math.max(S.lvl, 3); S.opened = true; }
{ const q = new URLSearchParams(location.search); (q.get('sim') || '').split(',').filter(k => k in S.sim).forEach(k => S.sim[k] = true); if (['light','dark','device'].includes(q.get('theme'))) S.theme = q.get('theme'); }
const isC = s => A[s]?.t === 'crypto';
const POS = () => Object.entries(S.pos).filter(([k]) => isC(k) === CX);
/* coins have their own watchlist in SwipeCrypto; older saved lists mixed them with shares */
const tidy = () => { const c = Object.values(S.watchlists).flat().filter(isC); if (S.cwatch && !c.length) return;
  S.cwatch = [...new Set([...(S.cwatch || []), ...c])]; for (const k of Object.keys(S.watchlists)) S.watchlists[k] = S.watchlists[k].filter(s => !isC(s)); };
const WL = () => CX ? S.cwatch : S.watchlists[S.wl] || [];
const wlName = () => CX ? 'Watchlist' : S.wl;
/* which app a screen belongs to; null means both have it */
const CX_R = ['coin', 'convert', 'send', 'receive', 'whitelist', 'stake', 'networks', 'risks', 'pick'], INV_R = ['stock', 'list', 'chain', 'contract', 'future', 'calendar', 'ipo', 'guide', 'roundups', 'margin', 'approval', 'returns', 'watchlists', 'compare'];
const ownerOf = ([r, s]) => CX_R.includes(r) ? 'crypto' : INV_R.includes(r) ? 'invest' : ['order', 'recurring', 'alert'].includes(r) && A[s] ? (isC(s) ? 'crypto' : 'invest')
  : r === 'orderdetail' ? (o => o ? (isC(o.s) ? 'crypto' : 'invest') : null)(S.orders.find(o => o.id === s)) : null;
const mine = n => (/^(BTC|ETH|SOL|AVAX|USDT) transfer/.test(n.t) ? 'crypto' : ownerOf(n.go.split('/')) || 'invest') === APP;
const save = () => { API.fix(S); try { localStorage.setItem('swipe.inv', JSON.stringify(S)); } catch (e) {} };
/* theme: light by default; dark only when chosen (Account > Appearance) */
const mq = matchMedia('(prefers-color-scheme: dark)');
const applyTheme = () => { const dark = S.theme === 'dark' || (S.theme === 'device' && mq.matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light'; };
mq.addEventListener?.('change', applyTheme); applyTheme();

/* proper nouns for the content check: tickers and product names are names */
{ const m = document.querySelector('meta[name="ds-proper-nouns"]'); const extra = new Set();
  for (const a of Object.values(A)) { extra.add(a.s.replace(/[^\w]/g, '')); for (const w of (a.n + ' ' + (a.x || '')).split(/[\s,]+/)) if (/^[A-ZÇĞİÖŞÜ]/.test(w)) extra.add(w.replace(/[^\wÇĞİÖŞÜçğıöşü]/g, '')); }
  ['USDTRY','EUR','USD','SPK','KAP','TEFAS','AI','Fed','ECB','CPI','Türkiye','Inc','January','February','March','Covered','Characteristics','Risks','Standardized','Options'].forEach(w => extra.add(w));
  m.content += ',' + [...extra].filter(Boolean).join(','); }

/* ───────── market clock (Istanbul time, UTC+3) ───────── */
const ist = () => { const d = new Date(Date.now() + 3 * 3600e3); return {day: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes()}; };
const marketStatus = m => {
  const {day, min} = ist(); const wk = day >= 1 && day <= 5;
  if (m === 'Crypto') return {open:true, t:'Crypto trades 24/7'};
  if (m === 'US') { if (wk && min >= 1050) return {open:true, t:'US market open · closes 00:00'};
    if (wk || (day === 1)) return {open:true, t:'24-hour trading · regular session 17:30'}; return {open:false, t:'US market closed · 24-hour trading opens Monday 04:00'}; }
  if (m === 'EU') { if (wk && min >= 600 && min < 1170) return {open:true, t:'Xetra open · closes 19:30'}; return {open:false, t:'European markets closed · open 10:00 on weekdays'}; }
  if (m === 'TR') return {open:wk, t:'Fund orders before 13:30 on weekdays get that day\u2019s price'};
  if (wk && min >= 600 && min < 1080) return {open:true, t:'Borsa Istanbul open · closes 18:00'};
  return {open:false, t:'Borsa Istanbul closed · opens 10:00 on weekdays'};
};
const statusEl = m => { const s = marketStatus(m); return `<span class="status${s.open ? ' open' : ''}"><i aria-hidden="true"></i>${s.t}</span>`; };

/* ───────── portfolio maths ───────── */
const posValueTRY = () => { let v = 0, d = 0;
  for (const [k, p] of POS()) { const a = A[k]; const val = p.q * a.p * TRYRATE(a); v += val; d += val - val / (1 + a.ch / 100); }
  if (CX) return {v, d};
  for (const o of S.opts) { const c = optFromKey(o.k); v += c.mid * 100 * o.q * FX.USD; }
  for (const f of S.futs) { const a = A[f.s]; v += f.m + (a.p - f.c) * a.mult * f.q * (f.side === 'long' ? 1 : -1); }
  return {v, d}; };
const totals = () => { const p = posValueTRY(); const cash = cashTRYtotal(); return {total:p.v + cash, day:p.d, invested:p.v, cash}; };
const showTotal = v => S.hide ? '•••••' : S.ccy === '₺' ? money(v, '₺') : money(v / FX.USD, '$');
/* every amount on the portfolio shows in the chosen currency; the native price stays in small text */
const toDisp = (v, cur) => { const tl = v * (cur === '$' ? FX.USD : cur === '€' ? FX.EUR : 1); return S.ccy === '₺' ? tl : tl / FX.USD; };
const dmoney = (v, cur) => S.hide ? '•••' : money(toDisp(v, cur), S.ccy);
const dsmoney = (v, cur) => S.hide ? '' : smoney(toDisp(v, cur), S.ccy);
const cashTRYtotal = () => CX ? 0 : S.cashTRY + S.cashUSD * FX.USD + S.cashEUR * FX.EUR;
const pfSeries = r => { const n = 64; const out = new Array(n).fill(cashTRYtotal());
  for (const [k, p] of POS()) { const a = A[k]; const ys = series(a.s, a.p, a.ch, r); for (let i = 0; i < n; i++) out[i] += ys[i] * p.q * TRYRATE(a); }
  if (CX) return out;
  for (const o of S.opts) { const c = optFromKey(o.k); for (let i = 0; i < n; i++) out[i] += c.mid * 100 * o.q * FX.USD; }
  for (const f of S.futs) { const a = A[f.s]; const ys = series(a.s, a.p, a.ch, r); for (let i = 0; i < n; i++) out[i] += f.m + (ys[i] - f.c) * a.mult * f.q * (f.side === 'long' ? 1 : -1); }
  return out; };

/* ───────── options maths (Black-Scholes, sample IV) ───────── */
const ncdf = x => { const t = 1 / (1 + .2316419 * Math.abs(x)); const d = .3989423 * Math.exp(-x * x / 2); const p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; };
const npdf = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
const EXP = [['8 January', '2027-01-08'], ['15 January', '2027-01-15'], ['19 February', '2027-02-19'], ['19 March', '2027-03-19']];
const daysTo = i => Math.round((Date.parse(EXP[i][1]) - TODAY) / 864e5);
const IV = s => ({NVDA:.48, TSLA:.62, AAPL:.24, MSFT:.23, AMZN:.31, KO:.15, SPY:.14, QQQ:.19}[s] || .3);
const bs = (S0, K, days, iv, call) => { const T = Math.max(days, .5) / 365, r = .043, v = iv;
  const d1 = (Math.log(S0 / K) + (r + v * v / 2) * T) / (v * Math.sqrt(T)), d2 = d1 - v * Math.sqrt(T);
  const p = call ? S0 * ncdf(d1) - K * Math.exp(-r * T) * ncdf(d2) : K * Math.exp(-r * T) * ncdf(-d2) - S0 * ncdf(-d1);
  return {p:Math.max(p, .01), delta:call ? ncdf(d1) : ncdf(d1) - 1, gamma:npdf(d1) / (S0 * v * Math.sqrt(T)), theta:(-(S0 * npdf(d1) * v) / (2 * Math.sqrt(T)) - (call ? 1 : -1) * r * K * Math.exp(-r * T) * ncdf((call ? 1 : -1) * d2)) / 365, vega:S0 * npdf(d1) * Math.sqrt(T) / 100}; };
const stepOf = p => p < 30 ? 1 : p < 100 ? 2.5 : p < 300 ? 5 : 10;
const strikesFor = a => { const st = stepOf(a.p), c = Math.round(a.p / st) * st; return Array.from({length:9}, (_, i) => +(c + (i - 4) * st).toFixed(2)); };
const STRATS = {
  lc:{n:'Buy calls', lvl:2, d:'You expect the price to rise. You can lose what you pay.'},
  lp:{n:'Buy puts', lvl:2, d:'You expect the price to fall. You can lose what you pay.'},
  cc:{n:'Covered calls', lvl:1, d:'Earn a premium on 100 shares you own. Your upside is capped at the strike.'},
  csp:{n:'Cash-secured puts', lvl:1, d:'Earn a premium for agreeing to buy 100 shares at the strike.'},
  cds:{n:'Call debit spreads', lvl:3, d:'Buy one call and sell a higher one. Loss and gain are both capped.'},
  pcs:{n:'Put credit spreads', lvl:3, d:'Sell one put and buy a lower one. You keep the credit if the price stays above.'}
};
const LEVELS = ['Not approved', 'Level 1: covered calls and cash-secured puts', 'Level 2: also buy calls and puts', 'Level 3: also spreads'];
const optFromKey = k => { const [s, ei, st, K] = k.split('|'); const a = A[s], e = +ei, Kn = +K, step = stepOf(a.p), days = daysTo(e), iv = IV(s);
  const call = st === 'lc' || st === 'cc' || st === 'cds';
  const leg = (K2, c) => bs(a.p, K2, days, iv, c);
  const L1 = leg(Kn, call); let mid = L1.p, legs = [{side: ['cc','csp','pcs'].includes(st) ? 'Sell' : 'Buy', type: call ? 'call' : 'put', K:Kn, p:L1.p}];
  if (st === 'cds') { const L2 = leg(Kn + step, true); mid = L1.p - L2.p; legs.push({side:'Sell', type:'call', K:Kn + step, p:L2.p}); }
  if (st === 'pcs') { const L2 = leg(Kn - step, false); mid = L1.p - L2.p; legs.push({side:'Buy', type:'put', K:Kn - step, p:L2.p}); }
  return {k, s, a, e, st, K:Kn, step, days, iv, call, legs, mid:+mid.toFixed(2), g:L1}; };
const payoff = (c, x, prem) => { const K = c.K, st = c.step;
  switch (c.st) { case 'lc': return Math.max(x - K, 0) - prem; case 'lp': return Math.max(K - x, 0) - prem;
    case 'cc': return (x - c.a.p) + prem - Math.max(x - K, 0); case 'csp': return prem - Math.max(K - x, 0);
    case 'cds': return Math.max(x - K, 0) - Math.max(x - K - st, 0) - prem; case 'pcs': return prem - Math.max(K - x, 0) + Math.max(K - st - x, 0); } };
const FEE = 0.65; // sample, per contract per leg
const optStats = (c, prem, q) => { const xs = []; const hi = c.a.p * 2.2; for (let i = 0; i <= 440; i++) xs.push(hi * i / 440);
  const ys = xs.map(x => payoff(c, x, prem) * 100 * q - FEE * c.legs.length * q);
  const unlimited = ys[ys.length - 1] > ys[ys.length - 2] + 1e-9 && ['lc'].includes(c.st);
  const be = []; for (let i = 1; i < xs.length; i++) if ((ys[i-1] < 0) !== (ys[i] < 0)) be.push(xs[i-1] + (xs[i] - xs[i-1]) * (-ys[i-1]) / (ys[i] - ys[i-1]));
  const coll = c.st === 'csp' ? c.K * 100 * q : c.st === 'pcs' ? c.step * 100 * q : c.st === 'cc' ? 0 : 0;
  return {xs, ys, max:unlimited ? Infinity : Math.max(...ys), min:Math.min(...ys), be, coll}; };

/* ───────── toast, sheet ───────── */
const toast = $('toast'); let tt;
const say = m => { toast.textContent = m; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), 4000); };
const sheet = $('sheet'), scrim = $('scrim'); let lastFocus; sheet.inert = true;
const openSheet = html => { lastFocus = document.activeElement; sheet.innerHTML = '<div class="grab"></div>' + html + `<button type="button" class="ic sheetx" data-close aria-label="Close">${ico('<path d="M6 6l12 12M18 6L6 18"/>', 2)}</button>`; $('view').inert = true; $('tabbar').inert = true;
  sheet.inert = false; sheet.classList.add('on'); scrim.classList.add('on'); sheet.setAttribute('aria-hidden', 'false'); const f = sheet.querySelector('button,input'); f && f.focus(); };
const closeSheet = () => { $('view').inert = false; $('tabbar').inert = false; sheet.inert = true; sheet.classList.remove('on'); scrim.classList.remove('on'); sheet.setAttribute('aria-hidden', 'true'); lastFocus && lastFocus.focus(); };
scrim.addEventListener('click', closeSheet); sheet.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('on')) closeSheet(); });
sheet.addEventListener('keydown', e => { if (e.key !== 'Tab') return; const f = [...sheet.querySelectorAll('button,input')]; const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { f[f.length - 1].focus(); e.preventDefault(); } else if (!e.shiftKey && i === f.length - 1) { f[0].focus(); e.preventDefault(); } });

/* ───────── building blocks ───────── */
const bar = (title, right='') => `<div class="bar"><button class="ic" type="button" data-back aria-label="Back">${ico(I.back, 2)}</button><h1 id="h1" tabindex="-1">${title}</h1>${right}</div>`;
const unread = () => S.inbox.filter(n => !n.read && mine(n)).length;
const top = (title, right='') => `<div class="top"><div class="brand"><a class="ic" href="/" aria-label="Back to swipe home" style="margin-left:-12px">${ico(I.back, 2)}</a><img class="appicon" src="/img/apps/${APP}.svg" alt="" width="40" height="40"><div><span class="nm">${APPN}</span><h1 id="h1" tabindex="-1">${title}</h1></div></div><div class="topr">${right}<button class="ic bell" type="button" data-go="inbox" aria-label="Notifications${unread() ? ', ' + unread() + ' unread' : ''}">${ico(I.bell)}${unread() ? '<em aria-hidden="true"></em>' : ''}</button></div></div>`;
const LIVE = () => !S.sim.offline && navigator.onLine && !S.sim.stale;
let lastUpd = new Date();
const hhmmss = d => new Date(d.getTime() + 3 * 3600e3).toISOString().slice(11, 19);
const updText = () => S.sim.offline || !navigator.onLine ? 'Offline · last update ' + hhmmss(lastUpd).slice(0, 5) : S.sim.stale ? 'Delayed 15 minutes · last update ' + hhmmss(new Date(lastUpd - 9e5)).slice(0, 5) : 'Live · updated ' + hhmmss(lastUpd);
const updEl = () => `<span class="upd${LIVE() ? '' : ' warn'}" data-upd>${updText()}</span>`;
const offlineBar = () => S.sim.offline || !navigator.onLine ? `<p class="offline" role="alert">You are offline. Prices may be out of date and trading is paused until you reconnect.</p>` : S.sim.stale ? `<p class="offline" role="status">Prices are delayed by 15 minutes because live data is not reaching us. Market orders are paused.</p>` : '';
const halted = a => S.sim.halt && a.s === 'TSLA';
const SIGN = {BTC:'₿', ETH:'Ξ', USDT:'₮'};
const tkb = a => `<span class="tk" aria-hidden="true"${SIGN[a.s] ? ' style="font-size:17px"' : ''}>${SIGN[a.s] ? SIGN[a.s] : a.t === 'fund' ? ico(I.layers) : a.t === 'future' ? ico(I.gauge) : esc(a.s.slice(0, 4))}</span>`;
const spark = a => { const ys = series(a.s, a.p, a.ch, '1D', 24); const mn = Math.min(...ys), mx = Math.max(...ys);
  const d = ys.map((y, i) => (i ? 'L' : 'M') + (i * 56 / 23).toFixed(1) + ' ' + (22 - (y - mn) / (mx - mn || 1) * 20).toFixed(1)).join('');
  return `<svg class="spark" viewBox="0 0 56 24" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--${a.ch < 0 ? 'alert' : 'positive'})" stroke-width="1.5"/></svg>`; };
const assetRow = (a, sub, withSpark=true) => `<button type="button" class="row" data-go="${a.t === 'crypto' ? 'coin' : a.t === 'future' ? 'future' : 'stock'}/${a.s}">${tkb(a)}<span class="main"><b>${esc(a.n)}</b><small>${sub ?? esc(a.s + ' · ' + (a.x || KIND[a.t]))}</small></span>${withSpark ? spark(a) : ''}<span class="val"><b data-px="${a.s}">${price(a)}</b><small data-ch="${a.s}" class="${cls(a.ch)}">${pct(a.ch)}</small></span></button>`;
const CRYPTO_RISK = 'Crypto prices move fast and are not protected by deposit insurance; you can lose all the money you put in.';
const riskBanner = (txt, sticky) => `<p class="risk${sticky ? ' sticky' : ''}" data-ds-risk>${txt}</p>`;
/* quiet variant for overview screens: one line, no box, so the strong banners keep their weight */
const riskLine = txt => `<p class="riskline" data-ds-risk>${txt}</p>`;
const note = t => `<p class="note">${t || 'Design sample: prices, holdings, rates and dates are example values, not market data.'}</p>`;

/* chart: line or candles, volume band, high/low marks, time axis, keyboard reading */
const RANGE_DAYS = {'1D':1, '1W':7, '1M':30, '3M':91, '1Y':365, 'All':1826};
const SESS = {US:[1050, 390], BIST:[600, 480], EU:[600, 570], TR:[600, 480], VIOP:[570, 525]};
const tickLabel = i => { const n = CH.ys.length, f = i / (n - 1);
  if (CH.r === '1D') { const now = ist().min; const [st, len] = CH.m && SESS[CH.m] ? SESS[CH.m] : [now - 1440, 1440]; const t = ((st + Math.round(f * len)) % 1440 + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); }
  const d = new Date(TODAY - (1 - f) * RANGE_DAYS[CH.r] * 864e5); return d.toLocaleDateString('en-GB', {day:'numeric', month:'short', ...(CH.r === '1Y' || CH.r === 'All' ? {year:'numeric'} : {}), timeZone:'UTC'}); };
const fmtv = v => CH.key === '__pf' ? showTotal(v) : money(v, CH.cur, CH.dp);
let CH = null; // current chart context
const chartBlock = (key, gen, cur, dp, label, m, opts={}) => { const r = CH?.key === key ? CH.r : '1D'; CH = {key, gen, cur, dp, r, label, m, i:null, vol:!!opts.vol, candles:!!opts.candles};
  return `<div class="chartbox" id="chart" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="63" aria-valuenow="63" aria-label="${esc(label)}"><svg viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true" id="chartSvg"></svg><span class="hilo" id="cHi" aria-hidden="true"></span><span class="hilo" id="cLo" aria-hidden="true"></span></div>
  <div class="axis" aria-hidden="true"><span id="cFrom"></span><span>Now</span></div>
  <div class="ranges" role="group" aria-label="Chart range">${RANGES.map(([k, l]) => `<button type="button" data-range="${k}" aria-label="${l}" aria-pressed="${k === r}">${k}</button>`).join('')}</div>`; };
const assetChart = (a, opts) => chartBlock(a.s, r => series(a.s, a.p, a.ch, r), a.t === 'crypto' ? '$' : CUR(a), pdp(a), a.n + ' price chart', a.m === 'Crypto' ? null : a.m === 'TR' ? 'TR' : a.m, opts);
const paintChart = () => { if (!CH || !$('chartSvg')) return; const ys = CH.gen(CH.r); CH.ys = ys; CH.i = null; const n = ys.length, W = 400, PH = CH.vol ? 160 : 196;
  const up = ys[n - 1] >= ys[0]; const base = CH.r === '1D' ? ys[0] : null; let lo = Math.min(...ys), hi = Math.max(...ys); const hiI = ys.indexOf(hi), loI = ys.indexOf(lo);
  if (base != null) { lo = Math.min(lo, base); hi = Math.max(hi, base); } const pad = (hi - lo) * .1 || 1;
  const y = v => +(PH - 8 - (v - lo + pad) / (hi - lo + 2 * pad) * (PH - 22)).toFixed(1), x = i => +(i * W / (n - 1)).toFixed(1); CH.y = y; CH.x = x;
  const r2 = rng(hash(CH.key + CH.r + 'v')); let g = '';
  if (CH.vol) for (let i = 0; i < n; i++) { const h = 3 + r2() * 30; g += `<rect x="${(i * W / n).toFixed(1)}" width="${(W / n * .6).toFixed(1)}" y="${(200 - h).toFixed(1)}" height="${h.toFixed(1)}" fill="var(--tile2)"/>`; }
  if (base != null) g += `<line x1="0" x2="${W}" y1="${y(base)}" y2="${y(base)}" stroke="var(--mute)" stroke-width="1" stroke-dasharray="2 4"/>`;
  if (CH.candles) { const k = 32, w = W / k; for (let j = 0; j < k; j++) { const o = ys[j * 2], c = ys[Math.min(j * 2 + 1, n - 1)]; const hh = Math.max(o, c) * (1 + r2() * .003), ll = Math.min(o, c) * (1 - r2() * .003); const col = c >= o ? 'positive' : 'alert'; const cx = (j * w + w / 2).toFixed(1);
      g += `<line x1="${cx}" x2="${cx}" y1="${y(Math.min(hh, hi + pad))}" y2="${y(Math.max(ll, lo - pad))}" stroke="var(--${col})" stroke-width="1"/><rect x="${(j * w + w * .2).toFixed(1)}" width="${(w * .6).toFixed(1)}" y="${Math.min(y(o), y(c))}" height="${Math.max(1.5, Math.abs(y(o) - y(c))).toFixed(1)}" fill="var(--${col})"/>`; } }
  else g += `<path d="${ys.map((v, i) => (i ? 'L' : 'M') + x(i) + ' ' + y(v)).join('')}" fill="none" stroke="var(--${up ? 'positive' : 'alert'})" stroke-width="2" stroke-linejoin="round"/>`;
  g += `<line x1="${x(hiI)}" x2="${x(hiI)}" y1="${y(hi) - 0}" y2="${y(ys[hiI]) - 6}" stroke="var(--mute)"/><line id="cur" x1="-10" x2="-10" y1="0" y2="200" stroke="var(--mute)" stroke-width="1"/><circle id="dot" r="4" cx="${x(n - 1)}" cy="${y(ys[n - 1])}" fill="var(--ink)"/>`;
  $('chartSvg').innerHTML = g;
  const place = (el, i, v, above) => { el.textContent = (above ? 'High ' : 'Low ') + fmtv(v); el.style.left = Math.min(82, Math.max(18, i / (n - 1) * 100)) + '%'; el.style.top = (above ? y(v) - 20 : y(v) + 4) + 'px'; };
  place($('cHi'), hiI, ys[hiI], true); place($('cLo'), loI, ys[loI], false);
  CH.r === '1D' ? $('cFrom').textContent = tickLabel(0) : $('cFrom').textContent = tickLabel(0);
  const chg = (ys[n - 1] / ys[0] - 1) * 100; const rl = RANGES.find(q => q[0] === CH.r)[1]; const box = $('chart');
  box.setAttribute('aria-label', `${CH.label}, past ${rl}: from ${fmtv(ys[0])} to ${fmtv(ys[n - 1])}, ${pct(chg)}. High ${fmtv(ys[hiI])}, low ${fmtv(ys[loI])}. Use the arrow keys to read each point.`);
  box.setAttribute('aria-valuenow', n - 1); box.setAttribute('aria-valuetext', `${tickLabel(n - 1)}: ${fmtv(ys[n - 1])}`);
  setHead(ys[n - 1], chg, 'Past ' + rl); document.querySelectorAll('[data-range]').forEach(b => b.setAttribute('aria-pressed', b.dataset.range === CH.r)); };
const setHead = (v, chg, when) => { const p = $('pxNow'), c = $('pxChg'); if (!p) return;
  p.textContent = fmtv(v);
  const abs = CH.key === '__pf' ? (S.hide ? '' : (S.ccy === '₺' ? smoney(v - v / (1 + chg / 100), '₺') : smoney((v - v / (1 + chg / 100)) / FX.USD, '$')) + ' ') : smoney(v - v / (1 + chg / 100), CH.cur) + ' ';
  c.className = 'chg ' + cls(chg); c.innerHTML = `${abs}(${pct(chg)}) <span class="mute">${when}</span>`; };
const selectPoint = i => { const n = CH.ys.length; i = Math.max(0, Math.min(n - 1, i)); CH.i = i; const cx = CH.x(i);
  $('cur').setAttribute('x1', cx); $('cur').setAttribute('x2', cx); $('dot').setAttribute('cx', cx); $('dot').setAttribute('cy', CH.y(CH.ys[i]));
  const box = $('chart'); box.setAttribute('aria-valuenow', i); box.setAttribute('aria-valuetext', `${tickLabel(i)}: ${fmtv(CH.ys[i])}`);
  setHead(CH.ys[i], (CH.ys[i] / CH.ys[0] - 1) * 100, tickLabel(i)); };
const bindChart = () => { const box = $('chart'); if (!box) return; paintChart();
  const at = e => { const r = box.getBoundingClientRect(); return Math.round((e.clientX - r.left) / r.width * (CH.ys.length - 1)); };
  box.addEventListener('pointermove', e => selectPoint(at(e))); box.addEventListener('pointerdown', e => selectPoint(at(e)));
  box.addEventListener('pointerleave', () => { if (document.activeElement !== box) paintChart(); });
  box.addEventListener('blur', paintChart);
  box.addEventListener('keydown', e => { const n = CH.ys.length, i = CH.i ?? n - 1; const step = e.shiftKey ? 8 : 1;
    const k = {ArrowLeft:i - step, ArrowDown:i - step, ArrowRight:i + step, ArrowUp:i + step, Home:0, End:n - 1, PageUp:i + 8, PageDown:i - 8}[e.key];
    if (k != null) { e.preventDefault(); selectPoint(k); } else if (e.key === 'Escape') paintChart(); }); };

/* ───────── screens ───────── */
const R = {};

/* Portfolio (tab) */
const CLS = [['us', 'US shares'], ['eu', 'Europe'], ['bist', 'Borsa Istanbul'], ['fund', 'Funds'], ['opt', 'Options'], ['fut', 'Futures'], ['crypto', 'Crypto'], ['cash', 'Cash']];
const CLS_COL = {us:'ink', eu:'panel-line', bist:'mute', fund:'finance-mute', opt:'positive', fut:'alert', crypto:'tile2', cash:'line'};
const classOf = a => a.t === 'crypto' ? 'crypto' : a.t === 'fund' ? 'fund' : a.m === 'US' ? 'us' : a.m === 'EU' ? 'eu' : 'bist';
const allocation = () => { const v = Object.fromEntries(CLS.map(([k]) => [k, 0]));
  for (const [k, p] of POS()) { const a = A[k]; v[classOf(a)] += p.q * a.p * TRYRATE(a); }
  for (const o of S.opts) v.opt += optFromKey(o.k).mid * 100 * o.q * FX.USD;
  for (const f of S.futs) { const a = A[f.s]; v.fut += f.m + (a.p - f.c) * a.mult * f.q * (f.side === 'long' ? 1 : -1); }
  v.cash = cashTRYtotal(); const tot = Object.values(v).reduce((x, y) => x + y, 0) || 1;
  return CLS.filter(([k]) => v[k] > 0.5).map(([k, l]) => ({k, l, v:v[k], p:v[k] / tot * 100})); };
const prow = ({a, p}) => { const c = CUR(a); const v = p.q * a.p, gl = (a.p - p.c) * p.q, glp = (a.p / p.c - 1) * 100; const unit = a.t === 'crypto' ? a.s : a.t === 'fund' ? 'units' : 'shares';
  return `<button type="button" class="row" data-go="${a.t === 'crypto' ? 'coin' : 'stock'}/${a.s}">${tkb(a)}<span class="main"><b>${esc(a.n)}</b><small>${qfmt(p.q)} ${unit} · <span data-px="${a.s}">${price(a)}</span></small></span><span class="val"><b data-pv="${a.s}" data-q="${p.q}">${dmoney(v, c)}</b><small class="${cls(gl)}">${S.hide ? '' : dsmoney(gl, c) + ' · '}${pct(glp)}</small></span></button>`; };
const optRow = o => { const c = optFromKey(o.k); const v = c.mid * 100 * o.q, gl = (c.mid - o.c) * 100 * o.q;
  return `<button type="button" class="row" data-go="contract/${o.k.replaceAll('|', '/')}"><span class="tk" aria-hidden="true">${esc(c.s)}</span><span class="main"><b>${esc(c.s)} $${c.K}${c.legs.length > 1 ? '/' + c.legs[1].K : ''} ${c.call ? 'call' : 'put'}${c.legs.length > 1 ? ' spread' : ''}</b><small>${o.q} contract · ${EXP[c.e][0]} · ${c.days} days left</small></span><span class="val"><b>${dmoney(v, '$')}</b><small class="${cls(gl)}">${S.hide ? '' : dsmoney(gl, '$') + ' · '}${pct((c.mid / o.c - 1) * 100)}</small></span></button>`; };
const futRow = f => { const a = A[f.s]; const pl = (a.p - f.c) * a.mult * f.q * (f.side === 'long' ? 1 : -1);
  return `<button type="button" class="row" data-go="future/${a.s}">${tkb(a)}<span class="main"><b>${esc(a.n)}</b><small>${f.q} ${f.side} · margin ${money(f.m, '₺')}</small></span><span class="val"><b class="${cls(pl)}">${S.hide ? '•••' : smoney(toDisp(pl, '₺'), S.ccy)}</b><small>Settles daily</small></span></button>`; };
const cashRows = () => `<div class="list">${[['Dollar cash', S.cashUSD, '$', 'Buying power for US shares and options'], ['Lira cash', S.cashTRY, '₺', S.interest ? 'Earning about 38% a year, variable' : 'Not earning interest'], ['Euro cash', S.cashEUR, '€', 'For European shares']].map(([l, v, c, d]) => `<div class="row"><span class="tk" aria-hidden="true">${c}</span><span class="main"><b>${l}</b><small>${d}</small></span><span class="val"><b>${S.hide ? '•••' : money(v, c)}</b>${c !== S.ccy && !S.hide ? `<small>${dmoney(v, c)}</small>` : ''}</span></div>`).join('')}</div>
  <div class="dock2"><button type="button" class="btn quiet" data-go="deposit">Convert</button><button type="button" class="btn primary" data-go="deposit">Add money</button></div>`;
/* the way to the other app, with the risk line every crypto entry point carries */
const cryptoLink = () => { const v = Object.entries(S.pos).filter(([k]) => isC(k)).reduce((x, [k, p]) => x + p.q * A[k].p, 0);
  return `<div class="sh"><h2>Crypto</h2></div><div class="list"><a class="row" href="/crypto/"><img class="appicon" src="/img/apps/crypto.svg" alt="" width="40" height="40"><span class="main"><b>Open SwipeCrypto</b><small>${v ? 'Your coins, ' + dmoney(v, '$') : 'Coins have their own app'}</small></span></a></div>${riskLine(CRYPTO_RISK)}`; };
const homeNew = () => top('Portfolio', `<button class="ic" type="button" data-go="search" aria-label="Search">${ico(I.search)}</button>`) + `<div class="pad"><div class="card panelcard" style="margin-top:16px"><small>Get started</small><b>Open your investment account</b><small class="d">US, European and Borsa Istanbul shares, funds and options. About 4 minutes: tax form, agreements and a short risk profile.</small><button type="button" class="btn full oncit" data-go="open" style="margin-top:14px">Open account</button></div>
  <div class="sh"><h2>What you can do</h2></div><div class="list">${[[I.chart, 'Shares from $1', 'Fractions of US and European shares; whole shares on Borsa Istanbul'], [I.repeat, 'Invest on a schedule', 'Weekly or monthly, from your lira or dollar cash'], [I.round, 'Round-ups', 'Invest the change from every swipe order']].map(([i, t, d]) => `<div class="row"><span class="tk" aria-hidden="true">${ico(i)}</span><span class="main"><b>${t}</b><small>${d}</small></span></div>`).join('')}</div>
  <div class="sh"><h2>Watchlist</h2></div><div class="list">${WL().map(s => assetRow(A[s])).join('')}</div>${cryptoLink()}</div>${note()}`;
const PTABS = [['all', 'All'], ['stocks', 'Shares'], ['opt', 'Options'], ['fund', 'Funds'], ['cash', 'Cash']];
R.home = () => { if (!S.opened) return homeNew(); const t = totals(); const pf = POS().map(([k, p]) => ({a:A[k], p}));
  const grp = f => pf.filter(x => f(x.a)); const al = allocation(); const tab = S.ptab === 'crypto' ? 'all' : S.ptab;
  const sec = (title, rows, status) => rows ? `<div class="sh"><h2>${title}</h2>${status || ''}</div><div class="list">${rows}</div>` : '';
  let hold = '';
  if (tab === 'all' || tab === 'stocks') hold += sec('US shares and ETFs', grp(a => a.m === 'US').map(prow).join(''), statusEl('US')) + sec('Europe', grp(a => a.m === 'EU').map(prow).join(''), statusEl('EU')) + sec('Borsa Istanbul', grp(a => a.m === 'BIST').map(prow).join(''), statusEl('BIST'));
  if (tab === 'all' || tab === 'opt') hold += sec('Options', S.opts.map(optRow).join('') || (tab === 'opt' ? '<p class="empty">No open options.</p>' : ''), `<button class="more" type="button" data-go="chain/NVDA">Trade</button>`) + sec('Futures', S.futs.map(futRow).join(''));
  if (tab === 'all' || tab === 'fund') hold += sec('Funds', grp(a => a.t === 'fund').map(prow).join('') || (tab === 'fund' ? '<p class="empty">No funds yet.</p>' : ''));
  if (tab === 'cash') hold += `<div class="sh"><h2>Cash</h2></div>` + cashRows();
  const wl = WL();
  return top('Portfolio', `<button class="ic" type="button" data-go="search" aria-label="Search">${ico(I.search)}</button>`) +
  `<div class="ph"><div class="k"><span class="kv1">Total value <button type="button" class="eye" data-hide aria-pressed="${S.hide}" aria-label="${S.hide ? 'Show values' : 'Hide values'}">${ico(S.hide ? '<path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 6.6C3.7 8.4 2 12 2 12s3.5 6 10 6c1.8 0 3.3-.4 4.6-1"/>' : '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>')}</button></span><span class="seg" style="padding:2px" role="group" aria-label="Show values in"><button type="button" data-ccy="₺" aria-pressed="${S.ccy === '₺'}" aria-label="Lira" style="min-width:44px">₺</button><button type="button" data-ccy="$" aria-pressed="${S.ccy === '$'}" aria-label="Dollars" style="min-width:44px">$</button></span></div>
  <p class="big" id="pxNow" aria-live="off">${showTotal(t.total)}</p><p class="chg" id="pxChg"></p>
  <p class="meta">${updEl()}<span>Buying power ${S.hide ? '•••' : money(S.cashUSD, '$')}</span></p></div>` +
  chartBlock('__pf', pfSeries, S.ccy, 2, 'Portfolio value chart', null) +
  `<div class="pad"><div class="alloc" role="img" aria-label="Allocation: ${al.map(x => `${x.l} ${x.p.toFixed(0)}%`).join(', ')}">${al.map(x => `<i style="flex:${x.p.toFixed(2)};background:var(--${CLS_COL[x.k]})"></i>`).join('')}</div>
  <ul class="legend" aria-hidden="true">${al.map(x => `<li><i style="background:var(--${CLS_COL[x.k]})"></i>${x.l} <b>${x.p.toFixed(0)}%</b></li>`).join('')}</ul>
  <div class="chips" role="group" aria-label="Holdings" style="margin-top:16px">${PTABS.map(([k, l]) => `<button type="button" class="chip" data-ptab="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div>
  ${hold}
  <div class="tiles" style="margin-top:24px">
    <button class="qa hi" type="button" data-go="deposit"><span class="bx">${ico(I.plus, 2)}</span>Add money</button>
    <button class="qa" type="button" data-go="returns"><span class="bx">${ico(I.chart)}</span>Returns</button>
    <button class="qa" type="button" data-go="recurring/SPY"><span class="bx">${ico(I.repeat)}</span>Recurring</button>
    <button class="qa" type="button" data-go="calendar"><span class="bx">${ico(I.cal)}</span>Calendar</button></div>
  <div style="margin-top:20px">${guideCard()}</div>
  <div class="sh"><h2>Watchlist</h2><button class="more" type="button" data-go="watchlists">Edit</button></div>
  <div class="chips" role="group" aria-label="Watchlist">${Object.keys(S.watchlists).map(n => `<button type="button" class="chip" data-wl="${esc(n)}" aria-pressed="${S.wl === n}">${esc(n)}<small>${S.watchlists[n].length}</small></button>`).join('')}</div>
  <div class="list" style="margin-top:8px">${wl.map(s => assetRow(A[s])).join('') || '<p class="empty">This list is empty. Add from any stock or fund with the star.</p>'}</div>
  ${cryptoLink()}
  <div class="sh"><h2>Grow with swipe</h2></div>
  <button type="button" class="card panelcard" data-go="roundups"><small>New in swipe</small><b>Invest the change from every order</b><small class="d">Round up express, food and ride payments to the next ₺10 and invest the difference. Your ${S.points.toLocaleString('en-US')} points can buy fractional shares too.</small><span class="cta">Set up round-ups</span></button>
  </div>${note()}`; };

const guideCard = () => `<button type="button" class="card" data-go="guide"><small>Market guide · generated summary</small><b>Chip stocks lead, lira steady</b><small class="d">US tech gained on data-centre demand; Borsa Istanbul rose on bank earnings. Tap for sources.</small></button>`;

/* Markets (tab) */
let MSEG = 'US', MOVE = 'gain';
R.markets = () => { const segs = [['US','US'],['BIST','Borsa Istanbul'],['EU','Europe'],['TR','Funds'],['VIOP','Futures']];
  const inSeg = Object.values(A).filter(a => a.m === MSEG);
  const movers = [...inSeg].sort((x, y) => MOVE === 'gain' ? y.ch - x.ch : x.ch - y.ch).slice(0, 5);
  return top('Markets') + `<div class="pad"><button type="button" class="btn secondary full" data-go="search" style="justify-content:flex-start;color:var(--mute);font-weight:400;margin:12px 0 16px">${ico(I.search)}Search stocks and funds</button>
  <div class="idx" role="list" aria-label="Market indices">${INDICES.map(([n, v, c]) => `<div role="listitem"><small>${n}</small><b>${v}</b><span class="${cls(c)}">${pct(c)}</span></div>`).join('')}</div>
  <div style="margin-top:20px" class="chips" role="group" aria-label="Market">${segs.map(([k, l]) => `<button type="button" class="chip" data-seg="${k}" aria-pressed="${k === MSEG}">${l}</button>`).join('')}</div>
  <p class="meta" style="margin:10px 0 0">${statusEl(MSEG)}${updEl()}</p>
  ${MSEG === 'VIOP' ? riskBanner('Futures use leverage: a small price move can cost more than the margin you put up.') : ''}${MSEG === 'TR' ? riskBanner('Fund prices go down as well as up. Past returns do not predict future returns.') : ''}
  <div class="sh"><h2>${MSEG === 'TR' || MSEG === 'VIOP' ? 'All' : 'Top movers today'}</h2>${MSEG === 'TR' || MSEG === 'VIOP' ? '' : `<span class="seg" role="group" aria-label="Movers" style="padding:2px"><button type="button" data-move="gain" aria-pressed="${MOVE === 'gain'}" style="padding:0 10px">Gainers</button><button type="button" data-move="loss" aria-pressed="${MOVE === 'loss'}" style="padding:0 10px">Losers</button></span>`}</div>
  <div class="list">${(MSEG === 'TR' || MSEG === 'VIOP' ? inSeg : movers).map(a => assetRow(a, a.t === 'fund' ? `Risk ${a.sri} of 7 · fee ${a.fee} a year` : undefined)).join('')}</div>
  <div class="sh"><h2>Lists</h2></div><div class="list">${LISTS.map(l => `<button type="button" class="row" data-go="list/${l.id}"><span class="tk" aria-hidden="true">${ico(I.list)}</span><span class="main"><b>${l.n}</b><small>${l.d}</small></span><span class="val mute">${l.s.length}</span></button>`).join('')}</div>
  <div class="sh"><h2>Coming up</h2><button class="more" type="button" data-go="calendar">Calendar</button></div>
  <div class="list"><button type="button" class="row" data-go="ipo/ENRJ"><span class="tk" aria-hidden="true">${ico(I.spark)}</span><span class="main"><b>Public offering: Anadolu Clean Energy</b><small>Requests 21–23 December · ₺38.00 a share</small></span></button>
  <button type="button" class="row" data-go="calendar"><span class="tk" aria-hidden="true">${ico(I.cal)}</span><span class="main"><b>US inflation data</b><small>Tuesday 16:30 · consumer prices, November</small></span></button></div>
  <button type="button" class="card" style="margin-top:20px" data-msg="swipe Pro for desktop is opening on your computer"><small>Desktop</small><b>swipe Pro on your computer</b><small class="d">Multi-chart layouts, indicators and trading from the chart. Same account, free.</small></button></div>${note()}`; };
const LISTS = [
  {id:'popular', n:'Most held on swipe', d:'What swipe investors hold most', s:['NVDA','AAPL','TSLA','SPY','THYAO']},
  {id:'dividend', n:'Dividend payers', d:'Companies that pay a regular dividend', s:['KO','MSFT','AAPL','BIMAS']},
  {id:'index', n:'Index funds', d:'Spread one trade across many companies', s:['SPY','QQQ','SWT']},
  {id:'chips', n:'Chips and AI', d:'Companies that design or make chips', s:['NVDA','ASML','MSFT']},
  {id:'earnings', n:'Earnings this month', d:'Results expected before February', s:['AAPL','MSFT','TSLA','SAP','ASML']}
];
R.list = id => { const l = LISTS.find(x => x.id === id) || LISTS[0];
  return bar(l.n) + `<div class="pad"><p class="body" style="margin-top:16px">${l.d}. A list is a starting point for research, not a recommendation.</p><div class="list">${l.s.map(s => assetRow(A[s])).join('')}</div></div>${note()}`; };

/* Search */
let Q = '';
R.search = () => bar('Search') + `<div class="pad" style="padding-top:16px"><div class="field"><label for="q">Name or ticker</label><input id="q" class="inp" type="search" autocomplete="off" value="${esc(Q)}" placeholder="For example ${CX ? 'Solana or ETH' : 'Apple or THYAO'}"></div><div class="list" id="res"></div><div id="resRisk"></div></div>${note()}`;
const paintSearch = () => { const q = Q.trim().toLowerCase(); const hits = Object.values(A).filter(a => (a.t === 'crypto') === CX).filter(a => !q || a.s.toLowerCase().includes(q) || a.n.toLowerCase().includes(q)).slice(0, q ? 20 : 8);
  $('res').innerHTML = hits.length ? hits.map(a => assetRow(a, esc(a.s + ' · ' + KIND[a.t] + ' · ' + (a.x || a.m)), false)).join('') : `<p class="empty">Nothing found for “${esc(Q)}”.</p>`;
  $('resRisk').innerHTML = hits.some(a => a.t === 'crypto') ? riskLine(CRYPTO_RISK) : ''; };

/* Asset detail (stock, ETF, fund) */
R.stock = s => { const a = A[s] || A.NVDA; const c = CUR(a); const p = S.pos[a.s]; const w = WL().includes(a.s); const isF = a.t === 'fund';
  const an = a.an ? a.an.reduce((x, y) => x + y, 0) : 0;
  return bar(`${esc(a.n)} <span class="tick2">${esc(a.s)}</span>`, `<button class="ic" type="button" data-watch="${a.s}" aria-pressed="${w}" aria-label="${w ? 'Remove from “' + esc(wlName()) + '”' : 'Add to “' + esc(wlName()) + '”'}">${ico(I.star)}</button><button class="ic" type="button" data-go="alert/${a.s}" aria-label="Set a price alert">${ico(I.bell)}</button><button class="ic" type="button" data-msg="Share link copied" aria-label="Share">${ico(I.share)}</button>`) +
  (halted(a) ? riskBanner('Trading in Tesla is halted by the exchange while news is released. New orders wait until trading resumes.', true).replace('class="risk sticky"', 'class="risk sticky strong"') : '') +
  `<div class="ph"><div class="k"><span>${esc(a.s)} · ${esc(a.x || 'Fund')}</span>${isF ? '' : `<span class="seg" role="group" aria-label="Chart type" style="padding:2px"><button type="button" data-ctype="line" aria-pressed="${S.ctype !== 'candles'}" style="padding:0 10px">Line</button><button type="button" data-ctype="candles" aria-pressed="${S.ctype === 'candles'}" style="padding:0 10px">Candles</button></span>`}</div><p class="big" id="pxNow">${price(a)}</p><p class="chg" id="pxChg"></p><p class="meta">${statusEl(a.m)}${updEl()}</p></div>` +
  assetChart(a, {vol:!isF, candles:!isF && S.ctype === 'candles'}) +
  `<div class="pad">${p ? `<div class="sh"><h2>Your position</h2></div><dl class="kv"><div><dt>${isF ? 'Units' : 'Shares'}</dt><dd>${qfmt(p.q)}</dd></div><div><dt>Market value</dt><dd>${money(p.q * a.p, c)}</dd></div><div><dt>Average cost</dt><dd>${money(p.c, c, pdp(a))}</dd></div><div><dt>Total return</dt><dd class="${cls(a.p - p.c)}">${smoney((a.p - p.c) * p.q, c)} (${pct((a.p / p.c - 1) * 100)})</dd></div>${c !== '₺' ? `<div><dt>Value in lira</dt><dd>${money(p.q * a.p * TRYRATE(a), '₺')}</dd></div>` : ''}</dl>` : ''}
  ${a.opt ? `<button type="button" class="card" style="margin-top:20px" data-go="chain/${a.s}"><small>Options</small><b>Trade ${esc(a.s)} options</b><small class="d">${S.lvl ? LEVELS[S.lvl] + '.' : 'Needs approval first. Options can lose their whole value.'}</small></button>` : ''}
  ${isF ? `<div class="sh"><h2>Fund facts</h2></div><dl class="kv"><div><dt>Risk score</dt><dd>${a.sri} of 7</dd></div><div><dt>Yearly fee</dt><dd>${a.fee}</dd></div><div><dt>Order cut-off</dt><dd>${a.cut} on weekdays</dd></div><div><dt>Money back after selling</dt><dd>${a.set}</dd></div><div><dt>Size</dt><dd>${a.cap}</dd></div></dl>
  <div style="margin-top:12px" class="bar2" role="img" aria-label="Risk score ${a.sri} of 7">${Array.from({length:7}, (_, i) => `<i style="flex:1;margin-right:2px;${i < a.sri ? '' : 'background:var(--tile2)'}"></i>`).join('')}</div>` : `
  <div class="sh"><h2>About</h2></div><p class="body" style="color:var(--ink)">${esc(a.about)}</p>
  <div class="grid2"><dl class="kv"><div><dt>Market cap</dt><dd>${a.cap}</dd></div><div><dt>P/E ratio</dt><dd>${a.pe}</dd></div><div><dt>Dividend yield</dt><dd>${a.dy}</dd></div></dl><dl class="kv"><div><dt>52-week low</dt><dd>${money(a.lo, c)}</dd></div><div><dt>52-week high</dt><dd>${money(a.hi, c)}</dd></div><div><dt>Volume</dt><dd>${a.vol}</dd></div></dl></div>`}
  ${a.ter ? `<dl class="kv" style="border-top:0"><div><dt>Yearly fund fee</dt><dd>${a.ter}</dd></div><div><dt>Sector</dt><dd>${esc(a.sec)}</dd></div></dl>` : ''}
  ${isF ? `<div class="sh"><h2>About</h2></div><p class="body" style="color:var(--ink)">${esc(a.about)}</p>` : ''}
  ${a.an ? `<div class="sh"><h2>Analyst ratings</h2><span class="status">${an} analysts</span></div>
  ${[['Buy', a.an[0], 'p'], ['Hold', a.an[1], ''], ['Sell', a.an[2], 'n']].map(([l, n, k]) => `<div class="anrow"><span>${l}</span><span class="bar2" role="img" aria-label="${l}: ${Math.round(n / an * 100)}%"><i class="${k}" style="width:${n / an * 100}%"></i></span><span class="num" style="text-align:right">${Math.round(n / an * 100)}%</span></div>`).join('')}
  <dl class="kv" style="margin-top:8px"><div><dt>Average 12-month price target</dt><dd>${money(a.tg, c)} <span class="${cls(a.tg - a.p)}">(${pct((a.tg / a.p - 1) * 100)})</span></dd></div><div><dt>Next earnings</dt><dd>${a.earn}</dd></div></dl>
  <p class="body" style="margin-top:8px;font-size:12px">Analyst views are opinions from third parties, collected by our data provider. They are not swipe advice.</p>` : ''}
  ${a.div ? `<div class="sh"><h2>Dividends</h2></div><dl class="kv"><div><dt>Next payment</dt><dd>${a.div.next}</dd></div><div><dt>Amount a share</dt><dd>${money(a.div.amt, c, 3)}</dd></div><div><dt>Frequency</dt><dd>${a.div.f}</dd></div><div><dt>Last four</dt><dd>${a.div.hist.map(x => money(x, c, 2)).join(' · ')}</dd></div><div><dt>Reinvest automatically</dt><dd>${S.drip ? 'On' : 'Off'}</dd></div></dl>${c === '$' ? '<p class="body" style="margin-top:8px;font-size:12px">US dividends to Turkish residents usually have 20% US tax withheld before payment.</p>' : ''}` : ''}
  ${!isF ? `<div class="sh"><h2>News</h2><span class="status">Market guide</span></div><div class="ai"><small class="mute" style="font-size:12px">Generated summary of today\u2019s news. It can contain mistakes and is not advice.</small><ul><li>${esc(a.n)} moved ${pct(a.ch)} today, ${Math.abs(a.ch) > 1.5 ? 'more than its usual daily range' : 'within its usual daily range'}.</li><li>Next scheduled event: earnings on ${a.earn || 'to be announced'}.</li></ul><p class="src">Sources: company filings, ${a.m === 'BIST' ? 'KAP disclosures' : 'exchange data'}, newswires.</p></div>` : ''}
  <div class="sh"><h2>More</h2></div><div class="list">
  <button type="button" class="row" data-go="compare/${a.s}"><span class="tk" aria-hidden="true">${ico(I.chart)}</span><span class="main"><b>Compare</b><small>Against an index or another stock</small></span></button>
  <button type="button" class="row" data-go="recurring/${a.s}"><span class="tk" aria-hidden="true">${ico(I.repeat)}</span><span class="main"><b>Invest on a schedule</b><small>Weekly or monthly, from ${c === '$' ? '$5' : '₺100'}</small></span></button></div>
  </div>${note()}` + `<div class="dock">${a.opt ? `<button class="btn quiet" type="button" data-go="chain/${a.s}">Options</button>` : ''}${p ? `<button class="btn secondary" type="button" data-go="order/${a.s}/sell">Sell</button>` : ''}<button class="btn primary" type="button" data-go="order/${a.s}/buy">Buy</button></div>`; };

/* Crypto detail */
R.coin = s => { const a = A[s] || A.BTC; const p = S.pos[a.s]; const w = WL().includes(a.s);
  return bar(esc(a.n), `<button class="ic" type="button" data-watch="${a.s}" aria-pressed="${w}" aria-label="${w ? 'Remove from “' + esc(wlName()) + '”' : 'Add to “' + esc(wlName()) + '”'}">${ico(I.star)}</button><button class="ic" type="button" data-go="alert/${a.s}" aria-label="Set a price alert">${ico(I.bell)}</button>`) +
  riskBanner(CRYPTO_RISK, true) +
  `<div class="ph"><div class="k"><span>${a.s} · SwipeCrypto</span></div><p class="big" id="pxNow">${price(a)}</p><p class="chg" id="pxChg"></p><p class="meta">${statusEl('Crypto')}${updEl()}</p></div>` + assetChart(a, {vol:true}) +
  `<div class="pad">${p ? `<div class="sh"><h2>Your ${esc(a.n)}</h2></div><dl class="kv"><div><dt>Amount</dt><dd>${qfmt(p.q)} ${a.s}</dd></div><div><dt>Value</dt><dd>${money(p.q * a.p, '$')}</dd></div><div><dt>Return</dt><dd class="${cls(a.p - p.c)}">${smoney((a.p - p.c) * p.q)} (${pct((a.p / p.c - 1) * 100)})</dd></div></dl>` : ''}
  ${a.stake ? `<button type="button" class="card" style="margin-top:20px" data-go="stake/${a.s}"><small>Staking</small><b>Earn about ${a.stake.toFixed(2)}% a year, paid daily</b><small class="d">The rate changes with the network and is not fixed. Staked coins can take days to unlock.</small></button>` : ''}
  <div class="sh"><h2>About</h2></div><p class="body" style="color:var(--ink)">${esc(a.about)}</p>
  <dl class="kv"><div><dt>Market cap</dt><dd>${a.cap}</dd></div><div><dt>24-hour volume</dt><dd>${a.vol}</dd></div><div><dt>52-week range</dt><dd>${money(a.lo, '$', 0)} to ${money(a.hi, '$', 0)}</dd></div><div><dt>Trading fee</dt><dd>0.50% spread, shown before you buy</dd></div></dl>
  <div class="list" style="margin-top:20px"><button type="button" class="row" data-go="recurring/${a.s}"><span class="tk" aria-hidden="true">${ico(I.repeat)}</span><span class="main"><b>Buy on a schedule</b><small>Spread your buys over time</small></span></button>
  <button type="button" class="row" data-go="convert"><span class="tk" aria-hidden="true">${ico(I.swap)}</span><span class="main"><b>Convert</b><small>Swap ${a.s} for another coin in one step</small></span></button>
  <button type="button" class="row" data-go="receive/${a.s}"><span class="tk" aria-hidden="true">${ico('<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>')}</span><span class="main"><b>Receive</b><small>Your ${a.s} address and QR code</small></span></button>
  ${p ? `<button type="button" class="row" data-go="send/${a.s}"><span class="tk" aria-hidden="true">${ico(I.share)}</span><span class="main"><b>Send</b><small>To your own wallet or another person</small></span></button>` : ''}
  <button type="button" class="row" data-go="whitelist"><span class="tk" aria-hidden="true">${ico(I.shield)}</span><span class="main"><b>Address book</b><small>Saved addresses and send limits</small></span></button></div></div>${note()}` +
  `<div class="dock">${p ? `<button class="btn secondary" type="button" data-go="order/${a.s}/sell">Sell</button>` : ''}<button class="btn primary" type="button" data-go="order/${a.s}/buy">Buy</button></div>`; };

R.stake = s => { const a = A[s] || A.ETH; const p = S.pos[a.s];
  return bar('Stake ' + esc(a.n)) + riskBanner(CRYPTO_RISK, true) + `<div class="pad"><h2 class="h">Earn rewards on ${esc(a.n)}</h2><p class="body">Staking locks coins to help run the ${esc(a.n)} network. Rewards are paid in ${a.s} every day.</p>
  <dl class="kv"><div><dt>Current rate</dt><dd>About ${a.stake.toFixed(2)}% a year, variable</dd></div><div><dt>swipe fee</dt><dd>20% of rewards</dd></div><div><dt>Unlock time</dt><dd>Up to ${a.s === 'ETH' ? '9' : '3'} days</dd></div><div><dt>Available to stake</dt><dd>${p ? qfmt(p.q) : '0'} ${a.s}</dd></div></dl>
  <p class="risk">Rewards can go down or stop, and you can lose staked coins if the network penalises its validators.</p>
  <label class="check"><input type="checkbox" id="stakeAck"><span>I understand that the rate is not fixed and staked coins take time to unlock.</span></label><p class="err" id="stakeErr" hidden>Confirm that you understand before staking.</p></div>${note()}<div class="dock"><button class="btn primary" type="button" id="stakeGo"${p ? '' : ' disabled'}>${p ? 'Stake ' + qfmt(p.q) + ' ' + a.s : 'Buy ' + a.s + ' first'}</button></div>`; };

/* Futures detail + ticket (VİOP) */
let FO = {side:'long', q:1};
R.future = s => { const a = A[s] || A.XU030F; const dp = pdp(a); const notional = a.p * a.mult * FO.q, mg = notional * a.mr;
  return bar(esc(a.s)) + riskBanner('Futures use leverage: a small price move can cost more than the margin you put up.', true) +
  `<div class="ph"><div class="k"><span>${esc(a.n)} · VİOP</span></div><p class="big" id="pxNow">${money(a.p, '₺', dp)}</p><p class="chg" id="pxChg"></p><p class="meta">${statusEl('BIST')}${updEl()}</p></div>` + assetChart(a, {vol:true}) +
  `<div class="pad">${S.lvl ? '' : `<button type="button" class="card" style="margin-top:16px" data-go="approval"><small>Derivatives</small><b>Get approved to trade futures and options</b><small class="d">A short check of your experience and a risk statement. About 3 minutes.</small></button>`}
  <p class="body" style="color:var(--ink);margin-top:16px">${esc(a.about)}</p>
  <div class="field"><span class="lbl" id="fsl">Direction</span><div class="seg" role="group" aria-labelledby="fsl"><button type="button" data-fside="long" aria-pressed="${FO.side === 'long'}">Long, price rises</button><button type="button" data-fside="short" aria-pressed="${FO.side === 'short'}">Short, price falls</button></div></div>
  <div class="field"><span class="lbl" id="fql">Contracts</span><div class="stepper" role="group" aria-labelledby="fql"><button type="button" data-fq="-1" aria-label="One fewer contract">−</button><output aria-live="polite">${FO.q}</output><button type="button" data-fq="1" aria-label="One more contract">+</button></div></div>
  <dl class="kv"><div><dt>Contract value</dt><dd>${money(notional, '₺')}</dd></div><div><dt>Initial margin, ${Math.round(a.mr * 100)}%</dt><dd>${money(mg, '₺')}</dd></div><div><dt>Leverage</dt><dd>${(1 / a.mr).toFixed(1)}×</dd></div><div><dt>A 1% move against you</dt><dd class="loss">−${money(notional * .01, '₺')}</dd></div><div><dt>Commission</dt><dd>${money(Math.max(notional * .0002, 2.5), '₺')}</dd></div><div><dt>Settlement</dt><dd>Daily, in cash</dd></div></dl>
  <p class="risk strong">If losses take your margin below the maintenance level we ask for more money. If you do not add it, we close the position, and you can owe more than you put in.</p>
  <label class="check"><input type="checkbox" id="futAck"${S.futAck ? ' checked' : ''}><span>I understand leverage and that I can lose more than my margin.</span></label><p class="err" id="futErr" hidden></p></div>${note()}
  <div class="dock"><button class="btn primary" type="button" id="futGo">Review ${FO.side} order</button></div>`; };

/* Order ticket */
let O = null;
const TYPES = [['market','Market'],['limit','Limit'],['stop','Stop'],['stoplimit','Stop limit'],['trail','Trailing stop']];
R.order = (s, side) => { const a = A[s] || A.NVDA; const c = CUR(a);
  if (!O || O.s !== a.s || O.side !== side) O = {kind:'asset', s:a.s, side:side === 'sell' ? 'sell' : 'buy', type:'market', mode:a.m === 'BIST' || a.t === 'fund' ? (a.t === 'fund' ? 'amt' : 'qty') : 'amt', amt:'', q:'', lim:'', stop:'', trail:'5', tif:'day', ext:S.ext};
  const frac = a.m === 'US' || a.m === 'EU' || a.t === 'crypto'; const fund = a.t === 'fund'; const types = fund ? TYPES.slice(0, 1) : a.t === 'crypto' ? TYPES.slice(0, 2) : TYPES;
  const pos = S.pos[a.s]; const bp = c === '$' ? S.cashUSD : c === '€' ? S.cashEUR : S.cashTRY;
  const needLim = O.type === 'limit' || O.type === 'stoplimit', needStop = O.type === 'stop' || O.type === 'stoplimit';
  return bar(`${O.side === 'buy' ? 'Buy' : 'Sell'} ${esc(a.s)}`) + (a.t === 'crypto' ? riskBanner(CRYPTO_RISK, true) : '') +
  `<form id="ticket" novalidate class="pad" style="padding-top:16px">
  <div class="seg" role="group" aria-label="Side"><button type="button" data-side="buy" aria-pressed="${O.side === 'buy'}">Buy</button><button type="button" data-side="sell" aria-pressed="${O.side === 'sell'}">Sell</button></div>
  ${halted(a) ? '<p class="risk strong">Trading is halted. Your order will wait and fill only when trading resumes.</p>' : ''}
  <div class="quote"><div><small>Last</small><b data-px="${a.s}">${price(a)}</b></div><div><small>Bid</small><b>${money(bidAsk(a)[0], c, pdp(a))}</b></div><div><small>Ask</small><b>${money(bidAsk(a)[1], c, pdp(a))}</b></div><div><small>Spread</small><b>${(spreadOf(a) * 100).toFixed(2)}%</b></div></div>
  <p class="meta" style="margin:8px 0 0">${statusEl(a.m)}${updEl()}</p>
  ${types.length > 1 ? `<div class="field" style="margin-top:16px"><label for="oType">Order type</label><span class="selw"><select id="oType" class="inp">${types.map(([k, l]) => `<option value="${k}"${O.type === k ? ' selected' : ''}>${l}</option>`).join('')}</select></span><span class="hint" style="margin-top:6px">${({market:'Fills at the best available price now. The price can move before it fills.', limit:'Fills only at your price or better. It may not fill.', stop:'Becomes a market order once the price reaches your stop.', stoplimit:'Becomes a limit order once the price reaches your stop.', trail:'The stop follows the price up by a set percentage and sells if it falls back.'})[O.type]}</span></div>` : ''}
  ${!fund && (frac || a.m === 'BIST') ? `<div class="field" style="margin-top:12px"><span class="lbl" id="oml">${O.side === 'buy' ? 'Buy in' : 'Sell in'}</span><div class="seg" role="group" aria-labelledby="oml">${frac && O.type === 'market' ? `<button type="button" data-mode="amt" aria-pressed="${O.mode === 'amt'}">${c === '$' ? 'Dollars' : c === '€' ? 'Euros' : 'Lira'}</button>` : ''}<button type="button" data-mode="qty" aria-pressed="${O.mode === 'qty' || !(frac && O.type === 'market')}">${a.t === 'crypto' ? a.s : 'Shares'}</button></div></div>` : ''}
  <div class="field" style="margin-top:16px"><label for="oAmt">${O.mode === 'amt' && O.type === 'market' && !(!frac && !fund) ? 'Amount' : a.t === 'crypto' ? 'Amount of ' + a.s : fund ? 'Amount' : 'Number of shares'}</label>
  <div class="amtin">${O.mode === 'amt' && O.type === 'market' && (frac || fund) ? `<span aria-hidden="true">${c}</span>` : ''}<input id="oAmt" inputmode="decimal" autocomplete="off" placeholder="0" value="${esc(O.mode === 'amt' && O.type === 'market' && (frac || fund) ? O.amt : O.q)}" aria-describedby="oAmtErr oAmtHint"></div>
  <div class="chips" role="group" aria-label="Quick amounts" style="margin:10px -20px 0">${quick(a, c, frac || fund).map(([l, v]) => `<button type="button" class="chip" data-quick="${v}">${l}</button>`).join('')}</div>
  <span class="hint" id="oAmtHint" style="margin-top:6px">${O.side === 'buy' ? `Buying power ${money(bp, c)}` : `You have ${pos ? qfmt(pos.q) : 0} ${a.t === 'crypto' ? a.s : fund ? 'units' : 'shares'}`}${a.m === 'BIST' ? ' · whole shares only' : frac ? ' · fractions allowed' : ''}</span><p class="err" id="oAmtErr" hidden></p></div>
  ${needStop || O.type === 'trail' ? `<div class="field"><label for="oStop">${O.type === 'trail' ? 'Trail, percent' : 'Stop price'}</label><input id="oStop" class="inp" inputmode="decimal" autocomplete="off" value="${esc(O.type === 'trail' ? O.trail : O.stop)}" aria-describedby="oStopErr"><p class="err" id="oStopErr" hidden></p></div>` : ''}
  ${needLim ? `<div class="field"><label for="oLim">Limit price</label><input id="oLim" class="inp" inputmode="decimal" autocomplete="off" value="${esc(O.lim)}" placeholder="${nf(a.p)}" aria-describedby="oLimErr"><p class="err" id="oLimErr" hidden></p></div>` : ''}
  ${!fund && a.t !== 'crypto' && O.type !== 'market' ? `<div class="field"><span class="lbl" id="tifl">Good for</span><div class="seg" role="group" aria-labelledby="tifl"><button type="button" data-tif="day" aria-pressed="${O.tif === 'day'}">Today</button><button type="button" data-tif="gtc" aria-pressed="${O.tif === 'gtc'}">Until cancelled, 90 days</button></div></div>` : ''}
  ${a.m === 'US' ? `<button type="button" class="sw" role="switch" data-ext aria-checked="${O.ext}"><span><b>Trade outside regular hours</b><small>24 hours on weekdays; prices can jump and spreads are wider</small></span><span class="tg" aria-hidden="true"></span></button>` : ''}
  ${fund ? `<p class="risk">Orders before ${a.cut} on a weekday get that day\u2019s price, which is set after the market closes. You see the exact units after.</p>` : ''}
  ${S.risk && ((a.t === 'crypto' || a.sri >= 6) && S.risk !== 'Growth') ? `<p class="risk strong">This product is riskier than your ${S.risk.toLowerCase()} risk profile. You can still continue.</p>` : ''}
  <dl class="kv" style="margin-top:16px" id="est"></dl></form>${note()}
  <div class="dock"><button class="btn primary" type="button" id="toReview"${LIVE() ? '' : ' disabled aria-describedby="offWhy"'}>Review order</button>${LIVE() ? '' : '<span class="vh" id="offWhy">Trading is paused while prices are not live</span>'}</div>`; };
const spreadOf = a => a.t === 'crypto' ? .005 : a.m === 'BIST' ? .001 : a.m === 'EU' ? .0008 : .0004;
const bidAsk = a => [a.p * (1 - spreadOf(a) / 2), a.p * (1 + spreadOf(a) / 2)];
const quick = (a, c, money_) => { const amtMode = O.mode === 'amt' && O.type === 'market' && money_;
  if (O.side === 'sell') return [['25%', 'p25'], ['50%', 'p50'], ['All', 'p100']];
  if (amtMode) return (c === '₺' ? [500, 1000, 2500] : [25, 50, 100]).map(v => [c + v.toLocaleString('en-US'), v]).concat([['Max', 'max']]);
  return [1, 5, 10].map(v => [v + (a.t === 'crypto' ? '' : v === 1 ? ' share' : ' shares'), v]).concat([['Max', 'max']]); };
const num = v => { const x = parseFloat(String(v).replace(/,/g, '')); return isFinite(x) ? x : 0; };
const orderCalc = () => { const a = A[O.s], c = CUR(a); const frac = a.m === 'US' || a.m === 'EU' || a.t === 'crypto' || a.t === 'fund';
  const ref = O.type === 'limit' || O.type === 'stoplimit' ? num(O.lim) || a.p : O.type === 'stop' ? num(O.stop) || a.p : a.p;
  let q, amt; if (O.mode === 'amt' && O.type === 'market' && frac) { amt = num(O.amt); q = amt / ref; } else { q = num(O.q); amt = q * ref; }
  const fee = a.t === 'crypto' ? amt * .005 : a.m === 'BIST' ? Math.max(amt * .0004, 0) : a.m === 'EU' ? (amt ? 1 : 0) : 0;
  return {a, c, q, amt, ref, fee, tot:O.side === 'buy' ? amt + fee : amt - fee}; };
const paintEst = () => { const e = $('est'); if (!e) return; const k = orderCalc(); const rows = [
  [k.a.t === 'crypto' ? 'Estimated ' + k.a.s : k.a.t === 'fund' ? 'Estimated units' : 'Estimated shares', k.q ? qfmt(+k.q.toFixed(6)) : '—'],
  [O.type === 'market' ? 'Estimated price' : 'Your price', money(k.ref, k.c, pdp(k.a))],
  [k.a.t === 'crypto' ? 'Spread fee, 0.50%' : 'Commission', money(k.fee, k.c)]];
  if (k.c !== '₺') rows.push(['In lira, at ' + nf(TRYRATE(k.a)), money(k.tot * TRYRATE(k.a), '₺')]);
  e.innerHTML = rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('') + `<div class="tot"><dt>Estimated ${O.side === 'buy' ? 'cost' : 'credit'}</dt><dd>${money(k.tot, k.c)}</dd></div>`; };
const orderErrors = () => { const k = orderCalc(); const a = k.a, errs = {}; const pos = S.pos[a.s]; const bp = k.c === '$' ? S.cashUSD : k.c === '€' ? S.cashEUR : S.cashTRY;
  if (!k.q || k.q <= 0) errs.oAmt = 'Enter an amount.';
  else if (a.m === 'BIST' && Math.abs(k.q - Math.round(k.q)) > 1e-9) errs.oAmt = 'Borsa Istanbul trades whole shares only.';
  else if (O.side === 'buy' && k.tot > bp + 1e-9) errs.oAmt = `That is more than your buying power of ${money(bp, k.c)}. Add money first.`;
  else if (O.side === 'sell' && (!pos || k.q > pos.q + 1e-9)) errs.oAmt = `You have ${pos ? qfmt(pos.q) : 0} to sell.`;
  else if (O.mode === 'amt' && O.type === 'market' && k.amt < (k.c === '₺' ? 10 : 1)) errs.oAmt = `The smallest order is ${k.c}${k.c === '₺' ? '10' : '1'}.`;
  if ((O.type === 'limit' || O.type === 'stoplimit') && !(num(O.lim) > 0)) errs.oLim = 'Enter a limit price.';
  if ((O.type === 'stop' || O.type === 'stoplimit') && !(num(O.stop) > 0)) errs.oStop = 'Enter a stop price.';
  if (O.type === 'stop' && O.side === 'sell' && num(O.stop) >= a.p) errs.oStop = `A sell stop must be below the current price of ${price(a)}.`;
  if (O.type === 'trail' && !(num(O.trail) > 0 && num(O.trail) < 50)) errs.oStop = 'Enter a trail between 1% and 49%.';
  return errs; };

/* Review + placed */
R.review = () => { if (!O) return R.home();
  if (O.kind === 'option') return reviewOption(); if (O.kind === 'future') return reviewFuture();
  const k = orderCalc(); const tl = TYPES.find(t => t[0] === O.type)[1];
  const rows = [['Order', `${O.side === 'buy' ? 'Buy' : 'Sell'} ${esc(k.a.n)}`], ['Type', tl + (O.type === 'trail' ? `, ${num(O.trail)}%` : '')], [k.a.t === 'crypto' ? 'Amount' : 'Quantity', qfmt(+k.q.toFixed(6)) + (k.a.t === 'crypto' ? ' ' + k.a.s : k.a.t === 'fund' ? ' units' : ' shares')],
    [O.type === 'market' ? 'Estimated price' : 'Price', money(k.ref, k.c, pdp(k.a))]];
  if (O.type === 'stop' || O.type === 'stoplimit') rows.push(['Stop', money(num(O.stop), k.c)]);
  if (O.type !== 'market') rows.push(['Good for', O.tif === 'day' ? 'Today' : 'Until cancelled, up to 90 days']);
  if (k.a.m === 'US') rows.push(['Outside regular hours', O.ext ? 'Allowed' : 'No']);
  rows.push([k.a.t === 'crypto' ? 'Spread fee' : 'Commission', money(k.fee, k.c)]);
  if (k.c !== '₺') rows.push(['Exchange rate used for lira', '₺' + nf(TRYRATE(k.a)) + ' per ' + (k.c === '$' ? 'dollar' : 'euro')]);
  const st = marketStatus(k.a.m);
  return bar('Review order') + (k.a.t === 'crypto' ? riskBanner(CRYPTO_RISK, true) : '') + `<div class="pad"><h2 class="h">Check your order</h2><dl class="kv">${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}<div class="tot"><dt>Estimated ${O.side === 'buy' ? 'total' : 'credit'}</dt><dd>${money(k.tot, k.c)}</dd></div></dl>
  ${O.type === 'market' ? `<p class="risk">Market orders fill at the next available price, which can differ from the estimate${st.open ? '' : '. The market is closed, so this order waits for the open'}.</p>` : ''}
  ${k.a.m === 'US' ? '<p class="body" style="margin-top:12px;font-size:12px">US shares are held for you by our US partner broker and are covered by SIPC up to $500,000, including $250,000 for cash. SIPC does not cover falls in value.</p>' : ''}</div>${note()}
  <div class="dock"><button class="btn primary" type="button" id="place"${LIVE() ? '' : ' disabled'}>${O.side === 'buy' ? 'Place buy order' : 'Place sell order'}</button></div>`; };
let LAST = null;
R.placed = () => { if (!LAST) return R.home(); const L = LAST;
  return bar(L.kind === 'rejected' ? 'Order rejected' : 'Order placed') + `<div class="pad done"><span class="tick${L.kind === 'rejected' ? ' bad' : ''}" aria-hidden="true">${L.kind === 'rejected' ? ico('<path d="M6 6l12 12M18 6L6 18"/>', 2.2) : ico(I.check, 2.2)}</span><h2 class="h" style="margin-top:0">${esc(L.title)}</h2><p class="body">${esc(L.sub)}</p><dl class="kv">${L.rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>
  <div class="list" style="margin-top:20px">${L.s && A[L.s].t !== 'future' && L.kind === 'asset' ? `<button type="button" class="row" data-go="recurring/${L.s}"><span class="tk" aria-hidden="true">${ico(I.repeat)}</span><span class="main"><b>Repeat this on a schedule</b><small>Weekly or monthly</small></span></button><button type="button" class="row" data-go="alert/${L.s}"><span class="tk" aria-hidden="true">${ico(I.bell)}</span><span class="main"><b>Set a price alert</b><small>Get told when it moves</small></span></button>` : ''}</div></div>${note()}
  <div class="dock">${L.kind === 'rejected' ? `<button class="btn secondary" type="button" data-go="home">Close</button><button class="btn primary" type="button" data-go="order/${L.s}/buy">Edit order</button>` : `<button class="btn secondary" type="button" data-go="activity">See orders</button><button class="btn primary" type="button" data-go="home">Done</button>`}</div>`; };

/* Options chain */
let OC = {e:1, st:'lc', v:'simple'};
R.chain = s => { const a = A[s] && A[s].opt ? A[s] : A.NVDA; const st = STRATS[OC.st]; const allowed = S.lvl >= st.lvl;
  const strikes = strikesFor(a); const callish = ['lc', 'cc', 'cds'].includes(OC.st);
  const rows = strikes.map(K => { const c = optFromKey(`${a.s}|${OC.e}|${OC.st}|${K}`); const itm = callish ? K < a.p : K > a.p; const credit = ['cc', 'csp', 'pcs'].includes(OC.st);
    const be = OC.st === 'lc' || OC.st === 'cds' ? K + c.mid : OC.st === 'lp' ? K - c.mid : OC.st === 'cc' ? a.p - c.mid : K - c.mid;
    return {K, html:`<button type="button" class="chainrow${itm ? ' itm' : ''}" data-go="contract/${a.s}/${OC.e}/${OC.st}/${K}" aria-label="${esc(a.s)} ${K} ${callish ? 'call' : 'put'}${c.legs.length > 1 ? ' spread' : ''}, ${credit ? 'credit' : 'cost'} ${money(c.mid * 100, '$')} per contract, break-even ${money(be, '$')}"><span><b>$${K}${c.legs.length > 1 ? '/' + c.legs[1].K : ''}</b><small>${itm ? 'In the money' : 'Out of the money'}</small></span><span><b>${money(be, '$')}</b><small>${pct((be / a.p - 1) * 100)}</small></span><span class="pr"><span>${money(c.mid, '$')}</span><small>${credit ? 'credit' : 'cost'} ${money(c.mid * 100, '$', 0)}</small></span></button>`}; });
  const oq = (c, K) => { const r = rng(hash(a.s + OC.e + K + c)); const sp = Math.max(.02, c * .03); return {bid:Math.max(.01, c - sp), ask:c + sp, vol:Math.round(r() * 24000 + 200), oi:Math.round(r() * 80000 + 1500)}; };
  let html = ''; let placed = false;
  if (OC.v === 'both') { const ok = S.lvl >= 2;
    for (const K of strikes) { if (!placed && K > a.p) { html += `<p class="spot">Share price ${price(a)}</p>`; placed = true; }
      const cc = optFromKey(`${a.s}|${OC.e}|lc|${K}`), pp = optFromKey(`${a.s}|${OC.e}|lp|${K}`);
      html += `<div class="both${K < a.p ? ' itmL' : ' itmR'}"><button type="button" data-go="contract/${a.s}/${OC.e}/lc/${K}" aria-label="Buy ${esc(a.s)} ${K} call, ${money(cc.mid, '$')} a share"${ok ? '' : ' disabled'}>${money(cc.mid, '$')}<small>${pct(cc.g.delta * 100).replace('+', '')} delta</small></button><b>$${K}</b><button type="button" data-go="contract/${a.s}/${OC.e}/lp/${K}" aria-label="Buy ${esc(a.s)} ${K} put, ${money(pp.mid, '$')} a share"${ok ? '' : ' disabled'}>${money(pp.mid, '$')}<small>${nf(Math.abs(pp.g.delta * 100))}% delta</small></button></div>`; } }
  else for (const r of rows) { if (!placed && r.K > a.p) { html += `<p class="spot">Share price ${price(a)}</p>`; placed = true; }
    if (OC.v === 'detail') { const c = optFromKey(`${a.s}|${OC.e}|${OC.st}|${r.K}`); const q = oq(c.mid, r.K); r.html = r.html.replace('</button>', `<span class="det">Bid ${money(q.bid, '$')} · Ask ${money(q.ask, '$')} · Volume ${q.vol.toLocaleString('en-US')} · Open interest ${q.oi.toLocaleString('en-US')} · IV ${Math.round(c.iv * 100)}%</span></button>`); }
    html += r.html; }
  return bar(`${esc(a.s)} options`) + riskBanner('Options are complex. You can lose the whole amount you pay, and sellers can lose much more.', true) +
  `<div class="pad" style="padding-top:12px"><p class="body" style="margin:0 0 8px">${esc(a.n)} · ${price(a)} <span class="${cls(a.ch)}">${pct(a.ch)}</span></p>
  <div class="field"><span class="lbl" id="stl">Strategy</span><div class="chips" role="group" aria-labelledby="stl">${Object.entries(STRATS).map(([k, v]) => `<button type="button" class="chip" data-strat="${k}" aria-pressed="${OC.st === k}">${v.n}${S.lvl < v.lvl ? `<small>Level ${v.lvl}</small>` : ''}</button>`).join('')}</div><span class="hint" style="margin-top:6px">${st.d}</span></div>
  <div class="field"><span class="lbl" id="exl">Expires</span><div class="chips" role="group" aria-labelledby="exl">${EXP.map(([l], i) => `<button type="button" class="chip" data-exp="${i}" aria-pressed="${OC.e === i}">${l}<small>${daysTo(i)} days</small></button>`).join('')}</div></div>
  ${allowed || OC.v === 'both' && S.lvl >= 2 ? `<div class="seg" role="group" aria-label="Chain view" style="margin:4px 0 8px"><button type="button" data-ocv="simple" aria-pressed="${OC.v === 'simple' || !OC.v}">Simple</button><button type="button" data-ocv="detail" aria-pressed="${OC.v === 'detail'}">Detailed</button><button type="button" data-ocv="both" aria-pressed="${OC.v === 'both'}">Calls and puts</button></div>
  ${OC.v === 'both' ? '<div class="bothhead" aria-hidden="true"><span>Calls</span><span>Strike</span><span>Puts</span></div>' : '<div class="chainhead" aria-hidden="true"><span>Strike</span><span>Break-even</span><span style="text-align:right">Price per share</span></div>'}${html}<p class="body" style="font-size:12px;margin-top:10px">Prices are mid-points from a model with sample volatility of ${Math.round(IV(a.s) * 100)}%. One contract is 100 shares.</p>`
  : `<div class="card" style="margin-top:8px"><small>${S.lvl ? 'Needs level ' + st.lvl : 'Approval needed'}</small><b>${S.lvl ? 'Your approval does not cover ' + st.n.toLowerCase() : 'Options trading needs approval'}</b><small class="d">${S.lvl ? 'You have ' + LEVELS[S.lvl].toLowerCase() + '. Ask for a higher level if your experience allows it.' : 'Answer a few questions about your experience and read the risk statement. We decide the level you can trade.'}</small></div>
  <button type="button" class="btn primary full" style="margin-top:12px" data-go="approval">${S.lvl ? 'Ask for a higher level' : 'Apply for options trading'}</button>`}</div>${note()}`; };

/* Contract + payoff + ticket */
let CQ = {q:1, lim:null};
R.contract = (s, e, st, K) => { const c = optFromKey(`${s}|${e}|${st}|${K}`); const a = c.a; if (!CQ.k || CQ.k !== c.k) CQ = {k:c.k, q:1, lim:c.mid};
  const credit = ['cc', 'csp', 'pcs'].includes(c.st); const lim = CQ.lim; const S0 = optStats(c, lim, CQ.q);
  const allowed = S.lvl >= STRATS[c.st].lvl; const held = (S.pos[a.s]?.q || 0); const owned = S.opts.find(o => o.k === c.k);
  const W = 400, H = 180, mn = Math.min(...S0.ys), mx = Math.max(...S0.ys.filter(isFinite)), span = (mx - mn) || 1, lo = a.p * .7, hi = a.p * 1.3;
  const pts = S0.xs.map((x, i) => [x, S0.ys[i]]).filter(([x]) => x >= lo && x <= hi); const ymin = Math.min(...pts.map(p => p[1])), ymax = Math.max(...pts.map(p => p[1])); const pad = (ymax - ymin) * .1 || 1;
  const X = x => ((x - lo) / (hi - lo) * W).toFixed(1), Y = y => (H - 10 - (y - ymin + pad) / (ymax - ymin + 2 * pad) * (H - 20)).toFixed(1);
  const path = pts.map(([x, y], i) => (i ? 'L' : 'M') + X(x) + ' ' + Y(y)).join('');
  const svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Profit or loss at expiry for ${CQ.q} contract: maximum loss ${money(S0.min, '$')}, maximum profit ${S0.max === Infinity ? 'unlimited' : money(S0.max, '$')}, break-even ${S0.be.map(b => money(b, '$')).join(' and ')}" style="width:100%;height:180px;display:block">
    <line x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)" stroke-dasharray="2 4"/><line x1="${X(a.p)}" x2="${X(a.p)}" y1="0" y2="${H}" stroke="var(--tile2)"/>
    <path d="${path}" fill="none" stroke="var(--ink)" stroke-width="2"/>${S0.be.filter(b => b > lo && b < hi).map(b => `<circle cx="${X(b)}" cy="${Y(0)}" r="4" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/>`).join('')}</svg>`;
  const legs = c.legs.map(l => `${l.side} ${a.s} $${l.K} ${l.type} at ${money(l.p, '$')}`).join('<br>');
  const fees = FEE * c.legs.length * CQ.q;
  return bar(`${esc(a.s)} $${c.K}${c.legs.length > 1 ? '/' + c.legs[1].K : ''} ${c.call ? 'call' : 'put'}${c.legs.length > 1 ? ' spread' : ''}`) + riskBanner('Options are complex. You can lose the whole amount you pay, and sellers can lose much more.', true) +
  `<div class="pad" style="padding-top:16px"><p class="body" style="margin:0">${STRATS[c.st].n} · expires ${EXP[c.e][0]} · ${c.days} days</p>
  <p class="big" style="margin-top:6px">${money(lim * 100 * CQ.q, '$')}</p><p class="chg mute" style="margin-top:2px">${credit ? 'Credit you receive' : 'Cost'}, before ${money(fees, '$')} in fees</p>
  <div class="sh"><h2>Profit or loss at expiry</h2><span class="status">Share price →</span></div>${svg}
  <div class="grid2" style="font-size:12px;color:var(--mute)"><span>${money(lo, '$', 0)}</span><span style="text-align:right">${money(hi, '$', 0)}</span></div>
  <dl class="kv" style="margin-top:12px"><div><dt>Maximum loss</dt><dd class="loss">${S0.min < -1e7 ? 'Unlimited' : money(S0.min, '$')}</dd></div><div><dt>Maximum profit</dt><dd class="gain">${S0.max === Infinity ? 'Unlimited' : money(S0.max, '$')}</dd></div><div><dt>Break-even at expiry</dt><dd>${S0.be.map(b => money(b, '$')).join(' · ') || '—'}</dd></div>${S0.coll ? `<div><dt>Cash set aside as collateral</dt><dd>${money(S0.coll, '$')}</dd></div>` : ''}${c.st === 'cc' ? `<div><dt>Shares needed</dt><dd>${100 * CQ.q} (you have ${qfmt(held)})</dd></div>` : ''}<div><dt>Legs</dt><dd style="font-weight:400;font-size:13px">${legs}</dd></div></dl>
  <div class="sh"><h2>Order</h2></div>
  <div class="field"><span class="lbl" id="cql">Contracts</span><div class="stepper" role="group" aria-labelledby="cql"><button type="button" data-cq="-1" aria-label="One fewer contract">−</button><output aria-live="polite">${CQ.q}</output><button type="button" data-cq="1" aria-label="One more contract">+</button></div></div>
  <div class="field"><label for="cLim">Limit price per share</label><span class="hint">Mid-point ${money(c.mid, '$')}. You ${credit ? 'receive at least' : 'pay at most'} this.</span><input id="cLim" class="inp" inputmode="decimal" value="${lim.toFixed(2)}" aria-describedby="cLimErr"><p class="err" id="cLimErr" hidden></p></div>
  <details class="card" style="padding:0 16px"><summary style="min-height:48px;display:flex;align-items:center;font-weight:500;cursor:pointer">Greeks and volatility</summary><dl class="kv" style="border-top:1px solid var(--line);margin:0 0 8px">${[['Delta', c.g.delta.toFixed(3)], ['Gamma', c.g.gamma.toFixed(4)], ['Theta, per day', money(c.g.theta * 100, '$')], ['Vega, per 1% vol', money(c.g.vega * 100, '$')], ['Implied volatility', Math.round(c.iv * 100) + '% (sample)']].map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl></details>
  <p class="body" style="font-size:12px;margin-top:12px">At expiry, contracts that are in the money are exercised automatically if you have the cash or shares. If you do not, we sell them in the last hour of trading. Fees: ${money(FEE, '$')} per contract per leg (sample).</p>
  ${owned ? `<p class="risk">You hold ${owned.q} of these at ${money(owned.c, '$')}.</p>` : ''}</div>${note()}
  <div class="dock">${allowed ? `${owned ? `<button class="btn secondary" type="button" id="optClose">Close position</button>` : ''}<button class="btn primary" type="button" id="optReview">Review order</button>` : `<button class="btn primary" type="button" data-go="approval">Apply for level ${STRATS[c.st].lvl}</button>`}</div>`; };
const reviewOption = () => { const c = optFromKey(O.k); const credit = ['cc', 'csp', 'pcs'].includes(c.st); const st = optStats(c, O.lim, O.q); const fees = FEE * c.legs.length * O.q;
  const rows = [['Order', O.close ? 'Close ' + STRATS[c.st].n.toLowerCase().replace(/s$/, '') : STRATS[c.st].n.replace(/s$/, '')], ['Contract', `${c.s} $${c.K}${c.legs.length > 1 ? '/' + c.legs[1].K : ''} ${c.call ? 'call' : 'put'}, ${EXP[c.e][0]}`], ['Contracts', O.q], ['Limit price', money(O.lim, '$') + ' a share'], ['Fees', money(fees, '$')], ['Maximum loss', st.min < -1e7 ? 'Unlimited' : money(st.min, '$')], ['Maximum profit', st.max === Infinity ? 'Unlimited' : money(st.max, '$')], ['Break-even', st.be.map(b => money(b, '$')).join(' · ') || '—']];
  if (st.coll) rows.push(['Collateral held', money(st.coll, '$')]);
  return bar('Review options order') + riskBanner('Options are complex. You can lose the whole amount you pay, and sellers can lose much more.', true) + `<div class="pad"><h2 class="h">Check your order</h2><dl class="kv">${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}<div class="tot"><dt>${credit !== !!O.close ? 'Credit, after fees' : 'Total cost'}</dt><dd>${money(O.lim * 100 * O.q + (credit !== !!O.close ? -fees : fees), '$')}</dd></div></dl>
  <p class="risk">A limit order may not fill. Unfilled orders are cancelled at the end of the day.</p></div>${note()}<div class="dock"><button class="btn primary" type="button" id="place"${LIVE() ? '' : ' disabled'}>Place options order</button></div>`; };
const reviewFuture = () => { const a = A[O.s]; const notional = a.p * a.mult * O.q, mg = notional * a.mr, fee = Math.max(notional * .0002, 2.5);
  const rows = [['Order', `${O.side === 'long' ? 'Long' : 'Short'} ${esc(a.n)}`], ['Contracts', O.q], ['Price', money(a.p, '₺', pdp(a)) + ', market'], ['Contract value', money(notional, '₺')], ['Initial margin held', money(mg, '₺')], ['Commission', money(fee, '₺')]];
  return bar('Review futures order') + riskBanner('Futures use leverage: a small price move can cost more than the margin you put up.', true) + `<div class="pad"><h2 class="h">Check your order</h2><dl class="kv">${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}<div class="tot"><dt>Taken from your lira cash</dt><dd>${money(mg + fee, '₺')}</dd></div></dl></div>${note()}<div class="dock"><button class="btn primary" type="button" id="place"${LIVE() ? '' : ' disabled'}>Place futures order</button></div>`; };

/* Approval (options and futures) */
let AP = {step:0, exp:null, freq:null, ans:{}, ack:false, want:3};
const QUIZ = [
  {q:'You buy a call with a $150 strike. At expiry the share is at $140. What happens?', o:['It expires worthless and you lose what you paid', 'You get your money back', 'You must buy 100 shares at $150'], a:0},
  {q:'You sell a put without owning the cash to buy the shares. What is your risk?', o:['None, you received a premium', 'You may have to buy shares at the strike, far above their price', 'Only the premium'], a:1},
  {q:'How many shares does one standard US option contract cover?', o:['1', '10', '100'], a:2}
];
R.approval = () => { const st = AP.step;
  const opt = (name, val, label, cur) => `<button type="button" class="opt" role="radio" data-ap="${name}" data-v="${val}" aria-checked="${cur === val}"><span class="rd" aria-hidden="true"></span>${label}</button>`;
  let body = '';
  if (st === 0) body = `<h2 class="h">Your experience</h2><p class="body">We use this to decide which strategies you can trade. Answer honestly: it protects you.</p>
    <div class="field"><span class="lbl" id="ex1">How long have you traded options or futures?</span><div role="radiogroup" aria-labelledby="ex1">${[['none','Never'],['lt1','Less than a year'],['1to3','1 to 3 years'],['3p','More than 3 years']].map(([v, l]) => opt('exp', v, l, AP.exp)).join('')}</div></div>
    <div class="field"><span class="lbl" id="ex2">How many trades did you make in the last year?</span><div role="radiogroup" aria-labelledby="ex2">${[['0','None'],['1to10','1 to 10'],['10p','More than 10']].map(([v, l]) => opt('freq', v, l, AP.freq)).join('')}</div></div><p class="err" id="apErr" hidden></p>`;
  if (st === 1) body = `<h2 class="h">Quick check</h2><p class="body">Three questions about how options work. You need all three right.</p>${QUIZ.map((q, i) => `<div class="field"><span class="lbl" id="qz${i}">${i + 1}. ${esc(q.q)}</span><div role="radiogroup" aria-labelledby="qz${i}">${q.o.map((o, j) => opt('q' + i, String(j), esc(o), AP.ans['q' + i])).join('')}</div></div>`).join('')}<p class="err" id="apErr" hidden></p>`;
  if (st === 2) body = `<h2 class="h">Risk statement</h2><div class="card"><b style="font-size:15px">Characteristics and risks of options and futures</b><ul style="margin:8px 0 0;padding-left:18px;font-size:14px"><li>Options can expire worthless; buyers can lose everything they pay.</li><li>Sellers of uncovered options can lose far more than the premium.</li><li>Futures are leveraged and settle daily; you can owe more than your margin.</li><li>Prices move fast outside regular hours and around company news.</li><li>Fees and taxes reduce returns, including on losing trades.</li></ul><button type="button" class="btn secondary" style="margin-top:12px;min-height:44px" data-msg="Opening the full risk statement, 48 pages">Read the full statement</button></div>
    <label class="check" style="margin-top:12px"><input type="checkbox" id="apAck"${AP.ack ? ' checked' : ''}><span>I have read the risk statement and understand I can lose more than I invest when selling options or trading futures.</span></label><p class="err" id="apErr" hidden></p>`;
  if (st === 3) body = `<span class="tick" aria-hidden="true" style="margin-top:24px">${ico(I.check, 2.2)}</span><h2 class="h" style="margin-top:0">You are approved for level ${S.lvl}</h2><p class="body">${LEVELS[S.lvl]}. ${S.lvl < 3 ? 'With more experience you can ask for a higher level in Account.' : ''}</p><dl class="kv">${[1, 2, 3].map(l => `<div><dt>Level ${l}</dt><dd>${S.lvl >= l ? 'Approved' : 'Not yet'}</dd></div>`).join('')}<div><dt>Futures on VİOP</dt><dd>${S.lvl >= 2 ? 'Approved' : 'Not yet'}</dd></div></dl>`;
  return bar('Options and futures approval') + `<div class="pad">${st < 3 ? `<div class="steps" role="img" aria-label="Step ${st + 1} of 3">${[0, 1, 2].map(i => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>` : ''}${body}</div>${note('Design sample: questions, levels and approval rules are examples. Real approval follows SPK rules and the broker\u2019s policy.')}
  <div class="dock">${st < 3 ? `<button class="btn primary" type="button" id="apNext">${st === 2 ? 'Submit' : 'Continue'}</button>` : `<button class="btn primary" type="button" data-go="chain/NVDA">See options</button>`}</div>`; };

/* Suitability / risk profile */
let RP = {};
R.suitability = () => { const qs = [
  ['h', 'When will you need this money?', [['1', 'Within a year'], ['2', 'In 1 to 5 years'], ['3', 'In more than 5 years']]],
  ['l', 'Your investments fall 20% in a month. What do you do?', [['1', 'Sell everything'], ['2', 'Wait and see'], ['3', 'Buy more']]],
  ['k', 'Which have you invested in before?', [['1', 'Only deposits'], ['2', 'Funds or shares'], ['3', 'Options, futures or crypto']]]];
  return bar('Risk profile') + `<div class="pad"><h2 class="h">How much risk suits you?</h2><p class="body">Required before investing. We warn you when a product is riskier than your profile; you decide.</p>
  ${qs.map(([k, q, os]) => `<div class="field"><span class="lbl" id="rp${k}">${q}</span><div role="radiogroup" aria-labelledby="rp${k}">${os.map(([v, l]) => `<button type="button" class="opt" role="radio" data-rp="${k}" data-v="${v}" aria-checked="${RP[k] === v}"><span class="rd" aria-hidden="true"></span>${l}</button>`).join('')}</div></div>`).join('')}
  <p class="err" id="rpErr" hidden></p>${S.risk ? `<p class="risk">Your current profile: ${S.risk}.</p>` : ''}</div>${note()}<div class="dock"><button class="btn primary" type="button" id="rpGo">Save my profile</button></div>`; };

/* Recurring */
let RC = {};
R.recurring = s => { const a = A[s] || (CX ? A.BTC : A.SPY); const plans = S.plans.map((p, i) => ({p, i})).filter(x => isC(x.p.s) === CX); const c = a.t === 'crypto' ? '$' : CUR(a); if (RC.s !== a.s) RC = {s:a.s, amt:a.t === 'fund' || c === '₺' ? '500' : '25', f:'Monthly', src:c === '₺' ? 'Lira cash' : 'Dollar cash'};
  const nexts = (() => { const out = []; const d = new Date(TODAY); for (let i = 0; i < 3; i++) { if (RC.f === 'Weekly') d.setUTCDate(d.getUTCDate() + 7 - (i ? 0 : d.getUTCDay() - 1 < 0 ? 0 : 0)); else if (RC.f === 'Every two weeks') d.setUTCDate(d.getUTCDate() + 14); else d.setUTCMonth(d.getUTCMonth() + 1, 1); out.push(d.toLocaleDateString('en-GB', {day:'numeric', month:'long', timeZone:'UTC'})); } return out; })();
  return bar(CX ? 'Buy on a schedule' : 'Invest on a schedule') + (a.t === 'crypto' ? riskBanner(CRYPTO_RISK, true) : '') + `<div class="pad"><h2 class="h">${esc(a.n)}</h2><p class="body">Buying a fixed amount on a schedule spreads your purchases over time. It does not prevent losses.</p>
  <div class="field"><label for="rcAmt">Amount each time</label><div class="amtin"><span aria-hidden="true">${c}</span><input id="rcAmt" inputmode="decimal" value="${esc(RC.amt)}" aria-describedby="rcErr"></div><p class="err" id="rcErr" hidden></p></div>
  <div class="field"><span class="lbl" id="rcf">How often</span><div class="chips" role="group" aria-labelledby="rcf">${['Weekly', 'Every two weeks', 'Monthly'].map(f => `<button type="button" class="chip" data-rcf="${f}" aria-pressed="${RC.f === f}">${f}</button>`).join('')}</div></div>
  <div class="field"><span class="lbl" id="rcs">Pay from</span><div class="chips" role="group" aria-labelledby="rcs">${[c === '₺' ? 'Lira cash' : 'Dollar cash', 'Round-ups from swipe orders'].map(f => `<button type="button" class="chip" data-rcs="${f}" aria-pressed="${RC.src === f}">${f}</button>`).join('')}</div></div>
  <dl class="kv"><div><dt>Next three buys</dt><dd>${nexts.join(' · ')}</dd></div><div><dt>If cash is short</dt><dd>We skip that buy and tell you</dd></div></dl>
  ${plans.length ? `<div class="sh"><h2>Your plans</h2></div><div class="list">${plans.map(({p, i}) => `<div class="row"><span class="tk" aria-hidden="true">${esc(p.s)}</span><span class="main"><b>${money(p.amt, A[p.s].t === 'crypto' ? '$' : CUR(A[p.s]), 0)} ${p.f.toLowerCase()}</b><small>${esc(A[p.s].n)} · ${esc(p.src)}</small></span><button type="button" class="btn secondary" style="min-height:44px;padding:0 12px;font-size:14px" data-delplan="${i}">Stop</button></div>`).join('')}</div>` : ''}</div>${note()}
  <div class="dock"><button class="btn primary" type="button" id="rcGo">Start plan</button></div>`; };

/* Alerts */
let AL = {};
const ALS = () => S.alerts.map((x, i) => ({x, i})).filter(o => isC(o.x.s) === CX);
R.alerts = () => { const first = CX ? 'ETH' : 'NVDA'; return bar('Price alerts', `<button class="ic" type="button" data-go="alert/${first}" aria-label="New alert">${ico(I.plus, 2)}</button>`) + `<div class="pad"><p class="body" style="margin-top:16px">We send a notification when a price crosses your level. Alerts stay on until you remove them.</p>
  <div class="list" id="alList">${ALS().length ? ALS().map(({x, i}) => { const a = A[x.s]; return `<div class="row">${tkb(a)}<span class="main"><b>${esc(a.n)} ${x.k === 'above' ? 'rises above' : x.k === 'below' ? 'falls below' : 'moves'} ${x.k === 'move' ? x.v + '% in a day' : money(x.v, a.t === 'crypto' ? '$' : CUR(a), pdp(a))}</b><small>Now ${price(a)}</small></span><button type="button" class="btn secondary" style="min-height:44px;padding:0 12px;font-size:14px" data-delalert="${i}" aria-label="Remove alert for ${esc(a.n)}">Remove</button></div>`; }).join('') : '<p class="empty">No alerts yet.</p>'}</div>${CX ? riskLine(CRYPTO_RISK) : ''}</div>${note()}
  <div class="dock"><button class="btn primary" type="button" data-go="alert/${first}">New alert</button></div>`; };
R.alert = s => { const a = A[s] || A.NVDA; const c = a.t === 'crypto' ? '$' : CUR(a); if (AL.s !== a.s) AL = {s:a.s, k:'above', v:''};
  return bar('New alert') + (a.t === 'crypto' ? riskBanner(CRYPTO_RISK, true) : '') + `<div class="pad" style="padding-top:16px"><div class="field"><label for="alS">${CX ? 'Coin' : 'Stock or fund'}</label><span class="selw"><select id="alS" class="inp">${Object.values(A).filter(x => x.t !== 'future' && isC(x.s) === CX).map(x => `<option value="${x.s}"${x.s === a.s ? ' selected' : ''}>${esc(x.n)} (${x.s})</option>`).join('')}</select></div>
  <p class="body">Now ${price(a)}</p>
  <div class="field"><span class="lbl" id="alk">Tell me when it</span><div class="chips" role="group" aria-labelledby="alk">${[['above', 'Rises above'], ['below', 'Falls below'], ['move', 'Moves by a percent']].map(([k, l]) => `<button type="button" class="chip" data-alk="${k}" aria-pressed="${AL.k === k}">${l}</button>`).join('')}</div></div>
  <div class="field"><label for="alV">${AL.k === 'move' ? 'Percent in one day' : 'Price, ' + (c === '$' ? 'dollars' : c === '€' ? 'euros' : 'lira')}</label><input id="alV" class="inp" inputmode="decimal" value="${esc(AL.v)}" aria-describedby="alErr"><p class="err" id="alErr" hidden></p></div></div>${note()}
  <div class="dock"><button class="btn primary" type="button" id="alGo">Save alert</button></div>`; };

/* Calendar */
let CAL = 'ipo';
R.calendar = () => { const tabs = [['ipo', 'Public offerings'], ['div', 'Dividends'], ['earn', 'Earnings'], ['eco', 'Economy']];
  const L = {ipo:[['Anadolu Clean Energy', 'Borsa Istanbul · requests 21–23 December · ₺38.00', 'ipo/ENRJ'], ['Ege Logistics', 'Borsa Istanbul · requests 6–8 January · price to be set', 'ipo/EGLOJ'], ['Northwind Robotics', 'Nasdaq · expected January · $18 to $20', null]],
    div:[['Coca-Cola', 'Pays $0.485 a share · 1 April', 'stock/KO'], ['Apple', 'Pays $0.26 a share · 13 February', 'stock/AAPL'], ['Microsoft', 'Pays $0.83 a share · 12 March', 'stock/MSFT'], ['BIM Stores', 'Expected May · last ₺5.50 a share', 'stock/BIMAS']],
    earn:[['SAP', 'Tuesday 27 January, before the open', 'stock/SAP'], ['Microsoft', 'Wednesday 28 January, after the close', 'stock/MSFT'], ['Apple', 'Thursday 29 January, after the close', 'stock/AAPL'], ['Tesla', 'Thursday 29 January, after the close', 'stock/TSLA']],
    eco:[['US inflation, November', 'Tuesday 16:30 · forecast 2.7%', null], ['Central Bank of Türkiye rate decision', 'Thursday 14:00 · current 38.00%', null], ['US Federal Reserve decision', '28 January 22:00', null], ['Türkiye inflation, December', '5 January 10:00', null]]}[CAL];
  return bar('Calendar') + `<div class="pad" style="padding-top:12px"><div class="chips" role="group" aria-label="Calendar">${tabs.map(([k, l]) => `<button type="button" class="chip" data-cal="${k}" aria-pressed="${CAL === k}">${l}</button>`).join('')}</div>
  <div class="list" style="margin-top:12px">${L.map(([t, d, go]) => go ? `<button type="button" class="row" data-go="${go}"><span class="tk" aria-hidden="true">${ico(I.cal)}</span><span class="main"><b>${t}</b><small>${d}</small></span></button>` : `<div class="row"><span class="tk" aria-hidden="true">${ico(I.cal)}</span><span class="main"><b>${t}</b><small>${d}</small></span><button type="button" class="ic" data-msg="We will remind you on the day" aria-label="Remind me about ${esc(t)}">${ico(I.bell)}</button></div>`).join('')}</div></div>${note()}`; };

/* Public offering */
const IPOS = {ENRJ:{n:'Anadolu Clean Energy', p:38, lots:'Up to 2,000 lots for individuals', d:'21–23 December, until 17:00', m:'Equal distribution: every request gets the same number of lots first', use:'Wind and solar farms in western Türkiye'}, EGLOJ:{n:'Ege Logistics', p:0, lots:'To be announced', d:'6–8 January', m:'Equal distribution', use:'Warehouses and a fleet of electric trucks'}};
let IP = {lots:''};
R.ipo = id => { const x = IPOS[id] || IPOS.ENRJ; const open = !!x.p;
  return bar('Public offering') + `<div class="pad"><h2 class="h">${x.n}</h2><p class="body">Borsa Istanbul · ${x.use}.</p><dl class="kv"><div><dt>Price a share</dt><dd>${x.p ? money(x.p, '₺') : 'To be set'}</dd></div><div><dt>Request dates</dt><dd>${x.d}</dd></div><div><dt>Allocation</dt><dd style="max-width:60%">${x.m}</dd></div><div><dt>Limit</dt><dd>${x.lots}</dd></div><div><dt>Prospectus</dt><dd>On KAP</dd></div></dl>
  ${open ? `<div class="field" style="margin-top:16px"><label for="ipoL">Lots to request</label><span class="hint">One lot is one share. We hold ${money(x.p, '₺')} for each lot until allocation.</span><input id="ipoL" class="inp" inputmode="numeric" value="${esc(IP.lots)}" aria-describedby="ipoErr"><p class="err" id="ipoErr" hidden></p></div><p class="risk">You may get fewer shares than you ask for. Newly listed shares can fall below the offer price.</p>` : '<p class="risk">Requests open on 6 January. We will remind you.</p>'}</div>${note()}
  <div class="dock">${open ? `<button class="btn primary" type="button" id="ipoGo">Send request</button>` : `<button class="btn primary" type="button" data-msg="We will remind you when requests open">Remind me</button>`}</div>`; };

/* Compare */
let CMP = 'SPY';
R.compare = s => { const a = A[s] || A.NVDA; const b = A[CMP === a.s ? (a.s === 'SPY' ? 'QQQ' : 'SPY') : CMP]; const ya = series(a.s, a.p, a.ch, '1Y'), yb = series(b.s, b.p, b.ch, '1Y');
  const na = ya.map(v => (v / ya[0] - 1) * 100), nb = yb.map(v => (v / yb[0] - 1) * 100); const all = [...na, ...nb, 0]; const mn = Math.min(...all), mx = Math.max(...all);
  const Y = v => (170 - (v - mn) / (mx - mn || 1) * 160).toFixed(1); const P = arr => arr.map((v, i) => (i ? 'L' : 'M') + (i * 400 / (arr.length - 1)).toFixed(1) + ' ' + Y(v)).join('');
  const ra = na[na.length - 1], rb = nb[nb.length - 1];
  return bar('Compare') + `<div class="pad" style="padding-top:16px"><div class="field"><span class="lbl" id="cmpl">Compare ${esc(a.n)} with</span><div class="chips" role="group" aria-labelledby="cmpl">${['SPY', 'QQQ', 'MSFT', 'AAPL', 'NVDA'].filter(x => x !== a.s).map(x => `<button type="button" class="chip" data-cmp="${x}" aria-pressed="${b.s === x}">${esc(A[x].n)}</button>`).join('')}</div></div>
  <svg viewBox="0 0 400 180" preserveAspectRatio="none" role="img" aria-label="Past year: ${esc(a.n)} ${pct(ra)}, ${esc(b.n)} ${pct(rb)}" style="width:100%;height:180px;display:block"><line x1="0" x2="400" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--mute)" stroke-dasharray="2 4"/><path d="${P(nb)}" fill="none" stroke="var(--mute)" stroke-width="2" stroke-dasharray="6 4"/><path d="${P(na)}" fill="none" stroke="var(--ink)" stroke-width="2"/></svg>
  <dl class="kv" style="margin-top:12px"><div><dt><svg width="24" height="8" aria-hidden="true"><path d="M0 4h24" stroke="var(--ink)" stroke-width="2"/></svg> ${esc(a.n)}, 1 year</dt><dd class="${cls(ra)}">${pct(ra)}</dd></div><div><dt><svg width="24" height="8" aria-hidden="true"><path d="M0 4h24" stroke="var(--mute)" stroke-width="2" stroke-dasharray="6 4"/></svg> ${esc(b.n)}, 1 year</dt><dd class="${cls(rb)}">${pct(rb)}</dd></div><div><dt>Difference</dt><dd>${pct(ra - rb)}</dd></div></dl>
  <p class="body" style="font-size:12px;margin-top:8px">Price returns only, without dividends, in each asset\u2019s own currency. Past returns do not predict future returns.</p></div>${note()}`; };

/* Market guide */
R.guide = () => bar('Market guide') + `<div class="pad"><h2 class="h">Today in markets</h2><p class="body">A generated summary of news and filings. It can contain mistakes. It is not advice and does not know your situation.</p>
  ${[['US', 'Chip stocks led the Nasdaq higher after strong data-centre orders were reported by two suppliers. Nvidia rose 2.41%.', 'Newswires, company filings'], ['Türkiye', 'Borsa Istanbul gained 1.21%, led by banks after quarterly results. The lira was little changed against the dollar.', 'KAP disclosures, Borsa Istanbul data'], ['Your portfolio', 'Your largest move today came from Nvidia. The rest of your holdings were little changed.', 'Your holdings and prices']].map(([h, t, src]) => `<div class="ai" style="margin-bottom:12px"><b style="font-size:15px">${h}</b><p style="margin:6px 0 0;font-size:14px">${t}</p><p class="src">Sources: ${src}</p></div>`).join('')}
  <button type="button" class="btn secondary full" data-msg="Thanks, we use this to improve the guide">Report a mistake</button></div>${note()}`;

/* Deposit / convert */
let DP = {dir:'in', amt:''};
R.deposit = () => { const v = num(DP.amt); const sp = .002; const rate = DP.dir === 'in' ? FX.USD * (1 + sp) : FX.USD * (1 - sp);
  return bar('Add money') + `<div class="pad" style="padding-top:16px"><div class="seg" role="group" aria-label="Direction"><button type="button" data-dir="in" aria-pressed="${DP.dir === 'in'}">Lira to dollars</button><button type="button" data-dir="out" aria-pressed="${DP.dir === 'out'}">Dollars to lira</button></div>
  <div class="field" style="margin-top:16px"><label for="dpAmt">${DP.dir === 'in' ? 'Lira to convert' : 'Dollars to convert'}</label><div class="amtin"><span aria-hidden="true">${DP.dir === 'in' ? '₺' : '$'}</span><input id="dpAmt" inputmode="decimal" value="${esc(DP.amt)}" placeholder="0" aria-describedby="dpErr dpHint"></div><span class="hint" id="dpHint" style="margin-top:6px">Available ${DP.dir === 'in' ? money(S.cashTRY, '₺') : money(S.cashUSD, '$')}</span><p class="err" id="dpErr" hidden></p></div>
  <dl class="kv" id="dpEst"><div><dt>Rate, including 0.20% spread</dt><dd>₺${nf(rate, 4)} per dollar</dd></div><div><dt>Fee</dt><dd>₺0.00</dd></div><div class="tot"><dt>You get</dt><dd>${DP.dir === 'in' ? money(v / rate, '$') : money(v * rate, '₺')}</dd></div></dl>
  <p class="body" style="margin-top:12px;font-size:12px">Rates update every few seconds and are fixed for 30 seconds once you tap Convert. Lira cash comes from your SwipeFinance balance.</p>
  <div class="sh"><h2>Other ways</h2></div><div class="list"><button type="button" class="row" data-msg="Your investment IBAN is copied"><span class="tk" aria-hidden="true">${ico(I.bank)}</span><span class="main"><b>Bank transfer in lira</b><small>From any Turkish bank, arrives in minutes</small></span></button><button type="button" class="row" data-msg="Opening dollar transfer details"><span class="tk" aria-hidden="true">${ico(I.swap)}</span><span class="main"><b>Send dollars from your bank</b><small>No fee from our partner banks</small></span></button></div></div>${note()}
  <div class="dock"><button class="btn primary" type="button" id="dpGo">Convert</button></div>`; };

/* Round-ups and points (innovation) */
R.roundups = () => bar('Round-ups and points') + `<div class="pad"><h2 class="h">Invest as you spend</h2><p class="body">Every express, food and ride payment rounds up to the next ₺10. The change collects and is invested once it reaches ₺100.</p>
  <button type="button" class="sw" role="switch" data-sw="roundups" aria-checked="${S.roundups}"><span><b>Round-ups</b><small>Invested in your chosen fund</small></span><span class="tg" aria-hidden="true"></span></button>
  <dl class="kv"><div><dt>Collected this month</dt><dd>₺63.40</dd></div><div><dt>Invests into</dt><dd>${esc(A.SWL.n)}</dd></div><div><dt>Last three</dt><dd>Food ₺4.60 · Ride ₺1.20 · Express ₺8.00</dd></div></dl>
  <div class="sh"><h2>Points to shares</h2></div><p class="body">Turn swipe points into fractional shares. 100 points are worth ₺1.</p>
  <div class="card"><small>Your points</small><b>${S.points.toLocaleString('en-US')} points, worth ${money(S.points / 100, '₺')}</b><small class="d">Converted at the next market price into the S&P 500 ETF.</small></div>
  <div class="sh"><h2>Companies behind your orders</h2></div><p class="body">Some brands you order through swipe are listed. This is information, not a suggestion to buy.</p>
  <div class="list">${['KO', 'BIMAS', 'THYAO'].map(s => assetRow(A[s], 'In your recent orders · ' + s, false)).join('')}</div></div>${note()}
  <div class="dock"><button class="btn secondary" type="button" id="ptsGo">Convert points</button><button class="btn primary" type="button" data-go="recurring/SWL">Choose fund</button></div>`;

/* Activity (tab) */
let ACT = 'orders';
const AFILT = [['all', 'All'], ['stocks', 'Shares'], ['opt', 'Options'], ['fund', 'Funds'], ['fut', 'Futures']];
const ordClass = x => x.kind === 'option' ? 'opt' : A[x.s].t === 'crypto' ? 'crypto' : A[x.s].t === 'fund' ? 'fund' : A[x.s].t === 'future' ? 'fut' : 'stocks';
const ST_LABEL = {open:'Open', queued:'Waiting for open', filled:'Filled', partial:'Partly filled', cancelled:'Cancelled', rejected:'Rejected'};
let CACT = 'all';
R.activity = () => { const actf = S.actf === 'crypto' ? 'all' : S.actf; const move = x => ['convert', 'transfer'].includes(x.type);
  const o = S.orders.filter(x => isC(x.s) === CX && (CX ? CACT === 'all' || (CACT === 'move') === move(x) : actf === 'all' || ordClass(x) === actf)); const isOpen = x => ['open', 'queued', 'partial'].includes(x.st);
  const line = x => { const a = A[x.s]; const desc = x.kind === 'option' || a.t === 'crypto' && x.desc ? x.desc : `${x.side === 'buy' ? 'Buy' : 'Sell'} ${x.q ? qfmt(x.q) : ''} ${a.t === 'crypto' ? a.s : a.t === 'fund' ? 'units' : a.t === 'future' ? 'contracts' : 'shares'}`;
    return `<button type="button" class="row" data-go="orderdetail/${x.id}">${tkb(a)}<span class="main"><b>${esc(a.n)}</b><small>${esc(desc)} · ${x.type}${x.px ? ' at ' + money(x.px, x.cur, pdp(a)) : x.lim ? ' at ' + money(x.lim, x.cur) : ''}</small></span><span class="val"><small class="stt ${x.st}">${ST_LABEL[x.st]}</small><small>${x.when}</small></span></button>`; };
  const list = `<div class="sh"><h2>Open</h2></div><div class="list">${o.filter(isOpen).map(line).join('') || '<p class="empty">No open orders.</p>'}</div><div class="sh"><h2>History</h2></div><div class="list">${o.filter(x => !isOpen(x)).map(line).join('') || '<p class="empty">Nothing here yet.</p>'}</div>`;
  if (CX) return top('Activity') + `<div class="pad"><div class="chips" role="group" aria-label="Show" style="margin-top:12px">${[['all', 'All'], ['trade', 'Buys and sells'], ['move', 'Converted and sent']].map(([k, l]) => `<button type="button" class="chip" data-cact="${k}" aria-pressed="${CACT === k}">${l}</button>`).join('')}</div>${list}${riskLine(CRYPTO_RISK)}</div>${note()}`;
  return top('Activity') + `<div class="pad"><div class="seg" role="group" aria-label="Show" style="margin-top:8px"><button type="button" data-act="orders" aria-pressed="${ACT === 'orders'}">Orders</button><button type="button" data-act="money" aria-pressed="${ACT === 'money'}">Money</button><button type="button" data-act="docs" aria-pressed="${ACT === 'docs'}">Documents</button></div>
  ${ACT === 'orders' ? `<div class="chips" role="group" aria-label="Filter orders" style="margin-top:12px">${AFILT.map(([k, l]) => `<button type="button" class="chip" data-actf="${k}" aria-pressed="${actf === k}">${l}</button>`).join('')}</div>
  ${list}` : ''}
  ${ACT === 'money' ? `<div class="list" style="margin-top:16px">${S.transfers.map(t => `<div class="row"><span class="tk" aria-hidden="true">${ico(I.swap)}</span><span class="main"><b>${esc(t.t)}</b><small>${t.when}</small></span><span class="val">${t.v}</span></div>`).join('') || '<p class="empty">No money movements yet.</p>'}</div>` : ''}
  ${ACT === 'docs' ? `<div class="list" style="margin-top:16px">${[['Monthly statement, November', 'PDF · all accounts'], ['Trade confirmations, December', 'PDF · 6 trades'], ['Tax summary, 2026', 'Gains, dividends and withholding, ready in February'], ['US tax form W-8BEN', 'Signed 4 March 2026 · valid until 2029']].map(([t, d]) => `<button type="button" class="row" data-msg="${esc(t)} is downloading"><span class="tk" aria-hidden="true">${ico(I.doc)}</span><span class="main"><b>${t}</b><small>${d}</small></span></button>`).join('')}</div>` : ''}</div>${note()}`; };

/* Order detail with timeline; cancelling asks first */
R.orderdetail = id => { const x = S.orders.find(o => o.id === id); if (!x) return bar('Order') + '<p class="empty">This order is no longer available.</p>' + note(); const a = A[x.s];
  const steps = [['Created', x.when, true], ['Sent to ' + (a.x || (a.t === 'crypto' ? 'our crypto partner' : 'the exchange')), x.st === 'rejected' ? '—' : x.when, x.st !== 'rejected']];
  if (x.st === 'partial') steps.push(['Partly filled', `${qfmt(x.fq)} of ${qfmt(x.q)} at ${money(x.px, x.cur, pdp(a))}`, true]);
  steps.push([x.st === 'rejected' ? 'Rejected' : x.st === 'cancelled' ? 'Cancelled' : 'Filled', x.st === 'filled' ? x.when : x.st === 'rejected' ? x.why || '' : x.st === 'cancelled' ? x.cwhen || x.when : 'Not yet', ['filled', 'cancelled', 'rejected'].includes(x.st)]);
  const fee = x.fee != null ? x.fee : 0; const canCancel = ['open', 'queued', 'partial'].includes(x.st);
  return bar('Order details') + (a.t === 'crypto' ? riskBanner(CRYPTO_RISK, true) : '') + `<div class="pad"><h2 class="h">${esc(x.kind === 'option' ? x.desc : `${x.side === 'buy' ? 'Buy' : 'Sell'} ${a.n}`)}</h2><p class="body"><span class="stt ${x.st}">${ST_LABEL[x.st]}</span></p>
  <ol class="tl">${steps.map(([t, d, done]) => `<li class="${done ? 'done' : ''}"><b>${t}</b><small>${esc(d)}</small></li>`).join('')}</ol>
  <dl class="kv">${[['Type', (TYPES.find(t => t[0] === x.type) || [0, x.type])[1]], ['Quantity', x.q ? qfmt(x.q) : '—'], ['Price', x.px ? money(x.px, x.cur, pdp(a)) : x.lim ? money(x.lim, x.cur) + ' limit' : 'Market'], ['Fees', money(fee, x.cur)], ['Order number', x.id]].map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>
  <div class="list" style="margin-top:20px"><button type="button" class="row" data-go="${a.t === 'crypto' ? 'coin' : a.t === 'future' ? 'future' : 'stock'}/${a.s}">${tkb(a)}<span class="main"><b>${esc(a.n)}</b><small>Open ${esc(a.s)}</small></span></button></div></div>${note()}
  ${canCancel ? `<div class="dock"><button class="btn secondary" type="button" id="cancelBtn" aria-haspopup="dialog" aria-controls="sheet">Cancel order</button></div>` : ''}`; };

/* Notifications */
R.inbox = () => bar('Notifications', unread() ? `<button class="btn quiet" type="button" data-readall style="min-height:44px;padding:0 12px;font-size:14px">Mark all read</button>` : '') + `<div class="pad"><div class="list" style="margin-top:12px">${S.inbox.filter(mine).map(n => `<button type="button" class="row" data-note="${n.id}"><span class="tk" aria-hidden="true">${ico(n.t.includes('alert') ? I.bell : n.t.includes('Dividend') ? I.coin : n.t.includes('Order') ? I.check : I.doc)}</span><span class="main"><b>${n.read ? '' : '<i class="udot" aria-hidden="true"></i>'}${esc(n.t)}${n.read ? '' : '<span class="vh">, unread</span>'}</b><small>${esc(n.d)}</small></span><span class="val"><small>${n.when}</small></span></button>`).join('') || '<p class="empty">No notifications.</p>'}</div>${CX ? riskLine(CRYPTO_RISK) : ''}
  <button type="button" class="row" data-go="account" style="margin-top:12px"><span class="tk" aria-hidden="true">${ico(I.user)}</span><span class="main"><b>Notification settings</b><small>Orders, alerts, dividends and news</small></span></button></div>${note()}`;

/* Watchlists: several lists, reorder, remove, create */
let NWL = '';
R.watchlists = () => { const wl = WL(); return bar('Edit watchlists') + `<div class="pad" style="padding-top:12px"><div class="chips" role="group" aria-label="Watchlist">${Object.keys(S.watchlists).map(n => `<button type="button" class="chip" data-wl="${esc(n)}" aria-pressed="${S.wl === n}">${esc(n)}<small>${S.watchlists[n].length}</small></button>`).join('')}</div>
  <div class="list" style="margin-top:12px">${wl.map((sy, i) => `<div class="row">${tkb(A[sy])}<span class="main"><b>${esc(A[sy].n)}</b><small>${sy}</small></span><button type="button" class="ic" data-wmove="${i}|-1" aria-label="Move ${esc(A[sy].n)} up"${i ? '' : ' disabled'}>${ico('<path d="M6 15l6-6 6 6"/>')}</button><button type="button" class="ic" data-wmove="${i}|1" aria-label="Move ${esc(A[sy].n)} down"${i < wl.length - 1 ? '' : ' disabled'}>${ico('<path d="M6 9l6 6 6-6"/>')}</button><button type="button" class="ic" data-wdel="${sy}" aria-label="Remove ${esc(A[sy].n)}">${ico('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>`).join('') || '<p class="empty">This list is empty.</p>'}</div>
  <button type="button" class="btn secondary full" data-go="search" style="margin-top:12px">${ico(I.plus, 2)}Add to “${esc(S.wl)}”</button>
  ${Object.keys(S.watchlists).length > 1 ? `<button type="button" class="btn quiet full" data-wldel style="margin-top:8px">Delete “${esc(S.wl)}”</button>` : ''}
  <div class="sh"><h2>New list</h2></div><div class="field"><label for="nwl">Name</label><input id="nwl" class="inp" maxlength="24" value="${esc(NWL)}" aria-describedby="nwlErr"><p class="err" id="nwlErr" hidden></p></div><button type="button" class="btn primary full" id="nwlGo">Create list</button></div>${note()}`; };

/* Returns, with real return in lira */
let RET = '1Y';
R.returns = () => { const t = totals(); const al = allocation(); const inv = t.invested; const m = {'1M':.08, '1Y':1, 'All':2.3}[RET];
  const unreal = POS().reduce((x, [k, p]) => x + (A[k].p - p.c) * p.q * TRYRATE(A[k]), 0);
  const realized = 18240.50 * m, divs = 1420.30 * m, fees = 312.80 * m, net = unreal * Math.min(1, m) + realized + divs - fees;
  const nominal = net / Math.max(1, inv - net) * 100; const usd = {'1M':1.9, '1Y':24.6, 'All':71.0}[RET], cpi = {'1M':2.1, '1Y':31.0, 'All':88.0}[RET];
  const real = ((1 + nominal / 100) / (1 + cpi / 100) - 1) * 100, vsUsd = ((1 + nominal / 100) / (1 + usd / 100) - 1) * 100;
  const top3 = POS().map(([k, p]) => ({a:A[k], v:(A[k].p - p.c) * p.q * TRYRATE(A[k])})).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 4);
  const bars = [['Your return in lira', nominal], ['Dollar against lira', usd], ['Inflation, consumer prices', cpi]]; const mx = Math.max(...bars.map(b => Math.abs(b[1])));
  return bar('Returns') + `<div class="pad" style="padding-top:12px"><div class="seg" role="group" aria-label="Period">${[['1M', '1 month'], ['1Y', '1 year'], ['All', 'Since you joined']].map(([k, l]) => `<button type="button" data-ret="${k}" aria-pressed="${RET === k}">${l}</button>`).join('')}</div>
  <p class="big" style="margin-top:20px">${S.hide ? '•••••' : smoney(toDisp(net, '₺'), S.ccy)}</p><p class="chg ${cls(net)}">${pct(nominal)} <span class="mute">total return, in lira</span></p>
  <dl class="kv" style="margin-top:16px">${[['Unrealised gain or loss', unreal * Math.min(1, m)], ['Realised gain or loss', realized], ['Dividends received, after tax', divs], ['Fees paid', -fees]].map(([l, v]) => `<div><dt>${l}</dt><dd class="${cls(v)}">${S.hide ? '•••' : smoney(toDisp(v, '₺'), S.ccy)}</dd></div>`).join('')}</dl>
  <div class="sh"><h2>Real return in lira</h2></div><p class="body">What your money gained after the lira lost value.</p>
  <div class="bars" role="img" aria-label="${bars.map(b => b[0] + ' ' + pct(b[1])).join(', ')}">${bars.map(([l, v], i) => `<div><span>${l}</span><span class="bt"><i style="width:${(Math.abs(v) / mx * 100).toFixed(1)}%;background:var(--${i ? 'mute' : v < 0 ? 'alert' : 'ink'})"></i></span><b class="${i ? '' : cls(v)}">${pct(v)}</b></div>`).join('')}</div>
  <dl class="kv" style="margin-top:12px"><div><dt>After inflation</dt><dd class="${cls(real)}">${pct(real)}</dd></div><div><dt>Compared with holding dollars</dt><dd class="${cls(vsUsd)}">${pct(vsUsd)}</dd></div></dl>
  <div class="sh"><h2>Biggest contributors</h2></div><div class="list">${top3.map(({a, v}) => `<div class="row">${tkb(a)}<span class="main"><b>${esc(a.n)}</b><small>${KIND[a.t]}</small></span><span class="val"><b class="${cls(v)}">${S.hide ? '•••' : smoney(toDisp(v, '₺'), S.ccy)}</b></span></div>`).join('')}</div>
  <p class="body" style="font-size:12px;margin-top:12px">Money-weighted return. Inflation is the official consumer price index for the same period (sample values). Taxes on gains are not deducted.</p></div>${note()}`; };

/* Opening the investment account */
let OPN = {step:0, us:null, name:'', sign:'', ag:{}};
R.open = () => { const st = OPN.step; let body = '';
  const opt = (v, l) => `<button type="button" class="opt" role="radio" data-opn="us" data-v="${v}" aria-checked="${OPN.us === v}"><span class="rd" aria-hidden="true"></span>${l}</button>`;
  if (st === 0) body = `<h2 class="h">Tax residence</h2><p class="body">US law asks every non-US investor to confirm their tax status before buying US shares.</p>
    <dl class="kv"><div><dt>Country of tax residence</dt><dd>Türkiye</dd></div><div><dt>Identity</dt><dd>Checked with SwipeFinance</dd></div></dl>
    <div class="field" style="margin-top:16px"><span class="lbl" id="usq">Are you a US citizen or US tax resident?</span><div role="radiogroup" aria-labelledby="usq">${opt('no', 'No')}${opt('yes', 'Yes')}</div></div>
    ${OPN.us === 'yes' ? '<p class="risk strong">US persons need a different form (W-9) and a US account. Our support team will help you; you can still use Borsa Istanbul and funds.</p>' : ''}<p class="err" id="opErr" hidden></p>`;
  if (st === 1) body = `<h2 class="h">Form W-8BEN</h2><p class="body">This form lowers the US tax on your dividends from 30% to 20% under the Türkiye–US tax treaty. It is valid for three years.</p>
    <div class="field"><label for="opName">Full name, as on your ID</label><input id="opName" class="inp" autocomplete="name" value="${esc(OPN.name)}" aria-describedby="opNameErr"><p class="err" id="opNameErr" hidden></p></div>
    <div class="field"><label for="opSign">Sign by typing your full name again</label><span class="hint">Your typed name is your electronic signature.</span><input id="opSign" class="inp" autocomplete="off" value="${esc(OPN.sign)}" aria-describedby="opSignErr"><p class="err" id="opSignErr" hidden></p></div>
    <dl class="kv"><div><dt>Treaty country</dt><dd>Türkiye, article 10</dd></div><div><dt>Dividend tax withheld</dt><dd>20%</dd></div></dl>`;
  if (st === 2) body = `<h2 class="h">Agreements</h2><p class="body">Read and accept each one. You can find them later in Documents.</p>${[['fw', 'Investment services framework agreement'], ['risk', 'General risk notice'], ['priv', 'Privacy notice for investing']].map(([k, l]) => `<div class="agr"><label class="check"><input type="checkbox" data-opag="${k}"${OPN.ag[k] ? ' checked' : ''}><span>I accept the ${l.toLowerCase()}</span></label><button type="button" class="btn quiet" data-msg="Opening the ${l.toLowerCase()}" style="min-height:44px;padding:0 12px;font-size:14px">Read</button></div>`).join('')}<p class="err" id="opErr" hidden></p>`;
  if (st === 3) body = `<span class="tick" aria-hidden="true" style="margin-top:24px">${ico(I.check, 2.2)}</span><h2 class="h" style="margin-top:0">Your account is open</h2><p class="body">One more step before your first trade: a short risk profile, so we can warn you when something is riskier than suits you.</p>`;
  return bar('Open investment account') + `<div class="pad">${st < 3 ? `<div class="steps" role="img" aria-label="Step ${st + 1} of 3">${[0, 1, 2].map(i => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>` : ''}${body}</div>${note('Design sample: forms, checks and agreements are examples, not a real account opening.')}
  <div class="dock">${st < 3 ? `<button class="btn primary" type="button" id="opNext">${st === 2 ? 'Open account' : 'Continue'}</button>` : `<button class="btn secondary" type="button" data-go="home">Later</button><button class="btn primary" type="button" data-go="suitability">Do risk profile</button>`}</div>`; };

/* Account (tab) */
R.account = () => { const sw = (k, t, d) => `<button type="button" class="sw" role="switch" data-sw="${k}" aria-checked="${!!S[k]}"><span><b>${t}</b><small>${d}</small></span><span class="tg" aria-hidden="true"></span></button>`;
  const link = (go, icn, t, d) => `<button type="button" class="row" data-go="${go}"><span class="tk" aria-hidden="true">${ico(icn)}</span><span class="main"><b>${t}</b><small>${d}</small></span></button>`;
  return top('Account') + `<div class="pad"><div class="sh"><h2>Trading permissions</h2></div><div class="list">
  ${link('suitability', I.gauge, 'Risk profile', S.risk ? S.risk : 'Not done yet, needed before investing')}
  ${link('approval', I.shield, 'Options and futures', LEVELS[S.lvl])}
  ${link('margin', I.layers, 'Margin on Borsa Istanbul', S.margin ? 'On · borrow up to 50%' : 'Off')}</div>
  <div class="sh"><h2>Preferences</h2></div>
  ${sw('drip', 'Reinvest dividends', 'Buy more of the same holding with each dividend')}
  ${sw('ext', 'Trade outside regular US hours', 'Default for new US orders')}
  ${sw('interest', 'Interest on idle lira', 'About 38% a year, variable, paid daily (sample rate)')}
  ${sw('roundups', 'Round-ups from swipe orders', 'Invest the change from every payment')}
  <div class="sh"><h2>Appearance</h2></div><div class="seg" role="group" aria-label="Theme">${[['light', 'Light'], ['dark', 'Dark'], ['device', 'Match device']].map(([k, l]) => `<button type="button" data-theme-set="${k}" aria-pressed="${S.theme === k}">${l}</button>`).join('')}</div>
  <p class="body" style="font-size:12px;margin-top:6px">swipe is light by default. Dark is easier at night and is only used when you choose it.</p>
  <div class="sh"><h2>Plans and alerts</h2></div><div class="list">${link('recurring/SPY', I.repeat, 'Recurring investments', S.plans.filter(p => !isC(p.s)).length + ' active')}${link('alerts', I.bell, 'Price alerts', ALS().length + ' active')}${link('activity', I.doc, 'Statements and tax', 'Monthly statements, confirmations, tax summary')}</div>
  <div class="sh"><h2>Accounts</h2></div><dl class="kv"><div><dt>US and European shares</dt><dd>Held by our US partner broker · SIPC</dd></div><div><dt>Borsa Istanbul and funds</dt><dd>Held at the central registry (MKK)</dd></div></dl>${cryptoLink()}
  <div class="list" style="margin-top:20px"><a class="row" href="/finance/"><span class="tk" aria-hidden="true">${ico(I.card)}</span><span class="main"><b>SwipeFinance cash and card</b><small>Your lira balance, transfers and debit card</small></span></a>
  <button type="button" class="row" data-msg="Opening 24/7 support chat"><span class="tk" aria-hidden="true">${ico(I.user)}</span><span class="main"><b>Help, 24 hours a day</b><small>Chat or call</small></span></button>
  ${link('open', I.doc, 'Account opening', S.opened ? 'Open · W-8BEN signed' : 'Not finished')}</div>
  <div class="sh"><h2>Demo states</h2></div><p class="body" style="font-size:12px">Try how swipe behaves when things go wrong.</p>
  ${[['offline', 'No connection', 'Prices freeze and trading pauses'], ['stale', 'Delayed prices', 'Live data stops; prices are 15 minutes old'], ['halt', 'Trading halt on Tesla', 'The exchange stops trading in one share']].map(([k, t, d]) => `<button type="button" class="sw" role="switch" data-sim="${k}" aria-checked="${!!S.sim[k]}"><span><b>${t}</b><small>${d}</small></span><span class="tg" aria-hidden="true"></span></button>`).join('')}
  <div class="list" style="margin-top:12px"><button type="button" class="row" data-newuser><span class="tk" aria-hidden="true">${ico(I.user)}</span><span class="main"><b>Start as a new user</b><small>Empty portfolio, account not yet open</small></span></button>
  <button type="button" class="row" data-reset><span class="tk" aria-hidden="true">${ico(I.round)}</span><span class="main"><b>Reset this demo</b><small>Restore the sample portfolio</small></span></button></div></div>${note()}`; };

R.margin = () => bar('Margin') + `<div class="pad"><h2 class="h">Borrow to buy Borsa Istanbul shares</h2><p class="body">Margin lets you buy up to twice your cash, using your shares as security. You pay interest on what you borrow.</p>
  <dl class="kv"><div><dt>Borrow up to</dt><dd>50% of the purchase</dd></div><div><dt>Interest</dt><dd>3.95% a month (sample)</dd></div><div><dt>Maintenance level</dt><dd>35% of the position</dd></div><div><dt>Shares you can use</dt><dd>BIST 100 shares on the eligible list</dd></div></dl>
  <p class="risk strong">If your shares fall, we can ask for more money or sell your shares without waiting for you. Losses on borrowed money can exceed what you put in.</p>
  <label class="check"><input type="checkbox" id="mgAck"${S.margin ? ' checked' : ''}><span>I understand margin risks and the margin agreement.</span></label><p class="err" id="mgErr" hidden>Confirm that you understand before turning margin on.</p></div>${note()}
  <div class="dock"><button class="btn primary" type="button" id="mgGo">${S.margin ? 'Turn margin off' : 'Turn margin on'}</button></div>`;

/* ───────── SwipeCrypto: its own home, markets, account and coin chooser ───────── */
if (CX) {
  const coins = () => Object.values(A).filter(a => a.t === 'crypto');
  const link = (go, icn, t, d) => `<button type="button" class="row" data-go="${go}"><span class="tk" aria-hidden="true">${ico(icn)}</span><span class="main"><b>${t}</b><small>${d}</small></span></button>`;
  const down = '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>', minus = '<path d="M5 12h14"/>';
  const eye = () => `<button type="button" class="eye" data-hide aria-pressed="${S.hide}" aria-label="${S.hide ? 'Show values' : 'Hide values'}">${ico(S.hide ? '<path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0 1 12 6c6.5 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.6 6.6C3.7 8.4 2 12 2 12s3.5 6 10 6c1.8 0 3.3-.4 4.6-1"/>' : '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>')}</button>`;
  R.home = () => { const held = POS().map(([k, p]) => ({a:A[k], p})).sort((x, y) => y.a.p * y.p.q - x.a.p * x.p.q); const stake = coins().filter(a => a.stake);
    const acts = [['pick/buy', I.plus, 'Buy', 1], ['pick/sell', minus, 'Sell'], ['convert', I.swap, 'Convert'], ['pick/send', I.share, 'Send'], ['pick/receive', down, 'Receive']];
    return top('Home') + `<section class="hero" aria-label="Your crypto"><div class="ph" style="padding-top:8px"><div class="k"><span class="kv1">Your crypto ${eye()}</span><span class="seg" style="padding:2px" role="group" aria-label="Show values in"><button type="button" data-ccy="₺" aria-pressed="${S.ccy === '₺'}" aria-label="Lira" style="min-width:44px">₺</button><button type="button" data-ccy="$" aria-pressed="${S.ccy === '$'}" aria-label="Dollars" style="min-width:44px">$</button></span></div>
    <p class="big" id="pxNow" aria-live="off">${showTotal(totals().total)}</p><p class="chg" id="pxChg">${held.length ? '' : '<span class="mute">Buy your first coin to start</span>'}</p>
    <p class="meta">${updEl()}<span>Cash to buy with ${S.hide ? '•••' : money(S.cashUSD, '$')}</span></p></div>${held.length ? chartBlock('__pf', pfSeries, S.ccy, 2, 'Crypto value chart', null) : ''}
    <div class="tiles">${acts.map(([g, i, l, hi]) => `<button class="qa${hi ? ' hi' : ''}" type="button" data-go="${g}"><span class="bx">${ico(i, 2)}</span>${l}</button>`).join('')}</div></section>
    <div class="pad">${riskLine(CRYPTO_RISK)}
    ${S.opened ? '' : `<button type="button" class="card" style="margin-top:20px" data-go="open"><small>Get started</small><b>Open your investment account</b><small class="d">One account covers SwipeCrypto and SwipeInvest. About 4 minutes.</small></button>`}
    <div class="sh"><h2>Your coins</h2></div><div class="list">${held.map(prow).join('') || '<p class="empty">No coins yet.</p>'}</div>
    <div class="sh"><h2>Watchlist</h2><button class="more" type="button" data-go="markets">All coins</button></div><div class="list">${WL().map(s => assetRow(A[s])).join('') || '<p class="empty">Tap the star on a coin to keep it here.</p>'}</div>
    <div class="sh"><h2>Staking</h2></div><div class="list">${stake.map(a => `<button type="button" class="row" data-go="stake/${a.s}">${tkb(a)}<span class="main"><b>${a.n}</b><small>Paid daily, the rate changes</small></span><span class="val"><b>About ${a.stake.toFixed(2)}%</b><small>a year</small></span></button>`).join('')}</div></div>${note()}`; };
  R.markets = () => { const l = coins().sort((x, y) => MOVE === 'gain' ? y.ch - x.ch : x.ch - y.ch);
    return top('Markets') + `<div class="pad"><p class="meta" style="margin-top:16px">${statusEl('Crypto')}${updEl()}</p>${riskLine(CRYPTO_RISK)}
    <div class="sh"><h2>All coins</h2><span class="seg" role="group" aria-label="Sort" style="padding:2px"><button type="button" data-move="gain" aria-pressed="${MOVE === 'gain'}" style="padding:0 10px">Gainers</button><button type="button" data-move="loss" aria-pressed="${MOVE === 'loss'}" style="padding:0 10px">Losers</button></span></div>
    <div class="list">${l.map(a => assetRow(a, a.s + ' · ' + a.cap)).join('')}</div><p class="body" style="margin-top:8px;font-size:12px">The small number is the market cap. Change is over the last 24 hours.</p></div>${note()}`; };
  /* Buy, Sell, Send and Receive ask which coin first */
  const PICK = {buy:['Buy', a => 'order/' + a.s + '/buy'], sell:['Sell', a => 'order/' + a.s + '/sell', 1], send:['Send', a => 'send/' + a.s, 1], receive:['Receive', a => 'receive/' + a.s]};
  R.pick = k => { const [t, to, held] = PICK[k] || PICK.buy; const l = coins().filter(a => !held || S.pos[a.s]);
    return bar(t) + riskBanner(CRYPTO_RISK, true) + `<div class="pad"><h2 class="h">Which coin?</h2><div class="list" style="margin-top:12px">${l.map(a => `<button type="button" class="row" data-go="${to(a)}">${tkb(a)}<span class="main"><b>${a.n}</b><small>${S.pos[a.s] ? 'You have ' + qfmt(S.pos[a.s].q) + ' ' + a.s : a.s}</small></span><span class="val"><b data-px="${a.s}">${price(a)}</b><small data-ch="${a.s}" class="${cls(a.ch)}">${pct(a.ch)}</small></span></button>`).join('') || '<p class="empty">You have no coins yet.</p>'}</div></div>${note()}`; };
  R.networks = () => bar('Networks and fees') + `<div class="pad"><p class="body" style="margin-top:16px">Pick the same network on both sides. Coins sent on another network are lost.</p>${coins().map(a => `<div class="sh"><h2>${a.n}</h2></div><dl class="kv">${NETS[a.s].map(n => `<div><dt>${n[0]}</dt><dd>${n[1]} ${a.s} · ${n[2]}</dd></div>`).join('')}</dl>`).join('')}${riskLine(CRYPTO_RISK)}</div>${note()}`;
  R.risks = () => bar('Risks and safekeeping') + riskBanner(CRYPTO_RISK, true) + `<div class="pad"><h2 class="h">Before you buy</h2><dl class="kv">${[['Price', 'Can fall sharply at any hour'], ['Transfers', 'Cannot be reversed'], ['Staking', 'Rates change; unlocking takes days'], ['Stablecoins', 'Not a bank deposit'], ['Your coins', 'Held by our licensed custody partner'], ['Deposit insurance', 'Does not cover crypto']].map(([d, t]) => `<div><dt>${d}</dt><dd style="max-width:62%">${t}</dd></div>`).join('')}</dl></div>${note()}`;
  R.account = () => top('Account') + `<div class="pad"><div class="sh"><h2>Trading</h2></div><div class="list">${link('suitability', I.gauge, 'Risk profile', S.risk || 'Not done yet, needed before your first buy')}${link('alerts', I.bell, 'Price alerts', ALS().length + ' active')}${link('recurring/ETH', I.repeat, 'Buy on a schedule', S.plans.filter(p => isC(p.s)).length + ' active')}</div>
    <div class="sh"><h2>Transfers</h2></div><div class="list">${link('whitelist', I.shield, 'Address book', S.book.length + (S.book.length === 1 ? ' saved address' : ' saved addresses'))}${link('networks', I.layers, 'Networks and fees', 'Cost and time for each coin')}${link('risks', I.doc, 'Risks and safekeeping', 'What can go wrong, and who holds your coins')}</div>${riskLine(CRYPTO_RISK)}
    <div class="sh"><h2>Appearance</h2></div><div class="seg" role="group" aria-label="Theme">${[['light', 'Light'], ['dark', 'Dark'], ['device', 'Match device']].map(([k, l]) => `<button type="button" data-theme-set="${k}" aria-pressed="${S.theme === k}">${l}</button>`).join('')}</div>
    <div class="sh"><h2>Cash</h2></div><div class="list">${link('deposit', I.swap, 'Add dollars to buy with', money(S.cashUSD, '$') + ' available')}</div>
    <div class="sh"><h2>More from swipe</h2></div><div class="list">${[['/invest/', 'invest', 'SwipeInvest', 'Shares, funds and options'], ['/finance/', 'finance', 'SwipeFinance', 'Your lira balance, transfers and debit card'], ['/', 'services', 'All of swipe', 'Food, express, rides and more']].map(([h, i, t, d]) => `<a class="row" href="${h}"><img class="appicon" src="/img/apps/${i}.svg" alt="" width="40" height="40"><span class="main"><b>${t}</b><small>${d}</small></span></a>`).join('')}</div></div>${note()}`;
}

/* ───────── router ───────── */
const TABS = [CX ? ['home', 'Home', I.home] : ['home', 'Portfolio', I.chart], CX ? ['markets', 'Markets', I.chart] : ['markets', 'Markets', I.search], ['activity', 'Activity', I.list], ['account', 'Account', I.user]];
const tabbar = $('tabbar');
tabbar.innerHTML = TABS.map(([k, l, i]) => `<button type="button" data-go="${k}">${ico(i)}${l}</button>`).join('');
const NEED_RISK = ['order', 'contract', 'future'];
let ROUTE = '';
const render = (focus) => { const parts = (location.hash.slice(1) || 'home').split('/'); let [r, ...args] = parts; if (!R[r]) r = 'home'; tidy();
  const own = ownerOf(parts); if (own && own !== APP && location.protocol !== 'file:') { location.replace('/' + own + '/#' + parts.join('/')); return; }
  if (CX && r === 'order' && !A[args[0]]) r = 'home'; /* a coin is always chosen first */
  if (NEED_RISK.includes(r) && !S.opened) { history.replaceState(null, '', '#open'); try { sessionStorage.setItem('swipe.inv.next', parts.join('/')); } catch (e) {} r = 'open'; args = []; }
  else if (NEED_RISK.includes(r) && !S.risk) { history.replaceState(null, '', '#suitability'); try { sessionStorage.setItem('swipe.inv.next', parts.join('/')); } catch (e) {} r = 'suitability'; args = []; }
  const isTab = TABS.some(t => t[0] === r); const v = $('view');
  if (ROUTE.split('/')[0] !== r) CH = r === 'home' ? CH : null;
  v.innerHTML = offlineBar() + R[r](...args.map(decodeURIComponent)); v.className = (isTab ? 'tabs' : '') + (focus && r !== ROUTE.split('/')[0] ? ' enter' : '');
  tabbar.hidden = !isTab; tabbar.querySelectorAll('button').forEach(b => b.dataset.go === r ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  bindChart(); after[r] && after[r](...args);
  if (focus) { scrollTo(0, 0); const h = $('h1'); h && h.focus({preventScroll:true}); }
  ROUTE = parts.join('/'); };
const go = to => { if (location.hash === '#' + to) render(true); else location.hash = to; };
addEventListener('hashchange', () => render(true));
const rerender = () => { const y = scrollY; const f = document.activeElement; const sel = f && (f.id ? '#' + f.id : f.dataset && Object.keys(f.dataset).length ? `[data-${Object.keys(f.dataset)[0].replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${Object.values(f.dataset)[0]}"]` : null);
  render(false); scrollTo(0, y); if (sel) { const n = document.querySelector(sel); n && n.focus({preventScroll:true}); } };

/* ───────── per-screen behaviour ───────── */
const after = {};
const showErr = (id, msg) => { const e = $(id + 'Err'), i = $(id); if (!e) return; e.textContent = msg || ''; e.hidden = !msg; if (i) msg ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); };
let sT; after.search = () => { const q = $('q'); paintSearch();
  q.addEventListener('input', () => { Q = q.value; clearTimeout(sT); $('res').innerHTML = `<div class="skel" aria-hidden="true">${'<div class="row"><i></i><span><i></i><i></i></span></div>'.repeat(3)}</div><p class="vh" role="status">Searching</p>`; sT = setTimeout(paintSearch, 250); }); };
after.orderdetail = id => { $('cancelBtn')?.addEventListener('click', () => { const x = S.orders.find(o => o.id === id);
  openSheet(`<h2 id="sheetT">Cancel this order?</h2><p class="body">${esc(x.kind === 'option' ? x.desc : (x.side === 'buy' ? 'Buy ' : 'Sell ') + A[x.s].n)}. If part of it has already filled, that part stays.</p><div style="display:grid;gap:8px;margin-top:12px"><button type="button" class="btn primary" id="cYes">Cancel order</button><button type="button" class="btn secondary" id="cNo">Keep order</button></div>`);
  $('cNo').addEventListener('click', closeSheet);
  $('cYes').addEventListener('click', async () => { await API.cmd('/api/invest/orders/' + x.id + '/cancel', {}, null, {soft:true}); x.st = 'cancelled'; x.cwhen = 'Just now'; save(); closeSheet(); say('Order cancelled'); rerender(); }); }); };
after.watchlists = () => { const el = $('nwl'); el.addEventListener('input', () => { NWL = el.value; showErr('nwl', ''); });
  $('nwlGo').addEventListener('click', () => { const n = NWL.trim(); let m = ''; if (!n) m = 'Enter a name.'; else if (S.watchlists[n]) m = 'You already have a list with that name.'; else if (Object.keys(S.watchlists).length >= 8) m = 'You can have up to 8 lists.';
    if (m) { showErr('nwl', m); el.focus(); return; } S.watchlists[n] = []; S.wl = n; NWL = ''; save(); say(`List “${n}” created`); rerender(); }); };
after.open = () => { $('opNext')?.addEventListener('click', () => { const er = $('opErr');
  if (OPN.step === 0) { if (!OPN.us) { er.textContent = 'Choose an answer.'; er.hidden = false; return; } if (OPN.us === 'yes') { er.textContent = 'Contact support to continue as a US person.'; er.hidden = false; return; } OPN.step = 1; }
  else if (OPN.step === 1) { OPN.name = $('opName').value.trim(); OPN.sign = $('opSign').value.trim(); const bad1 = OPN.name.split(/\s+/).length < 2, bad2 = OPN.sign.toLowerCase() !== OPN.name.toLowerCase() || !OPN.sign;
    showErr('opName', bad1 ? 'Enter your first and last name.' : ''); showErr('opSign', bad1 ? '' : bad2 ? 'Type exactly the same name to sign.' : ''); if (bad1) return $('opName').focus(); if (bad2) return $('opSign').focus(); OPN.step = 2; }
  else if (OPN.step === 2) { document.querySelectorAll('[data-opag]').forEach(c => OPN.ag[c.dataset.opag] = c.checked); if (Object.values(OPN.ag).filter(Boolean).length < 3) { er.textContent = 'Accept all three to open your account.'; er.hidden = false; return; }
    S.opened = true; S.inbox.unshift({id:'o' + Date.now(), t:'Account open', d:'Your investment account is ready', go:'home', when:'Just now', read:false}); save(); OPN.step = 3; }
  render(true); }); };
after.order = () => { paintEst();
  $('oType')?.addEventListener('change', e => { O.type = e.target.value; if (O.type !== 'market') O.mode = 'qty'; rerender(); }); const map = {oAmt:v => (O.mode === 'amt' && O.type === 'market' && $('ticket').querySelector('.amtin span')) ? O.amt = v : O.q = v, oLim:v => O.lim = v, oStop:v => O.type === 'trail' ? O.trail = v : O.stop = v};
  for (const id of Object.keys(map)) { const el = $(id); if (el) el.addEventListener('input', () => { el.value = el.value.replace(/[^\d.,]/g, ''); map[id](el.value); showErr(id, ''); paintEst(); }); }
  $('toReview').addEventListener('click', () => { const e = orderErrors(); ['oAmt', 'oLim', 'oStop'].forEach(k => showErr(k, e[k])); const first = Object.keys(e)[0]; if (first) { $(first)?.focus(); return; } go('review'); }); };
after.review = () => $('place').addEventListener('click', placeOrder);
const placeOrder = async () => { const when = 'Just now';
  if (!LIVE()) { say('Trading is paused while prices are not live. Nothing was sent.'); return; }
  if (O.kind === 'option') { const c = optFromKey(O.k); const credit = ['cc', 'csp', 'pcs'].includes(c.st); const fees = FEE * c.legs.length * O.q;
    const ex = S.opts.find(o => o.k === O.k);
    /* the server fills at its own price (the limit only guards against a worse one) */
    const srv = await API.cmd('/api/invest/options', {key:O.k, qty:O.q, price:O.lim, close:!!O.close}, (f, m) => say(m)); if (!srv) return;
    if (srv.price != null) O.lim = +srv.price; const cash = O.lim * 100 * O.q;
    if (O.close) { if (ex) { ex.q -= O.q; if (ex.q <= 0) S.opts = S.opts.filter(o => o !== ex); } S.cashUSD += credit ? -cash - fees : cash - fees; }
    else { if (ex) { ex.c = (ex.c * ex.q + O.lim * O.q) / (ex.q + O.q); ex.q += O.q; } else S.opts.push({k:O.k, q:O.q, c:O.lim}); S.cashUSD += credit ? cash - fees : -cash - fees; }
    const desc = `${O.close ? 'Close' : STRATS[c.st].n.replace(/s$/, '')} $${c.K} ${c.call ? 'call' : 'put'}, ${EXP[c.e][0]}`;
    S.orders.unshift({id:'O-' + (30419 + S.orders.length), s:c.s, kind:'option', desc:desc + ' × ' + O.q, type:'limit', lim:O.lim, st:'filled', px:O.lim, when, cur:'$'});
    LAST = {kind:'option', s:c.s, title:'Options order filled', sub:desc + '. It now shows in your portfolio.', rows:[['Contracts', O.q], ['Price', money(O.lim, '$') + ' a share'], ['Fees', money(fees, '$')]]};
  } else if (O.kind === 'future') { const a = A[O.s]; const notional = a.p * a.mult * O.q, mg = notional * a.mr, fee = Math.max(notional * .0002, 2.5);
    if (!(await API.cmd('/api/invest/cash', {kind:'future', currency:'TRY', amount:-Math.round((mg + fee) * 100) / 100, ref:a.s}, (f, m) => say(m)))) return;
    S.futs.push({s:a.s, q:O.q, side:O.side, c:a.p, m:mg}); S.cashTRY -= mg + fee; S.orders.unshift({id:'O-' + (30419 + S.orders.length), s:a.s, side:O.side === 'long' ? 'buy' : 'sell', type:'market', q:O.q, st:'filled', px:a.p, when, cur:'₺'});
    LAST = {kind:'future', s:a.s, title:'Futures position opened', sub:`${O.q} ${O.side} ${a.n}. Gains and losses settle to your lira cash every evening.`, rows:[['Price', money(a.p, '₺', pdp(a))], ['Margin held', money(mg, '₺')], ['Commission', money(fee, '₺')]]};
  } else { const k = orderCalc(); const a = k.a; const st = marketStatus(a.m); const fill = O.type === 'market' && (st.open || a.t === 'crypto') && !halted(a);
    const id = 'O-' + (30419 + S.orders.length);
    /* price collar: a limit far through the market is rejected, like an exchange would */
    const far = O.type === 'limit' && (O.side === 'buy' ? k.ref > a.p * 1.1 : k.ref < a.p * .9);
    if (far) { S.orders.unshift({id, s:a.s, side:O.side, type:'limit', q:+k.q.toFixed(6), lim:k.ref, st:'rejected', why:'Price more than 10% away from the market', when, cur:k.c}); save();
      LAST = {kind:'rejected', s:a.s, title:'Order rejected', sub:`Your limit of ${money(k.ref, k.c)} is more than 10% ${O.side === 'buy' ? 'above' : 'below'} the market price of ${price(a)}. Exchanges reject these to protect you from typing mistakes. Nothing was bought or sold.`, rows:[['Order number', id], ['Status', 'Rejected']]};
      history.replaceState(null, '', '#placed'); render(true); return; }
    const srv = await API.cmd('/api/invest/orders', {id, symbol:a.s, side:O.side, type:O.type, q:k.q, amount:O.mode === 'amt' && O.type === 'market' ? k.amt : null,
      limit:O.type !== 'market' ? k.ref : null, fill, total:Math.round(k.tot * 100) / 100}, (f, m) => say(m)); if (!srv) return;
    S.orders.unshift({id, s:a.s, side:O.side, type:TYPES.find(t => t[0] === O.type)[1].toLowerCase(), q:+k.q.toFixed(6), lim:O.type !== 'market' ? k.ref : null, px:fill ? a.p : null, st:fill ? 'filled' : O.type === 'market' ? 'queued' : 'open', when, cur:k.c});
    if (fill) { const key = k.c === '$' ? 'cashUSD' : k.c === '€' ? 'cashEUR' : 'cashTRY'; S[key] += O.side === 'buy' ? -k.tot : k.tot;
      const p = S.pos[a.s]; if (O.side === 'buy') { if (p) { p.c = (p.c * p.q + a.p * k.q) / (p.q + k.q); p.q = +(p.q + k.q).toFixed(6); } else S.pos[a.s] = {q:+k.q.toFixed(6), c:a.p}; }
      else if (p) { p.q = +(p.q - k.q).toFixed(6); if (p.q <= 1e-6) delete S.pos[a.s]; } }
    S.inbox.unshift({id:'n' + Date.now(), t:fill ? 'Order filled' : 'Order received', d:`${O.side === 'buy' ? 'Buy' : 'Sell'} ${a.n}${fill ? ' at ' + money(a.p, k.c, pdp(a)) : ''}`, go:'orderdetail/' + id, when, read:false});
    LAST = {kind:'asset', s:a.s, title:fill ? `${O.side === 'buy' ? 'Bought' : 'Sold'} ${a.n}` : 'Order received', sub:fill ? `${qfmt(+k.q.toFixed(6))} ${a.t === 'crypto' ? a.s : 'shares'} at ${money(a.p, k.c, pdp(a))}.` : halted(a) ? 'Trading is halted. Your order waits and is sent when trading resumes.' : O.type === 'market' ? 'The market is closed. Your order waits and fills at the next open.' : 'Your order is open and fills only at your price or better.',
      rows:[['Order number', id], ['Total', money(k.tot, k.c)], ['Status', fill ? 'Filled' : O.type === 'market' ? 'Waiting for market open' : 'Open']]}; }
  save(); O = null; history.replaceState(null, '', '#placed'); render(true); };
after.chain = () => {};
after.contract = (s, e, st, K) => { const el = $('cLim'); if (el) el.addEventListener('change', () => { const v = num(el.value); if (v > 0) { CQ.lim = +v.toFixed(2); rerender(); } else showErr('cLim', 'Enter a price above $0.'); });
  const rv = (close) => { const v = num($('cLim').value); if (!(v > 0)) { showErr('cLim', 'Enter a price above $0.'); $('cLim').focus(); return; }
    const c = optFromKey(`${s}|${e}|${st}|${K}`); const held = S.pos[s]?.q || 0;
    if (!close && c.st === 'cc' && held < 100 * CQ.q) { showErr('cLim', `Covered calls need ${100 * CQ.q} shares. You have ${qfmt(held)}.`); return; }
    if (!close && c.st === 'csp' && S.cashUSD < c.K * 100 * CQ.q) { showErr('cLim', `Cash-secured puts need ${money(c.K * 100 * CQ.q, '$')} set aside. You have ${money(S.cashUSD, '$')}.`); return; }
    if (!close && ['lc', 'lp', 'cds'].includes(c.st) && S.cashUSD < v * 100 * CQ.q + FEE * c.legs.length * CQ.q) { showErr('cLim', `That is more than your buying power of ${money(S.cashUSD, '$')}.`); return; }
    if (close) { const own = S.opts.find(o => o.k === c.k); CQ.q = Math.min(CQ.q, own.q); }
    O = {kind:'option', k:c.k, q:CQ.q, lim:+v.toFixed(2), close}; go('review'); };
  $('optReview')?.addEventListener('click', () => rv(false)); $('optClose')?.addEventListener('click', () => rv(true)); };
after.future = s => { const a = A[s] || A.XU030F; $('futAck').addEventListener('change', ev => { S.futAck = ev.target.checked; save(); showErr('fut', ''); });
  $('futGo').addEventListener('click', () => { const er = $('futErr');
    if (S.lvl < 2) { er.textContent = 'Futures need level 2 approval or higher. Apply first.'; er.hidden = false; return; }
    if (!$('futAck').checked) { er.textContent = 'Confirm that you understand leverage first.'; er.hidden = false; $('futAck').focus(); return; }
    const mg = a.p * a.mult * FO.q * a.mr; if (mg > S.cashTRY) { er.textContent = `Margin of ${money(mg, '₺')} is more than your lira cash of ${money(S.cashTRY, '₺')}.`; er.hidden = false; return; }
    O = {kind:'future', s:a.s, side:FO.side, q:FO.q}; go('review'); }); };
after.approval = () => { $('apNext')?.addEventListener('click', () => { const er = $('apErr'); const fail = m => { er.textContent = m; er.hidden = false; };
  if (AP.step === 0) { if (!AP.exp || !AP.freq) return fail('Answer both questions.'); AP.step = 1; }
  else if (AP.step === 1) { if (QUIZ.some((q, i) => AP.ans['q' + i] == null)) return fail('Answer all three questions.'); const wrong = QUIZ.filter((q, i) => +AP.ans['q' + i] !== q.a).length; if (wrong) return fail(`${wrong} answer${wrong > 1 ? 's are' : ' is'} not right. Read the question again; you can try as often as you need.`); AP.step = 2; }
  else if (AP.step === 2) { if (!$('apAck').checked) return fail('Confirm that you have read the risk statement.'); AP.ack = true;
    S.lvl = AP.exp === 'none' ? 1 : AP.exp === 'lt1' || AP.freq !== '10p' ? 2 : 3; save(); AP.step = 3; }
  render(true); }); };
after.suitability = () => $('rpGo').addEventListener('click', () => { if (['h', 'l', 'k'].some(k => !RP[k])) { const e = $('rpErr'); e.textContent = 'Answer all three questions.'; e.hidden = false; return; }
  const sc = +RP.h + +RP.l + +RP.k; S.risk = sc <= 4 ? 'Cautious' : sc <= 7 ? 'Balanced' : 'Growth'; save(); say('Your risk profile: ' + S.risk); let n = null; try { n = sessionStorage.getItem('swipe.inv.next'); sessionStorage.removeItem('swipe.inv.next'); } catch (e) {} RP = {}; go(n || 'account'); });
after.recurring = s => { const a = A[s] || A.SPY; const el = $('rcAmt'); el.addEventListener('input', () => { el.value = el.value.replace(/[^\d.]/g, ''); RC.amt = el.value; showErr('rcAmt', ''); });
  $('rcGo').addEventListener('click', () => { const v = num(RC.amt); const c = a.t === 'crypto' ? '$' : CUR(a); const min = c === '₺' ? 100 : 5;
    if (v < min) { $('rcErr').textContent = `The smallest amount is ${money(min, c, 0)}.`; $('rcErr').hidden = false; el.setAttribute('aria-invalid', 'true'); el.focus(); return; }
    S.plans.push({s:a.s, amt:v, f:RC.f, src:RC.src}); save(); say(`Plan started: ${money(v, c, 0)} ${RC.f.toLowerCase()} into ${a.n}`); RC = {}; rerender(); }); };
after.alert = s => { $('alS').addEventListener('change', ev => go('alert/' + ev.target.value)); const el = $('alV'); el.addEventListener('input', () => { el.value = el.value.replace(/[^\d.]/g, ''); AL.v = el.value; showErr('alV', ''); });
  $('alGo').addEventListener('click', () => { const a = A[AL.s]; const v = num(AL.v); const e = $('alErr'); let m = '';
    if (!(v > 0)) m = 'Enter a value.'; else if (AL.k === 'above' && v <= a.p) m = `Choose a price above the current ${price(a)}.`; else if (AL.k === 'below' && v >= a.p) m = `Choose a price below the current ${price(a)}.`; else if (AL.k === 'move' && v > 50) m = 'Choose 50% or less.';
    if (m) { e.textContent = m; e.hidden = false; el.setAttribute('aria-invalid', 'true'); el.focus(); return; }
    S.alerts.push({s:AL.s, k:AL.k, v}); save(); say('Alert saved'); AL = {}; go('alerts'); }); };
after.ipo = id => { const x = IPOS[id] || IPOS.ENRJ; const el = $('ipoL'); if (!el) return; el.addEventListener('input', () => { el.value = el.value.replace(/\D/g, ''); IP.lots = el.value; showErr('ipoL', ''); });
  $('ipoGo').addEventListener('click', async () => { const n = +IP.lots; let m = ''; if (!n) m = 'Enter the number of lots.'; else if (n > 2000) m = 'Individuals can request up to 2,000 lots.'; else if (n * x.p > S.cashTRY) m = `That needs ${money(n * x.p, '₺')}. Your lira cash is ${money(S.cashTRY, '₺')}.`;
    if (m) { $('ipoErr').textContent = m; $('ipoErr').hidden = false; el.setAttribute('aria-invalid', 'true'); el.focus(); return; }
    if (!(await API.cmd('/api/invest/cash', {kind:'ipo', currency:'TRY', amount:-Math.round(n * x.p * 100) / 100, ref:x.n}, (f, m) => { $('ipoErr').textContent = m; $('ipoErr').hidden = false; }))) return;
    S.cashTRY -= n * x.p; S.transfers.unshift({t:`Held for ${x.n} offering, ${n} lots`, v:'−' + money(n * x.p, '₺'), when:'Just now'}); save(); IP = {lots:''}; say(`Request sent for ${n} lots. We hold ${money(n * x.p, '₺')} until allocation.`); go('activity'); }); };
after.deposit = () => { const el = $('dpAmt'); el.addEventListener('input', () => { el.value = el.value.replace(/[^\d.]/g, ''); DP.amt = el.value; showErr('dpAmt', ''); const v = num(DP.amt), sp = .002, rate = DP.dir === 'in' ? FX.USD * (1 + sp) : FX.USD * (1 - sp); $('dpEst').querySelector('.tot dd').textContent = DP.dir === 'in' ? money(v / rate, '$') : money(v * rate, '₺'); });
  $('dpGo').addEventListener('click', async () => { const v = num(DP.amt), sp = .002; const have = DP.dir === 'in' ? S.cashTRY : S.cashUSD; let m = '';
    if (!(v > 0)) m = 'Enter an amount.'; else if (v > have) m = `You have ${DP.dir === 'in' ? money(have, '₺') : money(have, '$')}.`;
    if (m) { $('dpErr').textContent = m; $('dpErr').hidden = false; el.setAttribute('aria-invalid', 'true'); el.focus(); return; }
    if (!(await API.cmd('/api/invest/cash/convert', {dir:DP.dir, amount:v}, (f, m) => { $('dpErr').textContent = m; $('dpErr').hidden = false; }))) return;
    if (DP.dir === 'in') { const got = v / (FX.USD * (1 + sp)); S.cashTRY -= v; S.cashUSD += got; S.transfers.unshift({t:`Converted ${money(v, '₺')} to dollars`, v:'+' + money(got, '$'), when:'Just now'}); say(`Converted. ${money(got, '$')} added to your buying power.`); }
    else { const got = v * FX.USD * (1 - sp); S.cashUSD -= v; S.cashTRY += got; S.transfers.unshift({t:`Converted ${money(v, '$')} to lira`, v:'+' + money(got, '₺'), when:'Just now'}); say(`Converted. ${money(got, '₺')} added to your lira cash.`); }
    save(); DP.amt = ''; go('home'); }); };
after.stake = s => { $('stakeGo').addEventListener('click', () => { if (!$('stakeAck').checked) { $('stakeErr').hidden = false; $('stakeAck').focus(); return; } say(`Staking started. Rewards begin within a day.`); go('coin/' + s); }); };
after.margin = () => $('mgGo').addEventListener('click', () => { if (!S.margin && !$('mgAck').checked) { $('mgErr').hidden = false; $('mgAck').focus(); return; } S.margin = !S.margin; save(); say(S.margin ? 'Margin is on' : 'Margin is off'); go('account'); });
after.roundups = () => $('ptsGo').addEventListener('click', () => { if (!S.points) return say('You have no points to convert'); const tl = S.points / 100; S.points = 0; S.transfers.unshift({t:'Points converted to S&P 500 ETF', v:money(tl, '₺'), when:'Just now'}); save(); say(`Converting ${money(tl, '₺')} of points at the next market price`); rerender(); });

/* ───────── global clicks ───────── */
document.addEventListener('click', e => { const t = e.target.closest('button,a'); if (!t || sheet.contains(t) && !t.dataset.go) return; const d = t.dataset;
  if (d.go != null) { e.preventDefault(); return go(d.go); }
  if (d.back != null) { const w = {open:OPN, approval:AP}[location.hash.slice(1).split('/')[0]]; if (w && w.step > 0 && w.step < 3) { w.step--; return render(true); }
    return history.length > 1 ? history.back() : go('home'); }
  if (d.msg) return say(d.msg);
  if (d.range) { CH.r = d.range; return paintChart(); }
  if (d.ccy) { S.ccy = d.ccy; save(); return rerender(); }
  if (d.hide != null) { S.hide = !S.hide; save(); return rerender(); }
  if (d.watch) { const l = WL(), i = l.indexOf(d.watch); i < 0 ? l.push(d.watch) : l.splice(i, 1); save(); say(i < 0 ? `Added to “${wlName()}”` : `Removed from “${wlName()}”`); return rerender(); }
  if (d.seg) { MSEG = d.seg; return rerender(); }
  if (d.move) { MOVE = d.move; return rerender(); }
  if (d.side) { O.side = d.side; O.q = ''; O.amt = ''; return rerender(); }
  if (d.otype) { O.type = d.otype; if (O.type !== 'market') O.mode = 'qty'; return rerender(); }
  if (d.mode) { O.mode = d.mode; return rerender(); }
  if (d.tif) { O.tif = d.tif; return rerender(); }
  if (d.ext != null) { O.ext = !O.ext; return rerender(); }
  if (d.strat) { OC.st = d.strat; return rerender(); }
  if (d.exp) { OC.e = +d.exp; return rerender(); }
  if (d.cq) { CQ.q = Math.max(1, Math.min(50, CQ.q + +d.cq)); return rerender(); }
  if (d.fq) { FO.q = Math.max(1, Math.min(20, FO.q + +d.fq)); return rerender(); }
  if (d.fside) { FO.side = d.fside; return rerender(); }
  if (d.ap) { if (d.ap === 'exp' || d.ap === 'freq') AP[d.ap] = d.v; else AP.ans[d.ap] = d.v; return rerender(); }
  if (d.rp) { RP[d.rp] = d.v; return rerender(); }
  if (d.rcf) { RC.f = d.rcf; return rerender(); }
  if (d.rcs) { RC.src = d.rcs; return rerender(); }
  if (d.alk) { AL.k = d.alk; return rerender(); }
  if (d.cal) { CAL = d.cal; return rerender(); }
  if (d.cmp) { CMP = d.cmp; return rerender(); }
  if (d.dir) { DP.dir = d.dir; DP.amt = ''; return rerender(); }
  if (d.act) { ACT = d.act; return rerender(); }
  if (d.sw) { S[d.sw] = !S[d.sw]; save(); say(t.querySelector('b').textContent + (S[d.sw] ? ' on' : ' off')); return rerender(); }
  if (d.cancel) { API.cmd('/api/invest/orders/' + d.cancel + '/cancel', {}, null, {soft:true}); const o = S.orders.find(x => x.id === d.cancel); o.st = 'cancelled'; save(); say('Order cancelled'); return rerender(); }
  if (d.delalert) { S.alerts.splice(+d.delalert, 1); save(); say('Alert removed'); return rerender(); }
  if (d.delplan) { S.plans.splice(+d.delplan, 1); save(); say('Plan stopped'); return rerender(); }
  if (d.ptab) { S.ptab = d.ptab; save(); return rerender(); }
  if (d.wl) { S.wl = d.wl; save(); return rerender(); }
  if (d.ctype) { S.ctype = d.ctype; save(); return rerender(); }
  if (d.ocv) { OC.v = d.ocv; if (d.ocv === 'both' && !['lc', 'lp'].includes(OC.st)) OC.st = 'lc'; return rerender(); }
  if (d.cact) { CACT = d.cact; return rerender(); }
  if (d.actf) { S.actf = d.actf; save(); return rerender(); }
  if (d.ret) { RET = d.ret; return rerender(); }
  if (d.readall != null) { S.inbox.filter(mine).forEach(n => n.read = true); save(); say('All marked as read'); return rerender(); }
  if (d.note) { const n = S.inbox.find(x => x.id === d.note); n.read = true; save(); return go(n.go); }
  if (d.wmove) { const [i, dir] = d.wmove.split('|').map(Number); const l = WL(); const j = i + dir; [l[i], l[j]] = [l[j], l[i]]; save(); return rerender(); }
  if (d.wdel) { S.watchlists[S.wl] = WL().filter(x => x !== d.wdel); save(); say(`Removed from “${S.wl}”`); return rerender(); }
  if (d.wldel != null) { const n = S.wl; delete S.watchlists[n]; S.wl = Object.keys(S.watchlists)[0]; save(); say(`List “${n}” deleted`); return rerender(); }
  if (d.opn) { OPN[d.opn] = d.v; return rerender(); }
  if (d.themeSet) { S.theme = d.themeSet; save(); applyTheme(); return rerender(); }
  if (d.sim) { S.sim[d.sim] = !S.sim[d.sim]; save(); say(t.querySelector('b').textContent + (S.sim[d.sim] ? ' on' : ' off')); return rerender(); }
  if (d.newuser != null) { S = Object.assign(structuredClone(DEF), structuredClone(NEWUSER)); save(); OPN = {step:0, us:null, name:'', sign:'', ag:{}}; say('Now showing a new user'); return go('home'); }
  if (d.quick != null) { const a = A[O.s], c = CUR(a); const amtMode = O.mode === 'amt' && O.type === 'market' && (a.m === 'US' || a.m === 'EU' || a.t === 'crypto' || a.t === 'fund'); const pos = S.pos[a.s];
    const bp = c === '$' ? S.cashUSD : c === '€' ? S.cashEUR : S.cashTRY; const ask = bidAsk(a)[1]; let v = d.quick;
    if (v.startsWith('p')) { const q = (pos?.q || 0) * +v.slice(1) / 100; v = a.m === 'BIST' ? Math.floor(q) : +q.toFixed(6); if (amtMode) { O.mode = 'qty'; } O.q = String(v); }
    else if (v === 'max') { const fee = a.t === 'crypto' ? .005 : a.m === 'BIST' ? .0004 : 0; if (amtMode) O.amt = (Math.floor(bp / (1 + fee) * 100) / 100).toFixed(2); else { const q = bp / (ask * (1 + fee)); O.q = String(a.m === 'BIST' || !(a.m === 'US' || a.m === 'EU' || a.t === 'crypto') ? Math.floor(q) : Math.floor(q * 1e4) / 1e4); } }
    else amtMode ? O.amt = v : O.q = v;
    return rerender(); }
  if (d.reset != null) { S = structuredClone(DEF); save(); AP = {step:0, ans:{}}; applyTheme(); say('Demo reset'); return go('home'); }
});

/* ───────── live prices: open markets tick; flashes are skipped under reduced motion ───────── */
for (const a of Object.values(A)) a.pc = a.p / (1 + a.ch / 100);
const tickOnce = () => { if (!LIVE() || document.hidden) { document.querySelectorAll('[data-upd]').forEach(e => { e.textContent = updText(); e.classList.toggle('warn', !LIVE()); }); return; }
  lastUpd = new Date(); const moved = new Set();
  for (const a of Object.values(A)) { if (a.t === 'fund' || a.s === 'USDT' || halted(a)) continue; const m = a.m === 'VIOP' ? 'BIST' : a.m; if (!marketStatus(m).open) continue;
    a.p = +(a.p * (1 + (Math.random() - .5) * .0016)).toFixed(a.dp ?? 2); a.ch = (a.p / a.pc - 1) * 100; moved.add(a.s); }
  const flash = el => { el.classList.remove('fl'); void el.offsetWidth; el.classList.add('fl'); };
  document.querySelectorAll('[data-px]').forEach(e => { const a = A[e.dataset.px]; if (moved.has(a.s)) { e.textContent = price(a); flash(e); } });
  document.querySelectorAll('[data-ch]').forEach(e => { const a = A[e.dataset.ch]; if (moved.has(a.s)) { e.textContent = pct(a.ch); e.className = cls(a.ch); } });
  document.querySelectorAll('[data-pv]').forEach(e => { const a = A[e.dataset.pv]; if (moved.has(a.s)) e.textContent = dmoney(+e.dataset.q * a.p, CUR(a)); });
  document.querySelectorAll('[data-upd]').forEach(e => { e.textContent = updText(); e.classList.remove('warn'); });
  if (CH && CH.i == null && document.activeElement !== $('chart') && (moved.has(CH.key) || (CH.key === '__pf' && POS().some(([k]) => moved.has(k))))) paintChart(); };
setInterval(tickOnce, 4000);
addEventListener('online', () => rerender()); addEventListener('offline', () => rerender());


/* ───────── SwipeCrypto additions (Binance TR, Coinbase, Paribu): convert, receive, send with address book, networks, travel rule ───────── */
const NETS = {BTC:[['Bitcoin', 0.00002, '10–60 min', /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$/]], ETH:[['Ethereum (ERC-20)', 0.0012, '2–5 min', /^0x[a-fA-F0-9]{40}$/]], SOL:[['Solana', 0.000005, 'Under 1 min', /^[1-9A-HJ-NP-Za-km-z]{32,44}$/]], AVAX:[['Avalanche C-Chain', 0.01, 'Under 1 min', /^0x[a-fA-F0-9]{40}$/]], USDT:[['Tron (TRC-20)', 1, '1–3 min', /^T[1-9A-HJ-NP-Za-km-z]{33}$/], ['Ethereum (ERC-20)', 3.5, '2–5 min', /^0x[a-fA-F0-9]{40}$/]]};
const ADDR_IN = {BTC:'bc1q9h7k3x2v8l0m4n6p5r2t8w3y7z0a4s6d8f9g2', ETH:'0x7A3f9c21B84e0D5a6C1b2E3f4A5b6C7d8E9f0A1B', SOL:'7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', AVAX:'0x7A3f9c21B84e0D5a6C1b2E3f4A5b6C7d8E9f0A1B', USDT:'TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE'};
if (!S.book) S.book = [{n:'My hardware wallet', s:'BTC', net:'Bitcoin', a:'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh', own:true, added:NOW0() - 864e5 * 30}];
function NOW0() { return Date.now(); }
const cryptoList = () => Object.values(A).filter(a => a.t === 'crypto');
let CV = {from:null, to:'ETH', amt:''};
R.convert = () => { if (!CV.from) { CV.from = cryptoList().find(a => S.pos[a.s])?.s || 'BTC'; if (CV.to === CV.from) CV.to = cryptoList().find(a => a.s !== CV.from).s; } const f = A[CV.from], t = A[CV.to]; const have = S.pos[f.s]?.q || 0; const v = num(CV.amt); const spread = 0.005; const out = v ? v * f.p * (1 - spread) / t.p : 0;
  return bar('Convert') + riskBanner(CRYPTO_RISK, true) + `<div class="pad"><h2 class="h">Swap one coin for another</h2><p class="body">One step, no selling to lira in between. The rate is fixed for 15 seconds after you review.</p>
  <div class="field"><label for="cvFrom">From</label><span class="selw"><select id="cvFrom" class="inp">${cryptoList().map(a => `<option value="${a.s}"${a.s === CV.from ? ' selected' : ''}>${esc(a.n)} · you have ${qfmt(S.pos[a.s]?.q || 0)}</option>`).join('')}</select></span></div>
  <div class="field"><label for="cvAmt">Amount in ${f.s}</label><input id="cvAmt" class="inp" inputmode="decimal" autocomplete="off" value="${esc(CV.amt)}" aria-describedby="cvAmtErr"><p class="err" id="cvAmtErr" hidden></p>
  <div class="chips" role="group" aria-label="Quick amounts" style="margin-top:8px">${[['25%', .25], ['50%', .5], ['All', 1]].map(([l, k]) => `<button type="button" class="chip" data-cvq="${k}">${l}</button>`).join('')}</div></div>
  <button type="button" class="btn quiet" data-cvswap style="min-height:44px;margin:0 0 12px">${ico(I.swap)}Swap direction</button>
  <div class="field"><label for="cvTo">To</label><span class="selw"><select id="cvTo" class="inp">${cryptoList().filter(a => a.s !== CV.from).map(a => `<option value="${a.s}"${a.s === CV.to ? ' selected' : ''}>${esc(a.n)}</option>`).join('')}</select></span></div>
  <dl class="kv"><div><dt>You get about</dt><dd id="cvOut" aria-live="polite">${out ? qfmt(+out.toFixed(6)) + ' ' + t.s : '—'}</dd></div><div><dt>Rate</dt><dd>1 ${f.s} = ${qfmt(+(f.p / t.p).toFixed(6))} ${t.s}</dd></div><div><dt>Spread</dt><dd>0.50%, included</dd></div><div><dt>Available</dt><dd>${qfmt(have)} ${f.s}</dd></div></dl></div>${note()}
  <div class="dock"><button type="button" class="btn primary" id="cvGo"${LIVE() ? '' : ' disabled'}>Review conversion</button></div>`; };
after.convert = () => { $('cvFrom').addEventListener('change', e => { CV.from = e.target.value; if (CV.to === CV.from) CV.to = cryptoList().find(a => a.s !== CV.from).s; CV.amt = ''; rerender(); });
  $('cvTo').addEventListener('change', e => { CV.to = e.target.value; rerender(); });
  $('cvAmt').addEventListener('input', e => { CV.amt = e.target.value; const v = num(CV.amt), f = A[CV.from], t = A[CV.to]; $('cvOut').textContent = v > 0 ? qfmt(+(v * f.p * 0.995 / t.p).toFixed(6)) + ' ' + t.s : '—'; });
  $('cvGo').addEventListener('click', () => { CV.amt = $('cvAmt').value; const v = num(CV.amt), have = S.pos[CV.from]?.q || 0;
    if (!v || v <= 0) return showErr('cvAmt', 'Enter an amount.'); if (v > have + 1e-12) return showErr('cvAmt', `You have ${qfmt(have)} ${CV.from}.`);
    const f = A[CV.from], t = A[CV.to]; const out = v * f.p * 0.995 / t.p;
    openSheet(`<h2 id="sheetT">Confirm conversion</h2><dl class="kv" style="margin-top:12px"><div><dt>You give</dt><dd>${qfmt(v)} ${f.s}</dd></div><div><dt>You get</dt><dd>${qfmt(+out.toFixed(6))} ${t.s}</dd></div><div><dt>Value</dt><dd>${money(v * f.p, '$')}</dd></div><div><dt>Spread</dt><dd>${money(v * f.p * 0.005, '$')}</dd></div></dl><p class="body" style="margin-top:8px">Crypto conversions are final once confirmed.</p><div style="display:grid;gap:8px"><button type="button" class="btn primary" id="cvYes">Convert</button><button type="button" class="btn secondary" id="cvNo">Cancel</button></div>`);
    $('cvNo').onclick = closeSheet;
    $('cvYes').onclick = async () => { if (!(await API.cmd('/api/invest/crypto/convert', {from:f.s, to:t.s, qty:v}, (fl, m) => { closeSheet(); showErr('cvAmt', m); }))) return; const pf = S.pos[f.s]; pf.q -= v; if (pf.q < 1e-9) delete S.pos[f.s]; const pt = S.pos[t.s] || (S.pos[t.s] = {q:0, c:t.p}); pt.c = (pt.c * pt.q + v * f.p) / (pt.q + out); pt.q += out;
      S.orders.unshift({id:'O-' + (30419 + S.orders.length), s:t.s, side:'buy', type:'convert', q:+out.toFixed(6), px:t.p, st:'filled', when:'Just now', desc:`Converted ${qfmt(v)} ${f.s}`});
      save(); closeSheet(); CV.amt = ''; say(`Converted to ${qfmt(+out.toFixed(6))} ${t.s}`); go('coin/' + t.s); }; }); };
on2('cvq', k => { CV.amt = String(+((S.pos[CV.from]?.q || 0) * +k).toFixed(8)); rerender(); });
on2('cvswap', () => { const f = CV.from; CV.from = CV.to; CV.to = f; CV.amt = ''; rerender(); });

let RNET = 0;
R.receive = s => { const a = A[s] || A.BTC; const nets = NETS[a.s]; const n = nets[Math.min(RNET, nets.length - 1)];
  return bar('Receive ' + esc(a.n)) + riskBanner(CRYPTO_RISK, true) + `<div class="pad">${nets.length > 1 ? `<div class="field" style="margin-top:16px"><span class="lbl" id="rnl">Network</span><div class="seg" role="group" aria-labelledby="rnl">${nets.map((x, i) => `<button type="button" data-rnet="${i}" aria-pressed="${i === RNET}">${x[0]}</button>`).join('')}</div></div>` : ''}
  <p class="risk strong">Only send ${a.s} on the ${n[0]} network to this address. Coins sent on another network are lost and cannot be recovered.</p>
  <div class="card" style="margin-top:12px;text-align:center"><svg viewBox="0 0 21 21" width="168" height="168" role="img" aria-label="QR code for your ${a.s} address" shape-rendering="crispEdges">${qr(ADDR_IN[a.s])}</svg>
  <small style="margin-top:12px">Your ${a.s} address · ${n[0]}</small><b style="word-break:break-all;font:500 15px var(--font-body)">${ADDR_IN[a.s]}</b>
  <div style="display:flex;gap:8px;margin-top:12px"><button type="button" class="btn secondary" style="flex:1" data-msg="Address copied">Copy address</button><button type="button" class="btn secondary" style="flex:1" data-msg="Share sheet opened">Share</button></div></div>
  <dl class="kv" style="margin-top:12px"><div><dt>Arrives after</dt><dd>${a.s === 'BTC' ? '2 confirmations' : '12 confirmations'}</dd></div><div><dt>Minimum deposit</dt><dd>${a.s === 'USDT' ? '1 USDT' : 'None'}</dd></div><div><dt>Source of funds</dt><dd>We may ask, as Turkish law requires</dd></div></dl></div>${note()}`; };
on2('rnet', i => { RNET = +i; rerender(); });
const qr = str => { let h = 0; for (const c of str) h = (h * 31 + c.charCodeAt(0)) >>> 0; const rnd = () => (h = (h * 1103515245 + 12345) >>> 0) / 4294967296; let out = '';
  const finder = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="var(--ink)"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="var(--bg)"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="var(--ink)"/>`;
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) { if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue; if (rnd() < .5) out += `<rect x="${x}" y="${y}" width="1" height="1" fill="var(--ink)"/>`; }
  return `<rect width="21" height="21" fill="var(--bg)"/>` + out + finder(0, 0) + finder(14, 0) + finder(0, 14); };

let SD = {};
R.send = s => { const a = A[s] || A.BTC; SD = SD.s === a.s ? SD : {s:a.s, net:0, to:'', amt:'', book:null, who:'self', name:'', vasp:''}; const nets = NETS[a.s]; const n = nets[SD.net]; const have = S.pos[a.s]?.q || 0;
  const book = S.book.filter(b => b.s === a.s);
  return bar('Send ' + esc(a.n)) + riskBanner(CRYPTO_RISK, true) + `<div class="pad"><p class="body" style="margin-top:16px">Crypto transfers cannot be reversed. Check the address and network twice.</p>
  ${book.length ? `<div class="sh"><h2>Address book</h2><button type="button" class="more" data-go="whitelist">Manage</button></div><div role="radiogroup" aria-label="Saved addresses">${book.map((b, i) => `<button type="button" class="opt" role="radio" data-sdbook="${S.book.indexOf(b)}" aria-checked="${SD.book === S.book.indexOf(b)}"><span class="rd" aria-hidden="true"></span><span style="flex:1"><b style="display:block;font-weight:500">${esc(b.n)}</b><small style="display:block;color:var(--mute);font-size:13px;word-break:break-all">${esc(b.a.slice(0, 10))}…${esc(b.a.slice(-6))} · ${esc(b.net)}</small></span></button>`).join('')}</div>` : ''}
  ${nets.length > 1 ? `<div class="field"><span class="lbl" id="snl">Network</span><div class="seg" role="group" aria-labelledby="snl">${nets.map((x, i) => `<button type="button" data-snet="${i}" aria-pressed="${i === SD.net}">${x[0]}</button>`).join('')}</div></div>` : ''}
  <div class="field"><label for="sdTo">${SD.book != null ? 'Or paste a new address' : 'Address'}</label><input id="sdTo" class="inp" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(SD.to)}" aria-describedby="sdToErr"><p class="err" id="sdToErr" hidden></p></div>
  <div class="field"><label for="sdAmt">Amount in ${a.s}</label><input id="sdAmt" class="inp" inputmode="decimal" autocomplete="off" value="${esc(SD.amt)}" aria-describedby="sdAmtErr"><span class="hint" style="margin-top:6px">Available ${qfmt(have)} ${a.s} · network fee ${n[1]} ${a.s} · arrives in ${n[2]}</span><p class="err" id="sdAmtErr" hidden></p></div>
  <div class="sh"><h2>Who receives it</h2></div><p class="body">Turkish travel rule: we must record who you send crypto to.</p>
  <div role="radiogroup" aria-label="Recipient">${[['self', 'My own wallet'], ['person', 'Another person'], ['exchange', 'An account at another exchange']].map(([k, l]) => `<button type="button" class="opt" role="radio" data-sdwho="${k}" aria-checked="${SD.who === k}"><span class="rd" aria-hidden="true"></span>${l}</button>`).join('')}</div>
  ${SD.who !== 'self' ? `<div class="field"><label for="sdName">Recipient’s full name</label><input id="sdName" class="inp" autocomplete="off" value="${esc(SD.name)}"><p class="err" id="sdNameErr" hidden></p></div>` : ''}
  ${SD.who === 'exchange' ? `<div class="field"><label for="sdVasp">Exchange name</label><input id="sdVasp" class="inp" autocomplete="off" value="${esc(SD.vasp)}"><p class="err" id="sdVaspErr" hidden></p></div>` : ''}</div>${note()}
  <div class="dock"><button type="button" class="btn primary" id="sdGo"${LIVE() ? '' : ' disabled'}>Review transfer</button></div>`; };
on2('snet', i => { SD.net = +i; rerender(); });
on2('sdwho', v => { keepSd(); SD.who = v; rerender(); });
on2('sdbook', i => { keepSd(); SD.book = +i; SD.to = ''; const b = S.book[+i]; SD.net = Math.max(0, NETS[b.s].findIndex(x => x[0] === b.net)); rerender(); });
const keepSd = () => { ['to', 'amt', 'name', 'vasp'].forEach(k => { const e = $('sd' + k[0].toUpperCase() + k.slice(1)); if (e) SD[k] = e.value; }); };
after.send = s => { const a = A[s] || A.BTC; $('sdTo').addEventListener('input', e => { if (e.target.value) { SD.book = null; document.querySelectorAll('[data-sdbook]').forEach(b => b.setAttribute('aria-checked', 'false')); } });
  $('sdGo').addEventListener('click', () => { keepSd(); const n = NETS[a.s][SD.net]; const have = S.pos[a.s]?.q || 0; const v = num(SD.amt); let bad = 0;
    const to = SD.book != null && !SD.to ? S.book[SD.book].a : SD.to.trim();
    const fail = (id, m) => { showErr(id, m); if (!bad) { bad = 1; $(id)?.focus(); } };
    ['sdTo', 'sdAmt', 'sdName', 'sdVasp'].forEach(id => showErr(id, ''));
    if (!to) fail('sdTo', 'Enter an address or choose a saved one.'); else if (!n[3].test(to)) fail('sdTo', `This is not a valid ${n[0]} address.`); else if (to === ADDR_IN[a.s]) fail('sdTo', 'This is your own swipe address.');
    if (!v || v <= 0) fail('sdAmt', 'Enter an amount.'); else if (v + n[1] > have + 1e-12) fail('sdAmt', `Amount plus the ${n[1]} ${a.s} fee is more than you have.`);
    if (SD.who !== 'self' && SD.name.trim().split(/\s+/).length < 2) fail('sdName', 'Enter their first and last name.');
    if (SD.who === 'exchange' && SD.vasp.trim().length < 2) fail('sdVasp', 'Enter the exchange name.');
    if (bad) return; const saved = S.book.find(b => b.a === to); const fresh = !saved;
    openSheet(`<h2 id="sheetT">Check before sending</h2>${fresh ? '<p class="risk strong">New address. For your safety, transfers to an address you have never used wait 24 hours, and you can cancel them in that time.</p>' : ''}
      <dl class="kv" style="margin-top:12px"><div><dt>To</dt><dd style="word-break:break-all;max-width:60%">${esc(to)}</dd></div><div><dt>Network</dt><dd>${n[0]}</dd></div><div><dt>Amount</dt><dd>${qfmt(v)} ${a.s}</dd></div><div><dt>Network fee</dt><dd>${n[1]} ${a.s}</dd></div><div><dt>Value</dt><dd>${money(v * a.p, '$')}</dd></div><div><dt>Recipient</dt><dd>${SD.who === 'self' ? 'You' : esc(SD.name)}</dd></div></dl>
      <label class="check"><input type="checkbox" id="sdAck"><span>I checked the address and network. I understand crypto transfers cannot be reversed.</span></label><p class="err" id="sdAckErr" hidden></p>
      ${fresh ? '<label class="check" style="padding-top:0"><input type="checkbox" id="sdSave"><span>Save this address to my address book</span></label>' : ''}
      <div style="display:grid;gap:8px"><button type="button" class="btn primary" id="sdYes">Send</button><button type="button" class="btn secondary" id="sdNo">Cancel</button></div>`);
    $('sdNo').onclick = closeSheet;
    $('sdYes').onclick = async () => { if (!$('sdAck').checked) return showErr('sdAck', 'Tick to confirm.'); if (!(await API.cmd('/api/invest/crypto/send', {symbol:a.s, qty:v, network:n[0], address:to}, (fl, m) => { closeSheet(); say(m); }))) return; if ($('sdSave')?.checked) S.book.push({n:SD.who === 'self' ? 'My wallet' : SD.name, s:a.s, net:n[0], a:to, own:SD.who === 'self', added:NOW0()});
      const p = S.pos[a.s]; p.q -= v + n[1]; if (p.q < 1e-9) delete S.pos[a.s];
      S.orders.unshift({id:'O-' + (30419 + S.orders.length), s:a.s, side:'sell', type:'transfer', q:v, px:a.p, st:fresh ? 'queued' : 'filled', when:'Just now', desc:`Sent ${qfmt(v)} ${a.s}`});
      S.inbox.unshift({id:'n' + NOW0(), t:`${a.s} transfer ${fresh ? 'waiting 24 hours' : 'sent'}`, d:`${qfmt(v)} ${a.s} to ${to.slice(0, 8)}…`, read:false, go:'activity'}); save(); closeSheet(); SD = {};
      say(fresh ? 'Transfer scheduled. It goes in 24 hours unless you cancel' : 'Sent. It arrives in ' + n[2]); go('coin/' + a.s); }; }); };

R.whitelist = () => bar('Address book') + `<div class="pad"><p class="body" style="margin-top:16px">Turn on “Only saved addresses” and swipe sends crypto only to addresses here. New addresses can be used 24 hours after you add them.</p>
  <button type="button" class="sw" role="switch" data-wlonly aria-checked="${!!S.wlOnly}"><span><b>Only saved addresses</b><small>Recommended. Turning it off takes effect after 24 hours.</small></span><span class="tg" aria-hidden="true"></span></button>
  <div class="list" style="margin-top:12px">${S.book.map((b, i) => `<div class="row"><span class="tk" aria-hidden="true">${esc(b.s)}</span><span class="main"><b>${esc(b.n)}</b><small style="word-break:break-all">${esc(b.a.slice(0, 12))}…${esc(b.a.slice(-6))} · ${esc(b.net)}</small></span><button class="ic" type="button" data-bookdel="${i}" aria-label="Delete saved address ending ${esc(b.a.slice(-6))}">${ico('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>`).join('') || '<p class="empty">No saved addresses.</p>'}</div></div>${note()}`;
on2('wlonly', () => { S.wlOnly = !S.wlOnly; save(); say(S.wlOnly ? 'Only saved addresses from now on' : 'Change takes effect in 24 hours'); rerender(); });
on2('bookdel', i => { S.book.splice(+i, 1); save(); rerender(); });

function on2(k, fn) { document.addEventListener('click', e => { const t = e.target.closest('button'); if (t && t.dataset[k] != null && !t.disabled) { e.stopPropagation(); fn(t.dataset[k], t); } }, true); }

render(false);
/* SwipeCrypto shows the server's prices, the ones orders are filled at */
if (CX && API.online) API.req('GET', '/api/invest/instruments').then(l => { let n = 0; for (const r of l) { const a = A[r.symbol]; if (!a || a.t !== 'crypto' || !(+r.price > 0) || +r.price === a.p) continue; a.pc *= r.price / a.p; a.p = +r.price; n++; } if (n && !document.activeElement?.matches('input,select')) rerender(); }).catch(() => {});
API.attach(() => S, () => rerender());
}
