/* F GRADE 巅峰对决 · 离线测试版
   所有卡面为本地程序化 SVG 绘制，不使用任何外部图片。 */
(() => {
'use strict';
const D = window.GAME_DATA;
const INF = 9e15;
const SAVE_KEY = 'fgrade_offline_v1';
/* 调试模式：只有 ?debug=1 才暴露测试工具与调试钩子 */
const DEBUG = /[?&]debug=1/.test(location.search);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const rnd = () => Math.random();
const R = (n) => Math.floor(rnd()*n);

const QUALITY = {
  silver:{label:'银卡',short:'银',color:'#c7d2e5'},
  gold:{label:'金卡',short:'金',color:'#f5c451'},
  purple:{label:'紫卡',short:'紫',color:'#b184ff'}
};
const SPECIAL = {none:'普通',memory:'回忆',moment:'时刻'};
const TIERS = {bronze:'铜',silver1:'银Ⅰ',silver2:'银Ⅱ',gold:'金'};
const ATTR_GROUPS = [
  {name:'投射',items:[['shoot','投篮'],['mid','中投'],['three','三分'],['floater','抛投'],['ft','罚球']]},
  {name:'终结',items:[['finish','终结'],['inside','近投'],['layup','上篮'],['standDunk','原地灌篮'],['driveDunk','突破灌篮'],['drawFoul','造犯规']]},
  {name:'组织',items:[['org','组织'],['handle','控球'],['catch','接球'],['pass','传球']]},
  {name:'外线防守',items:[['perimeterDef','外防'],['intercept','拦截'],['steal','抢断'],['wingDef','外线防守'],['hustle','争抢'],['lateral','横移']]},
  {name:'内线防守',items:[['interiorDef','内防'],['block','盖帽'],['postDef','内线防守']]},
  {name:'背身 / 力量',items:[['post','背身'],['postFade','背身后仰'],['postControl','背身控制'],['postHook','背身勾射'],['strength','力量']]},
  {name:'运动',items:[['ath','运动'],['offBallSpeed','无球速度'],['speed','持球速度'],['vertical','弹跳']]},
  {name:'篮板',items:[['rebound','篮板'],['offReb','进攻篮板'],['defReb','防守篮板']]}
];
const ATTRS = ATTR_GROUPS.flatMap(g => g.items);
const ATTR_LABEL = Object.fromEntries(ATTRS);
const CORE = [['inside','近投'],['mid','中投'],['three','三分'],['handle','控球'],['wingDef','外防'],['speed','速度'],['pass','传球'],['rebound','篮板']];
const BREAK = [
  {cost:1,pts:4},{cost:2,pts:4},{cost:3,pts:4},{cost:4,pts:5},{cost:6,pts:5},
  {cost:8,pts:5},{cost:10,pts:6},{cost:12,pts:6},{cost:16,pts:6}
];
const BT_RATIO = [0.78,0.80,0.825,0.85,0.875,0.90,0.925,0.95,0.975,1.00];
const BADGE_COUNTS = [3,5,7,9,12,15,18,21,24,999];

/* ---------- 战力：纯数值换算 ---------- */
/* 关键属性权重（其余按 1.0） */
const POWER_W = {
  three:1.60, mid:1.30, inside:1.25, finish:1.25, layup:1.05,
  handle:1.20, pass:1.10, perimeterDef:1.30, interiorDef:1.20,
  rebound:1.10, speed:1.20, ath:1.10, vertical:1.05, strength:1.05, steal:1.05
};
/* 徽章等级战力权重 */
const BADGE_POWER = {bronze:18, silver1:42, silver2:74, gold:120};
/* 突破消耗的资金（万） */
const BREAK_FUND = [80,120,180,260,360,500,680,900,1200];
/* 单名球员持有上限（= 满突 62 张） */
const MAX_COPIES = 62;

/* ---------- 徽章：按突破进度解锁 + 升级 ---------- */
const BADGE_RANK = {bronze:0, silver1:1, silver2:2, gold:3};
const BADGE_RANK_NAME = ['bronze','silver1','silver2','gold'];

/* ---------- 玩家等级 ---------- */
function expNeed(level){ return Math.round(120 * Math.pow(level, 1.35)); }
function levelReward(level){
  return { check: 20 + level*12, fund: 60 + level*30,
           recruit: level % 5 === 0 ? 2 : 0,
           honor: level % 10 === 0 ? 50 : 0 };
}
const CHECK_PACKS = [5,10,20,30,50,88];
const CHECK_WEIGHTS = [18,14,10,7,4.5,1.5];
const FUND_PACKS = [100,200,288,400,500,888];
const FUND_WEIGHTS = [12,10,8,5.5,3,1];
const OPEN = {
  check: {
    1:[[1,100]],3:[[1,85],[2,14],[3,1]],5:[[1,55],[2,30],[3,10],[5,5]],
    8:[[1,40],[2,30],[3,18],[5,9],[8,3]],10:[[3,55],[5,25],[8,15],[10,5]],
    20:[[5,55],[10,25],[15,15],[20,5]],30:[[10,55],[15,25],[20,15],[30,5]],
    50:[[15,55],[25,25],[35,15],[50,5]],88:[[20,55],[40,25],[60,15],[88,5]]
  },
  fund: {
    5:[[1,55],[2,30],[3,10],[5,5]],10:[[3,55],[5,25],[8,15],[10,5]],
    20:[[5,55],[10,25],[15,15],[20,5]],50:[[10,55],[20,25],[30,15],[50,5]],
    88:[[20,55],[40,25],[60,15],[88,5]],100:[[30,55],[50,25],[80,15],[100,5]],
    200:[[60,55],[100,25],[150,15],[200,5]],288:[[80,55],[150,25],[220,15],[288,5]],
    400:[[100,55],[200,25],[300,15],[400,5]],500:[[150,55],[250,25],[350,15],[500,5]],
    888:[[200,55],[400,25],[600,15],[888,5]]
  }
};
const MOMENT_PRICES = {'吕亦寒·时刻':1000,'杨宗澈·时刻':1000,'吴大庆·时刻':2000,'许宇哲·时刻':1000,'尚锦潼·时刻':2000,'范子赫·时刻':1000};
const HOT_IDS = [
  'three-left-corner','three-left-wing','three-top','three-right-wing','three-right-corner',
  'two-c0-near','two-c1-near','two-c2-near','two-c3-near','two-c4-near','two-c5-near','two-c6-near',
  'two-c0-far','two-c1-far','two-c2-far','two-c3-far','two-c4-far','two-c5-far','two-c6-far'
];
const HOT_LABEL = {
  'three-left-corner':'左底角三分','three-left-wing':'左45°三分','three-top':'弧顶三分','three-right-wing':'右45°三分','three-right-corner':'右底角三分',
  'two-c0-near':'左底近框','two-c1-near':'左45°近框','two-c2-near':'左中近框','two-c3-near':'中路近框','two-c4-near':'右中近框','two-c5-near':'右45°近框','two-c6-near':'右底近框',
  'two-c0-far':'左底中距','two-c1-far':'左45°中距','two-c2-far':'左中中距','two-c3-far':'中路中距','two-c4-far':'右中中距','two-c5-far':'右45°中距','two-c6-far':'右底中距'
};
const PALETTES = [
  ['#0c2340','#07111e','#1e5f9e','#f5c451','#c98a63','#23150f','#62e6ff'],
  ['#2b0e2e','#100711','#7b2d74','#ffcf74','#d29a74','#1d120d','#ff9ed6'],
  ['#0a2a2a','#061012','#1b7a74','#7fe4ff','#b77c57','#1c120c','#7fe4ff'],
  ['#2a1608','#110a05','#9b5a1e','#ffdf8a','#d6a17a','#24150d','#f5c451'],
  ['#101a3a','#070b18','#3046a8','#b184ff','#c78e69','#1a100c','#b184ff'],
  ['#1d0b0b','#0e0606','#8b2c34','#ff8b8b','#d29a74','#1e120e','#ff8b8b'],
  ['#0b241b','#06120e','#2b7a52','#57dfa0','#b98059','#1b110c','#57dfa0'],
  ['#20202a','#0c0c12','#5d5d78','#e3e8f5','#c98a63','#21150f','#c7d2e5']
];
const NAV = [
  {id:'home',label:'首页',ico:'⌂',eyebrow:'HOME'},
  {id:'gacha',label:'招募',ico:'✦',eyebrow:'RECRUIT'},
  {id:'shop',label:'商店',ico:'▤',eyebrow:'SHOP'},
  {id:'transfer',label:'转会',ico:'⇄',eyebrow:'TRANSFER'},
  {id:'players',label:'球员',ico:'◉',eyebrow:'ROSTER'},
  {id:'album',label:'图鉴',ico:'▦',eyebrow:'COLLECTION'},
  {id:'activities',label:'活动',ico:'✺',eyebrow:'EVENTS'},
  {id:'backpack',label:'背包',ico:'▣',eyebrow:'INVENTORY'},
  {id:'gong',label:'招募锣',ico:'◎',eyebrow:'GONG'},
  {id:'rank',label:'排行',ico:'▲',eyebrow:'RANKING'}
];
const BOTTOM = ['home','gacha','gong','players','activities','backpack'];
const TASKS = [
  {id:'login',title:'登录游戏',desc:'今天已登录',rew:{fund:50}},
  {id:'draw',title:'完成 1 次普通招募',desc:'招募 1 次',rew:{check:5,recruit:1}},
  {id:'gong',title:'敲招募锣 100 下',desc:'点击右下角招募锣',rew:{fund:80}},
  {id:'pack',title:'打开 1 个资源包',desc:'背包开包',rew:{check:3}}
];
const WEEK_TASKS = [
  {id:'w1',title:'累计招募 10 次',desc:'本周完成',rew:{recruit:2}},
  {id:'w2',title:'敲锣 1000 下',desc:'本周完成',rew:{check:8}},
  {id:'w3',title:'完成 5 次转会',desc:'买入或卖出',rew:{fund:300}},
  {id:'w4',title:'通行证升 5 级',desc:'本周完成',rew:{check:10}}
];
let state = null;
let view = 'home';
let gachaTab = 'normal';
let transferTab = 'buy';
let transferSel = null;
let shopTab = 'recruit';
let rosterFilter = 'all';
let transferSort = 'ovr';
let albumFilter = 'all';
let modalPayload = null;
let pendingReward = null;
let lastGacha = null;
let pendingFx = { view:false, tab:false, theme:null, sub:null };
let fxNavDir = 'fwd';

/* ---------- data ---------- */
const players = D.players.map((p, i) => {
  const r = {};
  ATTRS.forEach(([k]) => {
    const v = p.r ? Number(p.r[k]) : NaN;
    r[k] = Number.isFinite(v) ? clamp(Math.round(v),0,150) : 80;
  });
  if (!p.r || !Number.isFinite(Number(p.r.wingDef))) r.wingDef = r.wingDef || 80;
  const badges = Array.isArray(p.badges) ? p.badges.filter(b => b && b.name).map(b => ({name:String(b.name),tier:TIERS[b.tier]?b.tier:'bronze',type:String(b.type||'未分类')})) : [];
  const hot = Array.isArray(p.hotzones) ? [...new Set(p.hotzones.filter(id => HOT_LABEL[id]))] : [];
  const q = QUALITY[p.rarity] ? p.rarity : (Number(p.ovr) >= 122 ? 'purple' : Number(p.ovr) >= 117 ? 'gold' : 'silver');
  return {
    ...p, _idx:i, _num:((i*7+5)%89)+1, r, badges, hotzones:hot,
    rarity:q, special:SPECIAL[p.special]?p.special:'none',
    ovr:Number(p.ovr)||0,
    price:Number(p.price)>0?Number(p.price):(Number(D.transferPrices[p.name])||0),
    img:null
  };
});
const byId = Object.fromEntries(players.map(p => [p.id,p]));
/* 云端账号资料（离线时回退默认值） */
const MY_TEAM = (window.FGRADE_PROFILE && window.FGRADE_PROFILE.team) || '我的球队';
const MY_NICK = (window.FGRADE_PROFILE && window.FGRADE_PROFILE.nickname) || '';
const normalPlayers = players.filter(p => p.special !== 'moment');
const momentPlayers = players.filter(p => p.special === 'moment');

/* ---------- state ---------- */
function freshCards(){
  const o = {};
  players.forEach(p => {
    o[p.id] = {copies:0, bt:0, free:0, alloc:{}, growth:{}, allBonus:0};
  });
  return o;
}
/* 新号随机送一张「普通金卡」 */
/* 新号随机送 1 金 + 3 银（不重复） */
function pickN(pool, n){
  const arr = pool.slice(); const out = [];
  while (arr.length && out.length < n) out.push(arr.splice(R(arr.length), 1)[0]);
  return out;
}
function pickStarterCards(){
  const normal = players.filter(p => p.special === 'none');
  const goldPool = normal.filter(p => p.rarity === 'gold');
  const silverPool = normal.filter(p => p.rarity === 'silver');
  let gold = pickN(goldPool.length ? goldPool : normal, 1);
  let silver = pickN(silverPool.filter(p => !gold.includes(p)), 3);
  /* 银卡不够时用其它普通卡补足，保证始终 4 名 */
  if (silver.length < 3){
    const rest = normal.filter(p => !gold.includes(p) && !silver.includes(p));
    silver = silver.concat(pickN(rest, 3 - silver.length));
  }
  return gold.concat(silver);
}
function freshState(){
  const cards = freshCards();
  const starters = pickStarterCards();
  starters.forEach(p => { cards[p.id].copies = 1; });
  return {
    version:2,
    currencies:{check:500, fund:1000, honor:0, crystal:0},
    cards,
    packs:{recruit:10, exp:0, check:{}, fund:{}},
    claims:{},
    sign:0, sign7:0, passLevel:1, passClaimed:[],
    lastSignDay:'', lastSign7Day:'', signMonth:'',
    memoryChoice:null, memoryValue:0, memoryTaskCount:0,
    gongClicks:0, gongInbox:[], gongSince:0, gongNext:6, gongLog:[],
    drawCount:0, spendFunds:0, spendChecks:0, watch:[], transferSort:'ovr',
    momentFree:1, momentExtra:0, momentDraws:0,
    recruitFree:10,
    activityPoint:0,
    daily:{draw:0,gong:0,buy:0,bt:0,pack:0,sell:0},
    recent:[], momentRecent:[], logs:[],
    wheelSpins:0,
    /* 玩家成长 */
    level:1, exp:0, levelClaimed:[],
    createdAt: Date.now(),
    loginDays:0, lastLoginDay:'',
    /* 招募保底 */
    pity:0,
    /* 转会：延迟到账 */
    pendingSales:[],
    /* 新手卡 */
    starterIds: starters.map(p => p.id),
    starterId: starters.length ? starters[0].id : null
  };
}
/* 把存档里的 Infinity / NaN 一律归零，防止旧档或改档后无限兑换 */
function sanitizeNumbers(o, depth){
  if (!o || typeof o !== 'object' || depth > 6) return;
  Object.keys(o).forEach(k => {
    if (k === 'pendingSales' || k === 'logs' || k === 'recent' || k === 'momentRecent') return;
    const v = o[k];
    if (typeof v === 'number') {
      if (!isFinite(v) || isNaN(v)) o[k] = 0;
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      sanitizeNumbers(v, (depth||0) + 1);
    }
  });
}
function loadState(){
  try{
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return freshState();
    const s = JSON.parse(raw);
    if (!s || s.version !== 2) return freshState();   // 旧档机制不兼容，直接重开
    const base = freshState();
    const out = {...base, ...s, currencies:{...base.currencies,...(s.currencies||{})}, packs:{...base.packs,...(s.packs||{}), check:{...(s.packs?.check||{})}, fund:{...(s.packs?.fund||{})}}, claims:{...(s.claims||{})}};
    out.cards = {...base.cards, ...(s.cards||{})};
    players.forEach(p => { if (!out.cards[p.id]) out.cards[p.id] = base.cards[p.id]; });
    sanitizeNumbers(out);
    /* 旧档里 Infinity 被 JSON 序列化成了 null，这里精确归零 */
    ['check','fund','honor','crystal'].forEach(k => {
      const v = out.currencies[k];
      if (typeof v !== 'number' || !isFinite(v)) out.currencies[k] = 0;
    });
    ['memoryValue','momentFree','momentExtra','recruitFree','pity','level','exp'].forEach(k => {
      const v = out[k];
      if (typeof v !== 'number' || !isFinite(v)) out[k] = 0;
    });
    if (typeof out.packs.recruit !== 'number' || !isFinite(out.packs.recruit)) out.packs.recruit = 0;
    return out;
  }catch(e){ return freshState(); }
}
function saveState(){ try{ localStorage.setItem(SAVE_KEY, JSON.stringify(state)); }catch(e){} }
function cardOf(pOrId){ const id = typeof pOrId === 'string' ? pOrId : pOrId.id; if (!state.cards[id]) state.cards[id] = {copies:0,bt:0,free:0,alloc:{},growth:{},allBonus:0}; return state.cards[id]; }
function fmt(n){ return n >= INF/2 ? '∞' : String(Math.round(n)); }
function wan(n){ if (n >= INF/2) return '∞'; const v = Math.round(n*100)/100; return v + '万'; }
function statCls(v){ return v < 80 ? 'stat-low' : v < 110 ? 'stat-mid' : 'stat-high'; }
function qvar(q){ return q === 'purple' ? '#b184ff' : q === 'gold' ? '#f5c451' : '#c7d2e5'; }
function addCur(k,v){ if (!v) return; state.currencies[k] = (state.currencies[k] || 0) + v; }
function canAfford(k,v){ return (state.currencies[k] || 0) >= v; }
/* 付不起返回 false，且不扣钱；付得起返回 true */
function spendCur(k,v){
  v = Number(v) || 0;
  if (v <= 0) return true;
  if (!canAfford(k,v)) return false;
  state.currencies[k] = (state.currencies[k] || 0) - v;
  return true;
}
function addPack(kind,nominal,count=1){ const key = String(nominal); state.packs[kind][key] = (state.packs[kind][key]||0) + count; }
function rewardItems(g){
  const out = [];
  if (g.check) out.push({ico:'支',label:'转会支票',val:wan(g.check),q:'check'});
  if (g.fund) out.push({ico:'资',label:'球队资金',val:wan(g.fund),q:'fund'});
  if (g.honor) out.push({ico:'券',label:'荣耀券',val:g.honor+' 张',q:'honor'});
  if (g.crystal) out.push({ico:'晶',label:'荣耀水晶',val:g.crystal+' 个',q:'crystal'});
  if (g.recruit) out.push({ico:'招',label:'招募卡包',val:g.recruit+' 张',q:'pack'});
  if (g.exp) out.push({ico:'经',label:'经验卡',val:g.exp+' 张',q:'pack'});
  if (g.checkPack) Object.entries(g.checkPack).forEach(([n,c]) => out.push({ico:'支',label:n+'万支票包',val:'×'+c,q:'pack'}));
  if (g.fundPack) Object.entries(g.fundPack).forEach(([n,c]) => out.push({ico:'资',label:n+'万资金包',val:'×'+c,q:'pack'}));
  return out;
}
function grant(g){
  if (!g) return;
  addCur('check',g.check||0); addCur('fund',g.fund||0); addCur('honor',g.honor||0); addCur('crystal',g.crystal||0);
  if (g.recruit) state.packs.recruit = (state.packs.recruit||0) + g.recruit;
  if (g.exp) state.packs.exp = (state.packs.exp||0) + g.exp;
  if (g.checkPack) Object.entries(g.checkPack).forEach(([n,c]) => addPack('check',n,c));
  if (g.fundPack) Object.entries(g.fundPack).forEach(([n,c]) => addPack('fund',n,c));
  saveState();
}
function toast(msg){
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.remove('on');
  void t.offsetWidth;
  t.classList.add('on');
  clearTimeout(toast._t);
  toast._t = setTimeout(()=>t.classList.remove('on'), 2200);
}


/* ---------- sports card system ---------- */
/* 球员卡配色（原「球队」设定已移除，只保留配色，不再有队名/队码） */
const KITS = [
  {c1:'#0e1b2a', c2:'#e8b54b', c3:'#f4efe5'},
  {c1:'#2a0f13', c2:'#df4438', c3:'#f4efe5'},
  {c1:'#0b2622', c2:'#37b58b', c3:'#f4efe5'},
  {c1:'#19172b', c2:'#8d6bff', c3:'#f4efe5'},
  {c1:'#2a1408', c2:'#f07a2f', c3:'#fff1df'},
  {c1:'#0a2233', c2:'#3ea9f0', c3:'#f4efe5'},
  {c1:'#1b1b1b', c2:'#efc14a', c3:'#f4efe5'},
  {c1:'#161616', c2:'#b9c0cb', c3:'#f4efe5'},
  {c1:'#1a102b', c2:'#e06b93', c3:'#f4efe5'},
  {c1:'#1a1307', c2:'#d6a31c', c3:'#f4efe5'},
  {c1:'#2a0c0c', c2:'#f05a34', c3:'#f4efe5'},
  {c1:'#0f201b', c2:'#c7a22b', c3:'#f4efe5'}
];
function kitOf(p){ return KITS[(p._idx + (p.special==='moment'?5:0)) % KITS.length]; }

const POSES = [
  {head:[205,94],sL:[168,148],sR:[242,148],hL:[184,242],hR:[216,242],
   armL:[[168,148],[140,108],[150,62]],armR:[[242,148],[270,108],[262,62]],ball:[264,44],
   legL:[[184,242],[160,286],[152,330]],legR:[[216,242],[240,286],[250,330]],rot:0},
  {head:[218,110],sL:[178,158],sR:[252,158],hL:[190,246],hR:[230,246],
   armL:[[178,158],[152,186],[160,218]],armR:[[252,158],[292,112],[314,56]],ball:[322,40],
   legL:[[190,246],[164,290],[146,326]],legR:[[230,246],[258,280],[286,310]],rot:-5},
  {head:[190,118],sL:[158,160],sR:[228,160],hL:[174,246],hR:[210,246],
   armL:[[158,160],[132,196],[140,224]],armR:[[228,160],[270,200],[292,258]],ball:[304,280],
   legL:[[174,246],[150,292],[140,332]],legR:[[210,246],[244,286],[260,326]],rot:-3},
  {head:[208,104],sL:[172,152],sR:[246,152],hL:[186,244],hR:[220,244],
   armL:[[172,152],[140,180],[120,200]],armR:[[246,152],[292,160],[328,170]],ball:[338,170],
   legL:[[186,244],[162,288],[150,330]],legR:[[220,244],[250,286],[268,326]],rot:0},
  {head:[200,114],sL:[166,156],sR:[238,156],hL:[178,246],hR:[222,246],
   armL:[[166,156],[118,146],[92,168]],armR:[[238,156],[286,146],[312,168]],ball:null,
   legL:[[178,246],[144,290],[128,328]],legR:[[222,246],[256,290],[276,328]],rot:0}
];
const SKIN='#c78a60', SKIN2='#a96d46', HAIR='#17110d', SHOE='#f2ead9';
function limbs(points, color, width, opacity=1){
  return `<path d="M${points.map(q=>q.join(' ')).join(' L ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`;
}
function actionArt(p, poseOverride){
  const t=kitOf(p), po=POSES[(poseOverride ?? p._idx) % POSES.length];
  const [hx,hy]=po.head;
  const skin='#c78a60', skin2='#a96d46', hair='#17110d', cream='#f4ead8', dark='#0b0d10';
  const sLx=po.sL[0]-28, sRx=po.sR[0]+28, sy=po.sL[1]-10;
  const hLx=po.hL[0]-22, hRx=po.hR[0]+22, hY=po.hL[1]-16;
  const arm=(pts)=>{
    const a0=pts[0],a1=pts[1],a2=pts[2];
    const mx=(a0[0]+a1[0])/2,my=(a0[1]+a1[1])/2;
    return `<path d="M${a0[0]} ${a0[1]} L${a1[0]} ${a1[1]} L${a2[0]} ${a2[1]}" fill="none" stroke="${skin}" stroke-width="23" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${a0[0]} ${a0[1]} Q${mx} ${my} ${a1[0]} ${a1[1]}" fill="none" stroke="${t.c1}" stroke-width="30" stroke-linecap="round"/>
      <path d="M${a0[0]} ${a0[1]} Q${mx} ${my} ${a1[0]} ${a1[1]}" fill="none" stroke="${t.c2}" stroke-width="3" stroke-linecap="round" opacity=".8"/>
      <circle cx="${a2[0]}" cy="${a2[1]}" r="8" fill="${skin}" stroke="${skin2}" stroke-width="1.5"/>`;
  };
  const leg=(pts,dir)=>{
    const a0=pts[0],a1=pts[1],a2=pts[2];
    return `<path d="M${a0[0]} ${a0[1]} L${a1[0]} ${a1[1]} L${a2[0]} ${a2[1]}" fill="none" stroke="${skin}" stroke-width="29" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M${a1[0]} ${a1[1]} L${a2[0]} ${a2[1]}" fill="none" stroke="${skin}" stroke-width="24" stroke-linecap="round"/>
      <path d="M${a1[0]} ${a1[1]+18} L${a2[0]} ${a2[1]-2}" fill="none" stroke="${t.c2}" stroke-width="26" stroke-linecap="round" opacity=".9"/>
      <path d="M${a2[0]-17} ${a2[1]-2} Q${a2[0]-6} ${a2[1]-12} ${a2[0]+14*dir} ${a2[1]-3} Q${a2[0]+28*dir} ${a2[1]+4} ${a2[0]+13*dir} ${a2[1]+13} Q${a2[0]-9} ${a2[1]+15} ${a2[0]-17} ${a2[1]-2} Z" fill="${cream}" stroke="${dark}" stroke-width="2.2"/>`;
  };
  const jersey=`M${sLx} ${sy} Q${po.sL[0]-10} ${sy-14} ${po.sL[0]+2} ${sy-8} L${po.sR[0]-2} ${sy-8} Q${po.sR[0]+10} ${sy-14} ${sRx} ${sy} L${hRx} ${hY} Q${po.hR[0]} ${hY+12} ${po.hR[0]+2} ${po.hR[1]-12} L${po.hR[0]-8} ${po.hR[1]-4} L${po.hL[0]+10} ${po.hL[1]-4} L${po.hL[0]-2} ${po.hL[1]-12} Q${po.hL[0]} ${hY+12} ${hLx} ${hY} Z`;
  const shorts=`M${hLx} ${hY-2} L${hLx+4} ${po.hL[1]+10} L${po.hL[0]-4} ${po.hL[1]+54} L${po.hL[0]+16} ${po.hL[1]+46} L${po.hL[0]+26} ${po.hL[1]+18} L${po.hR[0]-26} ${po.hR[1]+18} L${po.hR[0]-16} ${po.hR[1]+46} L${po.hR[0]+4} ${po.hR[1]+54} L${hRx-4} ${po.hR[1]+10} L${hRx} ${hY-2} Z`;
  const ball=po.ball?`<g transform="translate(${po.ball[0]} ${po.ball[1]}) rotate(-14)">
    <circle r="21" fill="#e8782e" stroke="#3d1e08" stroke-width="2"/>
    <path d="M-21 0 H21 M0 -21 V21 M-15 -15 Q0 0 15 15 M15 -15 Q0 0 -15 15" fill="none" stroke="#3d1e08" stroke-width="1.6" opacity=".85"/>
    <circle r="3" fill="#3d1e08" opacity=".7"/>
  </g>`:'';
  return `<svg class="action-svg" viewBox="0 0 400 430" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <g opacity=".22" stroke="${t.c3}" stroke-width="4" stroke-linecap="round">
      <path d="M58 132 L112 104"/><path d="M330 88 L365 68"/><path d="M48 258 L98 246"/><path d="M335 306 L372 290"/>
    </g>
    <ellipse cx="200" cy="366" rx="112" ry="16" fill="#000" opacity=".42"/>
    <g transform="rotate(${po.rot} 200 220)">
      ${leg(po.legL,-1)}${leg(po.legR,1)}
      <path d="${shorts}" fill="${t.c1}" stroke="${t.c2}" stroke-width="2.6"/>
      <path d="M${hLx+4} ${hY+12} Q200 ${hY+30} ${hRx-4} ${hY+12}" fill="none" stroke="${t.c2}" stroke-width="4" opacity=".85"/>
      ${arm(po.armL)}${arm(po.armR)}
      <path d="${jersey}" fill="${t.c1}" stroke="${cream}" stroke-width="2.4"/>
      <path d="M${po.sL[0]-6} ${sy-4} Q200 ${sy-26} ${po.sR[0]+6} ${sy-4} Q200 ${sy-12} ${po.sL[0]-6} ${sy-4}" fill="${t.c2}"/>
      <path d="M${po.sL[0]+12} ${sy+8} L${hLx+8} ${hY-4} M${po.sR[0]-12} ${sy+8} L${hRx-8} ${hY-4}" stroke="${t.c2}" stroke-width="4" opacity=".55"/>
      <text x="${(hLx+hRx)/2}" y="${hY+40}" text-anchor="middle" font-family="Arial Black,Impact,sans-serif" font-size="48" font-weight="900" fill="${cream}" stroke="${dark}" stroke-width="1.5">${p._num}</text>
      <rect x="${hx-27}" y="${hy+20}" width="54" height="28" rx="9" fill="${skin2}"/>
      <ellipse cx="${hx}" cy="${hy}" rx="24" ry="27" fill="${skin}"/>
      <path d="M${hx-24} ${hy-7} Q${hx-22} ${hy-36} ${hx+2} ${hy-30} Q${hx+26} ${hy-27} ${hx+24} ${hy-4} L${hx+18} ${hy-17} L${hx-2} ${hy-23} L${hx-18} ${hy-13} Z" fill="${hair}"/>
      <path d="M${hx-24} ${hy-5} Q${hx} ${hy-16} ${hx+24} ${hy-5} L${hx+23} ${hy+4} Q${hx} ${hy-6} ${hx-23} ${hy+4} Z" fill="${t.c2}"/>
      <circle cx="${hx-23}" cy="${hy+3}" r="5" fill="${skin2}"/><circle cx="${hx+23}" cy="${hy+3}" r="5" fill="${skin2}"/>
      ${ball}
    </g>
  </svg>`;
}
/* 卡面等级：按 OVR 与特殊属性决定国徽造型与背景层数 */
function cardTier(p){
  if (p.special === 'moment') return {n:4, key:'legend', label:'LEGEND'};
  if (p.special === 'memory') return {n:4, key:'myth',   label:'MEMORY'};
  const o = currentOvr(p);
  if (o >= 127) return {n:4, key:'legend', label:'LEGEND'};
  if (o >= 123) return {n:3, key:'epic',   label:'EPIC'};
  if (o >= 118) return {n:2, key:'gold',   label:'GOLD'};
  if (o >= 112) return {n:1, key:'silver', label:'SILVER'};
  return {n:0, key:'basic', label:'BASIC'};
}
/* 国徽刻度：按等级给不同数量的铆钉，围一圈 */
function emblemStuds(n){
  if (!n) return '';
  let out = '';
  for (let i = 0; i < n; i++) out += `<i class="sc-em-stud" style="--a:${(360/n*i).toFixed(2)}deg"></i>`;
  return out;
}

function sportCardHTML(p, opts={}){
  const t = kitOf(p), q = p.rarity, sp = p.special;
  const cur = currentAttrs(p);
  const cardOvr = opts.ovr ?? currentOvr(p);
  const rq = sp==='moment' ? 'moment' : sp==='memory' ? 'memory' : q;
  const tier = cardTier(p);
  const surname = esc(String(p.name||'?')[0]);
  const isMoment = sp === 'moment';
  const isMemory = sp === 'memory';
  const action = opts.noClick ? '' : ` data-action="open-player" data-id="${p.id}"`;
  const studCount = [0,12,8,12,16][tier.n];
  const sizeCls = opts.size ? ' sc-sz-'+opts.size : '';
  const cardBt = opts.bt != null ? opts.bt : cardOf(p).bt;
  return `<div class="sport-card q-${q} rq-${rq} tier-${tier.n} ${isMoment?'special-moment':''} ${isMemory?'special-memory':''} ${opts.large?'large':''} ${opts.featured?'featured':''}${sizeCls}"${action}
    style="--team:${t.c1};--team2:${t.c2};--cream:${t.c3}">
    <div class="sc-aura"></div>
    <div class="sc-face">
      <div class="sc-bg"></div>
      <div class="sc-beams"></div>
      <div class="sc-rays"></div>
      <div class="sc-code">${String(p._num).padStart(2,'0')}</div>
      <div class="sc-court"></div>
      <div class="sc-halftone"></div>
      <div class="sc-grain"></div>

      <div class="sc-stage">
        <div class="sc-emblem">
          <span class="sc-em-halo"></span>
          <span class="sc-em-ring r3"></span>
          <span class="sc-em-ring r2"></span>
          <span class="sc-em-ring r1"></span>
          <span class="sc-em-studs">${emblemStuds(studCount)}</span>
          <span class="sc-em-core"><b>${surname}</b></span>
          <span class="sc-em-crown"></span>
        </div>
      </div>

      <div class="sc-top">
        <div class="sc-ovr"><span>OVR</span><b>${cardOvr}</b></div>
        <div class="sc-meta">
          <div class="sc-rq">${tier.label}</div>
          <b>${esc(p.pos)}</b>
          <span>${p.h}CM</span>
        </div>
      </div>

      <div class="sc-bottom">
        <div class="sc-name"><b>${esc(p.name)}</b><span>${isMoment?'时刻球员':isMemory?'回忆球员':QUALITY[q].label} · ${esc(p.hand)}</span></div>
      </div>

      ${cardBt > 0 ? `<span class="sc-bt bt-${Math.min(cardBt,9)}" title="突破 ${cardBt} 阶"><i></i><b>${cardBt>=9 ? 'MAX' : cardBt}</b></span>` : ''}
      <div class="sc-vignette"></div>
      <div class="sc-foil"></div>
      <div class="sc-holo"></div>
      <div class="sc-shine"></div>
    </div>
  </div>`;
}

function playerBadgeHTML(p){
  const t=kitOf(p);
  return `<div class="p-badge" style="--team:${t.c1};--team2:${t.c2};--cream:${t.c3}"><b>${p._num}</b></div>`;
}

/* ---------- procedural card art ---------- */
function hash(str){ let h=0; for (let i=0;i<str.length;i++) h=(h*31+str.charCodeAt(i))>>>0; return h; }
function palette(p){ return PALETTES[(p._idx + hash(p.name)) % PALETTES.length]; }
function cardArt(p, opts={}){
  const pal = palette(p);
  const id = 'art' + String(p.id).replace(/[^a-z0-9]/gi,'') + (opts.big?'b':'s');
  const num = p._num;
  const surname = esc(String(p.name||'?')[0]);
  const pos = esc(p.pos||'');
  const pattern = p._idx % 5;
  let pat = '';
  if (pattern === 0) pat = '<path d="M-80 440 L300 -40 M-20 440 L360 -40 M40 440 L420 -40 M100 440 L480 -40 M160 440 L540 -40" stroke="'+pal[2]+'" stroke-width="1" opacity=".45"/>';
  else if (pattern === 1) pat = '<g opacity=".38"><circle cx="90" cy="90" r="55" fill="none" stroke="'+pal[2]+'"/><circle cx="90" cy="90" r="80" fill="none" stroke="'+pal[2]+'"/><circle cx="90" cy="90" r="105" fill="none" stroke="'+pal[2]+'"/><circle cx="440" cy="360" r="60" fill="none" stroke="'+pal[2]+'"/><circle cx="440" cy="360" r="90" fill="none" stroke="'+pal[2]+'"/></g>';
  else if (pattern === 2) pat = '<g opacity=".5">'+Array.from({length:9},(_,i)=>`<path d="M${i*70-30} 430 L${i*70+90} -20" stroke="${pal[2]}" stroke-width="${i%3?1:2}" opacity=".35"/>`).join('')+'</g>';
  else if (pattern === 3) pat = '<g opacity=".38">'+Array.from({length:6},(_,i)=>`<rect x="${i*96-20}" y="-20" width="58" height="470" fill="${pal[2]}" opacity=".12" transform="rotate(18 260 215)"/>`).join('')+'</g>';
  else pat = '<g opacity=".42">'+Array.from({length:16},(_,i)=>`<circle cx="${(i*137)%540-10}" cy="${(i*89)%440-10}" r="${2+(i%3)}" fill="${pal[2]}"/>`).join('')+'</g>';
  return `<svg class="card-art-svg" viewBox="0 0 520 430" preserveAspectRatio="xMidYMid slice" aria-label="${esc(p.name)} 自制卡面" role="img">
    <defs>
      <linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal[0]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient>
      <radialGradient id="${id}glow" cx="50%" cy="38%" r="58%"><stop offset="0" stop-color="${pal[2]}" stop-opacity=".55"/><stop offset="1" stop-color="${pal[1]}" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}jersey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${pal[2]}"/><stop offset="1" stop-color="${pal[1]}"/></linearGradient>
      <linearGradient id="${id}shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="520" height="430" fill="url(#${id}bg)"/>
    <rect width="520" height="430" fill="url(#${id}glow)"/>
    <g opacity=".9">${pat}</g>
    <text x="392" y="196" text-anchor="middle" font-family="Arial Black,Microsoft YaHei,sans-serif" font-size="176" font-weight="900" fill="${pal[2]}" opacity=".17">${surname}</text>
    <g opacity=".5" fill="none" stroke="${pal[3]}" stroke-width="1.2">
      <path d="M-20 380 Q260 285 540 380"/><path d="M-20 400 Q260 305 540 400" opacity=".6"/><path d="M-20 420 Q260 325 540 420" opacity=".35"/>
      <path d="M40 0 L40 430" opacity=".12"/><path d="M480 0 L480 430" opacity=".12"/>
    </g>
    <g transform="translate(0,-2)">
      <ellipse cx="260" cy="302" rx="112" ry="48" fill="#000" opacity=".22"/>
      <ellipse cx="260" cy="160" rx="43" ry="50" fill="${pal[4]}"/>
      <path d="M220 148 Q220 105 260 102 Q300 105 300 148 L297 164 Q285 145 260 143 Q235 145 223 164 Z" fill="${pal[5]}"/>
      <path d="M217 148 Q260 128 303 148 L301 162 Q260 145 219 162 Z" fill="${pal[6]}" opacity=".9"/>
      <ellipse cx="218" cy="166" rx="8" ry="12" fill="${pal[4]}"/><ellipse cx="302" cy="166" rx="8" ry="12" fill="${pal[4]}"/>
      <path d="M238 198 L238 222 L282 222 L282 198 Q260 210 238 198" fill="${pal[4]}"/>
      <path d="M182 246 Q190 220 232 210 L242 236 Q260 248 278 236 L288 210 Q330 220 338 246 L360 356 L160 356 Z" fill="url(#${id}jersey)"/>
      <path d="M236 214 Q260 238 284 214 L288 228 Q260 252 232 228 Z" fill="${pal[1]}" opacity=".85"/>
      <path d="M192 238 Q205 260 218 265 M328 238 Q315 260 302 265" stroke="${pal[3]}" stroke-width="5" fill="none" opacity=".8"/>
      <path d="M160 356 L360 356" stroke="${pal[3]}" stroke-width="5" opacity=".8"/>
      <text x="260" y="320" text-anchor="middle" font-family="Arial Black,sans-serif" font-size="55" font-weight="900" fill="${pal[3]}" stroke="${pal[1]}" stroke-width="2">${num}</text>
      <g transform="translate(385 322) rotate(-16)">
        <circle r="39" fill="#e8782e" stroke="#5c2b0d" stroke-width="2"/>
        <path d="M-39 0 H39 M0 -39 V39 M-27 -27 Q0 0 27 27 M27 -27 Q0 0 -27 27" fill="none" stroke="#5c2b0d" stroke-width="1.7" opacity=".8"/>
        <circle r="5" fill="#5c2b0d" opacity=".8"/>
      </g>
      <g transform="translate(135 335) rotate(12)">
        <circle r="34" fill="#e8782e" stroke="#5c2b0d" stroke-width="2" opacity=".55"/>
        <path d="M-34 0 H34 M0 -34 V34" stroke="#5c2b0d" stroke-width="1.5" opacity=".55"/>
      </g>
    </g>
    <rect width="520" height="430" fill="url(#${id}shine)"/>
    <g font-family="Arial Black,Microsoft YaHei,sans-serif" font-weight="900">
      <text x="18" y="28" font-size="9" letter-spacing="2" fill="${pal[3]}" opacity=".85">F GRADE</text>
      <text x="502" y="28" text-anchor="end" font-size="12" fill="${pal[3]}" opacity=".9">${pos}</text>
      <text x="18" y="414" font-size="8" letter-spacing="1.5" fill="${pal[3]}" opacity=".55">LOCAL CARD · ${String(p.name).slice(0,1)}</text>
    </g>
    <rect x="8" y="8" width="504" height="414" rx="8" fill="none" stroke="${pal[3]}" stroke-opacity=".35"/>
  </svg>`;
}
function cardVisual(p, opts={}){
  return `<div class="card-art ${opts.big?'card-art-big':''}">${cardArt(p,opts)}</div>`;
}

/* ---------- current stats ---------- */
function currentAttrs(p, card){
  const c = card || cardOf(p); const out = {}; const ratio = BT_RATIO[c.bt] ?? 1;
  ATTRS.forEach(([k]) => {
    const cap = p.r[k] ?? 80;                 // 该球员此项的「满突标称值」= 硬上限
    const base = cap * ratio;
    out[k] = clamp(Math.round(base + (c.alloc[k]||0)), 0, cap);
  });
  return out;
}
const BADGE_ATTR = {
  '投射':'three','三分':'three','中投':'mid','组织':'pass','传球':'pass','控球':'handle',
  '防守':'wingDef','外防':'perimeterDef','内防':'interiorDef','篮板':'rebound','运动':'ath','速度':'speed',
  '内线':'interiorDef','终结':'finish','上篮':'layup','扣篮':'standDunk','心理':'strength','力量':'strength','通用':'hustle'
};
/* 突破等级 → 允许达到的徽章档位上限 */
function badgeTierCap(bt){
  if (bt >= 9) return 3;
  if (bt >= 7) return 2;
  if (bt >= 4) return 1;
  return 0;
}
/* 0 突只开一部分，每一突多开一些 */
function badgeUnlockCount(total, bt){
  if (total <= 0) return 0;
  if (bt >= 9) return total;
  const ratio = 0.20 + 0.80 * (bt / 9);
  return Math.max(1, Math.min(total, Math.round(total * ratio)));
}
function currentBadges(p, card){
  const c = card || cardOf(p);
  const total = p.badges.length;
  const n = badgeUnlockCount(total, c.bt);
  const cap = badgeTierCap(c.bt);
  return p.badges.slice(0, n).map(b => {
    const natural = BADGE_RANK[b.tier] ?? 0;
    return {...b, tier: BADGE_RANK_NAME[Math.min(natural, cap)]};
  });
}
function currentOvr(p, card){
  const c = card || cardOf(p); const cur = currentAttrs(p, c); const ratio = BT_RATIO[c.bt] ?? 1;
  const scaledSum = ATTRS.reduce((s,[k])=>s+(p.r[k]??80)*ratio,0);
  const curSum = ATTRS.reduce((s,[k])=>s+cur[k],0);
  return clamp(Math.round((p.ovr||0)*ratio + (curSum-scaledSum)/36),0,150);
}
/* ---------- 战力 ---------- */
function playerPower(p, card){
  const c = card || cardOf(p);
  const attrs = currentAttrs(p, c);
  let sum = 0;
  ATTRS.forEach(([k]) => { sum += (attrs[k] || 0) * (POWER_W[k] || 1); });
  const ovr = currentOvr(p, c);
  const badgeW = currentBadges(p, c).reduce((a,b) => a + (BADGE_POWER[b.tier] || 0), 0);
  return Math.round(ovr * 120 + sum * 0.9 + badgeW + c.bt * 150);
}
function ownedPlayers(){ return players.filter(p => cardOf(p).copies > 0); }
function personalPower(){
  const list = ownedPlayers();
  if (!list.length) return 0;
  return list.reduce((m,p) => Math.max(m, playerPower(p)), 0);
}
function personalPowerPlayer(){
  const list = ownedPlayers();
  if (!list.length) return null;
  return list.reduce((best,p) => playerPower(p) > playerPower(best) ? p : best, list[0]);
}
function teamPower(){ return ownedPlayers().reduce((a,p) => a + playerPower(p), 0); }

function groupSpent(p,g,card){
  const c = card || cardOf(p); return g.items.reduce((s,[k])=>s+(c.alloc[k]||0),0);
}
function autoWeights(p){
  const pos=String(p.pos||'');
  if(pos.includes('PG')) return [['pass',4],['handle',3],['speed',2],['three',2],['perimeterDef',1]];
  if(pos.includes('SG')) return [['three',4],['speed',3],['handle',2],['perimeterDef',1],['ath',1]];
  if(pos.includes('SF')) return [['three',3],['finish',3],['perimeterDef',2],['speed',1],['strength',1]];
  if(pos.includes('PF')) return [['finish',3],['interiorDef',3],['rebound',2],['strength',2],['wingDef',1]];
  return [['interiorDef',4],['rebound',3],['strength',2],['finish',1],['wingDef',1]];
}
function autoAllocate(p,points){
  const c=cardOf(p); const pool=[]; autoWeights(p).forEach(([k,n])=>{for(let i=0;i<n;i++)pool.push(k);});
  const out={};
  for(let i=0;i<points;i++){ const k=pool[R(pool.length)]; c.alloc[k]=(c.alloc[k]||0)+1; out[k]=(out[k]||0)+1; }
  return out;
}
/* 展示用满突卡：不写存档，只用于「展示数值」的球员面板 */
function maxedCardOf(p){
  const real = cardOf(p);
  if (real.bt >= 9) return null;
  const alloc = {};
  const pool = [];
  autoWeights(p).forEach(([k,n]) => { for (let i=0;i<n;i++) pool.push(k); });
  const POINTS = 105;                       // 满突（9 阶）累计可获得的能力点上限
  for (let i=0;i<POINTS;i++){ const k = pool[i % pool.length]; alloc[k] = (alloc[k]||0)+1; }
  return { copies: real.copies, bt:9, free:0, alloc, growth:{}, allBonus:0 };
}

function snapshotPlayer(p){ const cur=currentAttrs(p); const badges=currentBadges(p); return {ovr:currentOvr(p),attrs:{...cur},badges:badges.map(b=>b.name+'|'+b.tier)}; }
function badgeDiff(before,after,p){ const old=new Set(before.badges); return currentBadges(p).filter(b=>!old.has(b.name+'|'+b.tier)); }
function stageGains(before,after){
  return ATTRS.map(([k,label])=>({k,label,d:(after.attrs[k]||0)-(before.attrs[k]||0)})).filter(x=>x.d>0);
}
function showUpgrade(p,type,before,after,auto,newBadges){
  const root=$('#upgradeRoot'); const gains=stageGains(before,after);
  const autoLines=Object.entries(auto).map(([k,n])=>`<span>${ATTR_LABEL[k]||k} +${n}</span>`).join('');
  const badgeLines=newBadges.map(b=>`<span><i class="tier tier-${b.tier}">${TIERS[b.tier]||'铜'}</i>${esc(b.name)}</span>`).join('');
  const isBreak=type==='break';
  root.innerHTML=`<div class="upgrade-scene">
    <div class="ug-rays"></div><div class="ug-flash"></div><div class="ug-stars">${Array.from({length:14},(_,i)=>`<i style="--x:${5+(i*41)%90}%;--y:${8+(i*57)%80}%;--d:${(i%5)*.08}s"></i>`).join('')}</div>
    <div class="ug-stage">
      <div class="ug-kicker">BREAKTHROUGH · 突破成功</div>
      <div class="ug-ovr"><span>${before.ovr}</span><b>→</b><strong>${after.ovr}</strong></div>
      <div class="ug-title">突破 ${cardOf(p).bt} 突</div>
      <div class="ug-sub">${esc(p.name)} · 自动分配能力点 ${Object.values(auto).reduce((s,n)=>s+n,0)} 点</div>
    </div>
    <div class="ug-panel">
      <div class="ug-panel-head"><h3>本次提升</h3><span>${gains.length} 项能力 · ${newBadges.length} 枚新徽章</span></div>
      <div class="ug-gains">${(function(){
        const sorted = gains.slice().sort((a,b)=>b.d-a.d);
        const top = sorted.slice(0,8).map(g=>`<span>${g.label} <b>+${g.d}</b></span>`).join('');
        const rest = sorted.length > 8 ? `<span class="ug-more">另有 ${sorted.length-8} 项小幅提升</span>` : '';
        const total = gains.reduce((a,g)=>a+g.d,0);
        return top ? (top + rest + `<span class="ug-more">合计 +${total}</span>`) : '<span>基础数值已更新</span>';
      })()}</div>
      ${badgeLines?`<div class="ug-subhead">获得 / 升级徽章</div><div class="ug-badges">${badgeLines}</div>`:''}
      ${autoLines?`<div class="ug-subhead">自动加点</div><div class="ug-auto">${autoLines}</div>`:''}
      <div class="ug-note">加点已自动分配，可随时在能力点面板里重置并重新分配。</div>
      <div class="ug-actions"><button class="btn gold" data-action="ug-points" data-id="${p.id}">调整能力点</button><button class="btn ghost" data-action="ug-close" data-id="${p.id}">确认</button></div>
    </div>
  </div>`;
  root.classList.add('on'); document.body.style.overflow='hidden';
  setTimeout(()=>root.querySelector('.ug-panel')?.classList.add('show'),820);
}
function closeUpgrade(id){ const r=$('#upgradeRoot');r.classList.remove('on');r.innerHTML='';document.body.style.overflow=''; if(id)openPlayer(id); }
function badgeUnlockAt(p,i){
  if (!p.badges.length) return 9;
  return clamp(Math.ceil(((i+1)/p.badges.length)*9),0,9);
}

/* ---------- rewards/gacha ---------- */
function pickWeighted(list){
  const total = list.reduce((s,x)=>s+x[1],0); let r = rnd()*total;
  for (const [v,w] of list){ if ((r-=w) <= 0) return v; }
  return list[list.length-1][0];
}
function openValue(kind,nominal){
  const table = OPEN[kind]?.[String(nominal)] || [[nominal,100]];
  return pickWeighted(table);
}
function gachaPlayer(q){
  let pool;
  if (q === 'memory') pool = normalPlayers.filter(p=>p.special==='memory');
  else pool = normalPlayers.filter(p=>p.special==='none' && p.rarity===q);
  if (!pool.length) pool = normalPlayers.filter(p=>p.special!=='moment');
  return pool[R(pool.length)];
}
function rollNormal(playerRate=5){
  const r = rnd()*100;
  if (r < playerRate){
    const q = pickWeighted([['silver',50],['gold',30],['purple',15],['memory',5]]);
    const p = gachaPlayer(q);
    return {type:'player', player:p, quality:q};
  }
  if (r < playerRate + 0.5){
    const v = pickWeighted([[50,80],[88,15],[188,5]]);
    return {type:'honor', amount:v};
  }
  const kind = rnd()*94.5 < 55 ? 'check' : 'fund';
  const nominal = kind === 'check' ? pickWeighted(CHECK_PACKS.map((v,i)=>[v,CHECK_WEIGHTS[i]])) : pickWeighted(FUND_PACKS.map((v,i)=>[v,FUND_WEIGHTS[i]]));
  return {type:kind+'Pack', kind, nominal};
}
function applyResult(r){
  if (r.type === 'player'){
    const pc = cardOf(r.player);
    if (pc.copies < MAX_COPIES) pc.copies += 1;
    else r.capped = true;
  }
  else if (r.type === 'honor'){ addCur('honor', r.amount); }
  else if (r.type === 'checkPack'){ addPack('check', r.nominal); }
  else if (r.type === 'fundPack'){ addPack('fund', r.nominal); }
}
function drawNormal(count){
  count = Math.max(1, Number(count) || 1);
  const free = state.recruitFree || 0;
  const useFree = Math.min(free, count);
  const needPacks = count - useFree;
  const have = state.packs.recruit || 0;
  if (needPacks > have){
    toast('今日免费剩 ' + free + ' 次 · 卡包 ' + have + ' 张，不够抽 ' + count + ' 次');
    return;
  }
  state.recruitFree = free - useFree;
  state.packs.recruit = have - needPacks;

  const rate = count === 10 ? 5.5 : 5;
  const results = [];
  for (let i=0;i<count;i++){
    let r = rollNormal(rate);
    if (r.type === 'player'){
      state.pity = 0;
    } else {
      state.pity = (state.pity || 0) + 1;
      if (state.pity >= 30){                       // 30 抽保底，必出球员
        const q = pickWeighted([['silver',40],['gold',45],['purple',15]]);
        r = {type:'player', player: gachaPlayer(q), quality: q, pity:true};
        state.pity = 0;
      }
    }
    applyResult(r); results.push(r);
  }
  state.drawCount += count;
  state.daily = state.daily || {draw:0,gong:0,buy:0,bt:0,pack:0};
  state.daily.draw = (state.daily.draw||0) + count;
  state.activityPoint = (state.activityPoint||0) + count;
  addExp(count * 8);
  state.recent = results.slice(0,5).concat(state.recent||[]).slice(0,8);
  saveState();
  lastGacha = {results, mode:'normal', count};
  showGachaStage();
}
function drawMoment(){
  if ((state.momentFree || 0) <= 0 && (state.momentExtra || 0) <= 0){
    toast('今日免费时刻招募已用完');
    return;
  }
  if ((state.momentFree || 0) > 0) state.momentFree -= 1;
  else state.momentExtra -= 1;
  addExp(12);
  const ticket = rnd() < 0.75;
  let r;
  if (ticket){
    const v = pickWeighted([[50,60],[88,30],[188,10]]);
    addCur('honor',v); r = {type:'honor',amount:v};
  }else{
    const v = pickWeighted([[1,55],[3,25],[5,15],[8,5]]);
    addCur('crystal',v); r = {type:'crystal',amount:v};
  }
  state.momentDraws += 1;
  state.momentRecent = [r].concat(state.momentRecent||[]).slice(0,8);
  saveState();
  lastGacha = {results:[r], mode:'moment', count:1};
  showGachaStage();
}
function resultTile(r, size){
  if (r.type === 'player'){
    const q=r.quality||r.player.rarity; const qn=q==='purple'?'紫卡':q==='gold'?'金卡':q==='memory'?'回忆':'银卡';
    return `<div class="pull player-pull q-${q}"><div class="player-pop"><span>PLAYER REVEAL</span><b>${qn} · ${esc(r.player.name)}</b></div>${sportCardHTML(r.player,{noClick:true,size:size||'m'})}</div>`;
  }
  if (r.type === 'honor'){
    return `<div class="pull res-pull"><div class="res-card res-honor"><div class="res-top"><span>F GRADE</span><span>HONOR</span></div><div class="res-icon">券</div><div class="res-amount">${r.amount}<small>张</small></div><div class="res-label">荣耀券</div><div class="res-strip"></div><div class="res-serial">REWARD / TICKET</div><div class="res-note">已计入余额</div></div></div>`;
  }
  if (r.type === 'crystal'){
    return `<div class="pull res-pull"><div class="res-card res-crystal"><div class="res-top"><span>F GRADE</span><span>CRYSTAL</span></div><div class="res-icon">晶</div><div class="res-amount">${r.amount}<small>个</small></div><div class="res-label">荣耀水晶</div><div class="res-strip"></div><div class="res-serial">REWARD / CRYSTAL</div><div class="res-note">已计入余额</div></div></div>`;
  }
  const isCheck = r.type === 'checkPack';
  return `<div class="pull res-pull"><div class="res-card ${isCheck?'res-check':'res-fund'}"><div class="res-top"><span>F GRADE</span><span>${isCheck?'CHECK PACK':'FUND PACK'}</span></div><div class="res-icon">${isCheck?'$':'¥'}</div><div class="res-amount">${r.nominal}<small>万</small></div><div class="res-label">${isCheck?'转会支票包':'球队资金包'}</div><div class="res-strip"></div><div class="res-serial">PACK / ${isCheck?'CHECK':'FUND'}</div><div class="res-note">已放入背包</div></div></div>`;
}
function showGachaStage(){
  const root = $('#gachaRoot');
  const label = lastGacha.mode === 'moment' ? '时刻招募' : (lastGacha.count === 10 ? '十连招募' : '招募');
  root.innerHTML = `<div class="gacha-stage">
    <div class="gs-kicker">F GRADE · RECRUIT</div>
    <h2>${label}</h2>
    <p>点击卡包开启 · 本次结果已计入背包/余额</p>
    <div class="open-pack" data-action="gacha-reveal"><div class="op-star">✦</div><div class="op-label">TAP TO OPEN</div></div>
    <div class="gs-hint">点击开启</div>
    <div style="margin-top:18px"><button class="btn ghost" data-action="gacha-close">跳过动画</button></div>
  </div>`;
  root.classList.add('on');
  document.body.style.overflow = 'hidden';
  FX.play(root.querySelector('.gacha-stage'), 'fx-anim-stage', 620);
}
function gachaSummary(results){
  const g={}; let firstPlayer=null, playersN=0;
  results.forEach(r=>{
    if(r.type==='player'){ playersN++; if(!firstPlayer)firstPlayer=r.player; }
    else if(r.type==='honor') g.honor=(g.honor||0)+r.amount;
    else if(r.type==='crystal') g.crystal=(g.crystal||0)+r.amount;
    else if(r.type==='checkPack') g.check=(g.check||0)+r.nominal;
    else if(r.type==='fundPack') g.fund=(g.fund||0)+r.nominal;
  });
  return {g,firstPlayer,playersN};
}
function showGachaResults(){
  if (!lastGacha) return;
  const {results, mode, count} = lastGacha;
  const root = $('#gachaRoot');
  const single = count === 1;
  const size = single ? 'xl' : 'l';
  const maxQ = results.reduce((acc,r)=>{
    const q = r.type==='player' ? (r.quality||r.player.rarity) : 'res';
    const rank = {silver:1,gold:2,memory:3,purple:3,moment:4,res:0}[q] || 0;
    return rank > acc ? rank : acc;
  }, 0);

  const tiles = results.map((r,idx)=>{
    const q = r.type==='player' ? (r.quality||r.player.rarity) : 'res';
    return `<div class="rv-slot dealt" data-i="${idx}" data-q="${q}" style="--i:${idx}">
      <div class="rv-inner">
        <div class="rv-face rv-back">
          <span class="rv-back-rings"></span>
          <span class="rv-back-mark">F</span>
          <span class="rv-back-txt">F GRADE</span>
        </div>
        <div class="rv-face rv-front">${resultTile(r, size)}</div>
      </div>
      <span class="rv-burst"></span>
      <span class="rv-ring"></span>
    </div>`;
  }).join('');

  root.innerHTML = `<div class="rv-stage ${single?'is-single':''}" data-maxq="${maxQ}">
    <div class="rv-scan"></div>
    <div class="rv-tint"></div>
    <div class="rv-head">
      <div class="rv-kicker">F GRADE · RECRUIT RESULT</div>
      <h2>${mode==='moment'?'时刻招募结果':count===10?'十连招募结果':'招募结果'}</h2>
      <div class="rv-sub">依次翻牌 · 高稀有度有专属爆闪</div>
    </div>
    <div class="rv-grid">${tiles}</div>
    <div class="rv-actions" id="gachaActions">
      <button class="btn gold" data-action="gacha-claim">领取奖励</button>
      <button class="btn" data-action="gacha-again">再来一次</button>
      ${mode==='normal'?'<button class="btn ghost" data-action="prob">概率公示</button>':''}
    </div>
    <button class="rv-skip" data-action="gacha-skip">跳过 ▸</button>
  </div>`;

  document.body.style.overflow = 'hidden';
  root.classList.add('on');
  FX.play(root.querySelector('.rv-head'), 'fx-anim-head', 800);

  const stage = root.querySelector('.rv-stage');
  const slots = [...root.querySelectorAll('.rv-slot')];
  // 与 motion.css 的 fxDeal 对齐：等最后一张落位后再逐张翻
  const flipGap   = single ? 0   : 100;
  const flipStart = single ? 700 : 1180;

  // 1) 发牌（CSS 动画只为装饰，到点统一移除，保证可见）
  FX.later(()=>{ slots.forEach(sl=>sl.classList.remove('dealt')); }, 1600);

  // 2) 逐张翻面
  slots.forEach((slot, idx)=>{
    const at = flipStart + idx*flipGap;
    setTimeout(()=>{
      slot.classList.add('flipped');
      const q = slot.dataset.q;
      if (q==='purple'||q==='moment'||q==='memory'||q==='gold'){
        slot.classList.add('flash-'+q);
        stage.setAttribute('data-lastq', q);
        stage.classList.add('pulse');
        setTimeout(()=>stage.classList.remove('pulse'), 520);
      }
    }, at);
  });

  // 3) 全部翻完 → 出场按钮
  const total = flipStart + Math.max(0, slots.length-1)*flipGap + 780;
  setTimeout(()=> stage.classList.add('done'), total);

  // 截图/排查用：?rv=flat 直接摊开全部正面
  if (new URLSearchParams(location.search).get('rv') === 'flat'){
    slots.forEach(sl=>{ sl.classList.add('flipped','no-anim'); sl.classList.remove('dealt'); });
    stage.classList.add('done');
  }

  root.querySelector('.rv-stage').addEventListener('click', e=>{
    if (e.target.closest('[data-action="gacha-skip"]')){
      slots.forEach(sl=>{ sl.classList.add('flipped','no-anim'); });
      stage.classList.add('done');
    }
  });
}

function claimGacha(){
  if(!lastGacha){closeGacha();return;}
  const {results}=lastGacha; const {g,firstPlayer,playersN}=gachaSummary(results);
  const sub=playersN?`获得 ${playersN} 名球员，其余资源已入账`:'奖励已全部发放到背包/余额';
  closeGacha();
  showRewards('招募结果',g,sub,firstPlayer||null);
}
function closeGacha(){
  const root = $('#gachaRoot');
  lastGacha = null;
  if (!root.classList.contains('on')) { root.innerHTML=''; document.body.style.overflow=''; render(); return; }
  root.classList.add('fx-closing');
  FX.later(()=>{
    root.classList.remove('on','fx-closing');
    root.innerHTML='';
    document.body.style.overflow='';
    render();
  }, 250);
}


/* ============================================================
   动效工具
   ============================================================ */
const FX = {
  reduced: (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch(e){ return false; } })(),
  timers: [],
  later(fn, ms){ return setTimeout(fn, ms); },   // 不能清零：清零会打乱清理时序
  once(el, cls, ms){
    if (!el) return;   // reduced 时也照常播放（只是关键帧更轻）
    el.classList.remove(cls);
    void el.offsetWidth;          // 强制重排，让动画能重播
    el.classList.add(cls);
    if (ms) FX.later(()=>el.classList.remove(cls), ms);
  },
  /* 点击涟漪 */
  ripple(x, y, gold){
    if (FX.reduced) return;
    const r = document.createElement('span');
    r.className = 'fx-ripple' + (gold ? ' gold' : '');
    r.style.left = x + 'px';
    r.style.top  = y + 'px';
    document.body.appendChild(r);
    FX.later(()=>r.remove(), 560);
  },
  /* 转场薄幕 */
  veil(){
    if (FX.reduced) return;
    const v = document.createElement('div');
    v.className = 'fx-veil';
    document.body.appendChild(v);
    requestAnimationFrame(()=>v.classList.add('run'));
    FX.later(()=>v.remove(), 460);
  },
  /* 播放一次性动画类（到点自动移除，避免被冻在初始帧） */
  play(el, cls, ms){
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    FX.later(()=>el.classList.remove(cls), ms);
  },
  /* 白闪（抽卡开包） */
  flash(){
    if (FX.reduced) return;
    const f = document.createElement('div');
    f.className = 'fx-flash';
    document.body.appendChild(f);
    requestAnimationFrame(()=>f.classList.add('run'));
    FX.later(()=>f.remove(), 560);
  }
};

/* 列表错峰：给容器的直接子元素编号并打上入场类 */
const STAGGER_SEL = [
  '#view .player-grid', '#view .product-grid', '#view .ms-grid', '#view .tr-grid',
  '#view .evx-tiles', '#view .evx-track', '#view .evx-days', '#view .evx-wheel',
  '#view .evx-medals', '#view .evx-pick', '#view .event-row', '#view .shortcuts',
  '#view .home-grid', '#view .pack-inv', '#view .task-list', '#view .evx-cols',
  '#view .album-grid2', '#view .gong-stats', '#view .shop-note-grid'
].join(',');

function fxStagger(root){
  if (!root) return;
  const nodes = new Set();
  STAGGER_SEL.split(',').forEach(sel=>{
    (root.querySelectorAll(sel) || []).forEach(c=>{
      [...c.children].forEach((ch, i)=>{
        if (ch.nodeType !== 1) return;
        if (ch.classList.contains('fx-anim-in-soft')) return;
        ch.style.setProperty('--i', i);
        ch.classList.add('fx-anim-in-soft');
        nodes.add(ch);
      });
    });
  });
  // 播完清掉，避免下次重渲染叠加
  FX.later(()=>{ nodes.forEach(n=>{ n.classList.remove('fx-anim-in-soft'); n.style.removeProperty('--i'); }); }, 900);
}

/* 弹层内容错峰 */
function fxModalStagger(){
  const m = document.querySelector('#modalRoot .modal');
  if (!m) return;
  [...m.querySelectorAll('.pd-hero, .stat-group, .task-row, .evx-row')].forEach((el, i)=>{
    el.style.setProperty('--i', i);
  });
}

/* 货币数字跳动 */
const fxPrevCur = {};
function fxCurrencies(){
  document.querySelectorAll('#currencies .cur').forEach(el=>{
    const key = el.className.match(/cur\s+(\w+)/);
    const b = el.querySelector('b');
    if (!b) return;
    const k = key ? key[1] : b.textContent;
    const now = b.textContent;
    const before = fxPrevCur[k];
    fxPrevCur[k] = now;
    if (before === undefined || before === now) return;
    FX.once(el, 'fx-bump', 620);
  });
}

/* ---------- rewards ---------- */
function showRewards(title, g, subtitle='奖励已发放，请查收', card=null){
  const items = rewardItems(g);
  if (!items.length && !card) { toast(title); return; }
  const root = $('#rewardRoot');
  const stars = Array.from({length:18},(_,i)=>`<i style="--x:${4+(i*37)%92}%;--y:${8+(i*53)%84}%;--d:${(i%6)*.08}s;--s:${.6+(i%4)*.25}"></i>`).join('');
  root.innerHTML = `<div class="reward-scene">
    <div class="rw-flash"></div><div class="rw-rays"></div><div class="rw-bars"></div><div class="rw-stars">${stars}</div>
    <div class="rw-panel">
      <div class="rw-kicker">REWARD UNLOCKED · F GRADE</div>
      <h2>恭喜获得</h2>
      <div class="rw-sub">${esc(title)}</div>
      <div class="rw-items">${card?`<div class="rw-card"><span>${esc(card.name[0])}</span><b>${esc(card.name)}</b><small>${esc(card.pos)} · ${card.ovr}</small></div>`:''}${items.map((i,idx)=>`<div class="rw-item" style="--i:${idx}"><span class="rw-ico">${i.ico}</span><b>${esc(i.label)}</b><small>${esc(i.val)}</small></div>`).join('')}</div>
      <div class="rw-note">${esc(subtitle)}</div>
      <button class="rw-btn" data-action="reward-close">点击领取</button>
    </div>
  </div>`;
  root.classList.add('on'); document.body.style.overflow='hidden';
  FX.play(root.querySelector('.rw-panel'), 'fx-anim-panel', 800);
  root.querySelectorAll('.rw-item').forEach((el, i)=>{
    el.style.setProperty('--i', i);
    FX.play(el, 'fx-anim-item', 1100);
  });
  FX.play(root.querySelector('.rw-card'), 'fx-anim-rcard', 900);
}
function openModal(html, payload){
  const root = $('#modalRoot'); root.innerHTML = `<div class="modal-mask" data-action="modal-mask"></div>${html}`;
  root.classList.add('on'); document.body.style.overflow='hidden'; modalPayload = payload || null;
  FX.play(root.querySelector('.modal'), 'fx-anim-modal', 460);
  FX.play(root.querySelector('.modal-mask'), 'fx-anim-mask', 340);
  fxModalStagger();
}
function closeModal(){
  const root = $('#modalRoot');
  modalPayload = null;
  if (!root.classList.contains('on')) { root.innerHTML=''; document.body.style.overflow=''; return; }
  root.classList.add('fx-closing');
  FX.later(()=>{
    root.classList.remove('on','fx-closing');
    root.innerHTML='';
    document.body.style.overflow='';
  }, 200);
}

/* ---------- nav/top ---------- */
function renderNav(){
  const mk = n => `<button class="nav-item ${view===n.id?'on':''}" data-view="${n.id}"><span class="ico">${n.ico}</span><span>${n.label}</span>${navDotFor(n.id)?'<span class="nav-dot"></span>':''}</button>`;
  $('#mainNav').innerHTML = NAV.map(mk).join('');
  $('#bottomNav').innerHTML = NAV.filter(n=>BOTTOM.includes(n.id)).map(mk).join('');
}
function curHTML(key,label,ico,cls){
  return `<div class="cur ${cls}"><span class="cur-mark">${ico}</span><div class="cur-body"><small>${label}</small><b>${fmt(state.currencies[key])}</b></div></div>`;
}
function premiumCurrenciesVisible(){
  return true;   // 联机版：券 / 水晶 一直显示，避免「领了看不到」
}
const RIVALS = (() => {
  const names = ['巅峰·阿杰','禁区老王','三分雨','铁血前锋','后仰跳投','控卫之神','篮下巨兽',
    '闪电快攻','冷面杀手','篮板机器','中投教科书','无声刺客','空中飞人','地板流大师',
    '硬汉队长','组织核心','外线炮台','内线支柱','全场紧逼','关键先生'];
  let seed = 20260501;
  const r2 = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  return Array.from({length: 39}, (_, i) => {
    const per = 9000 + Math.floor(r2() * 16000) + Math.floor(r2() * 2500);
    return {
      id: 'r' + i,
      name: names[i % names.length] + (i >= names.length ? '·' + (Math.floor(i / names.length) + 1) : ''),
      personal: per,
      team: Math.round(per * (3.2 + r2() * 1.8)),
      lv: 5 + Math.floor(r2() * 45)
    };
  });
})();
let rankTab = 'personal';

function renderTop(){
  const need = expNeed(state.level);
  const pct = Math.min(100, Math.round((state.exp || 0) / Math.max(1, need) * 100));
  const badgeN = claimableAchCount() + claimableLevelCount();
  const chip = `<button class="lv-chip" data-action="open-growth" title="球队成长与成就">
      <span class="lv-ring"><b>${state.level}</b></span>
      <span class="lv-body"><i>球队等级</i><em><s style="width:${pct}%"></s></em></span>
      ${badgeN ? `<span class="lv-dot">${badgeN}</span>` : ''}
    </button>`;
  let html = chip + curHTML('check','转会支票','支','check') + curHTML('fund','球队资金','资','fund');
  if (premiumCurrenciesVisible()) html += curHTML('honor','荣耀券','券','honor') + curHTML('crystal','荣耀水晶','晶','crystal');
  const c=$('#currencies'); c.innerHTML=html; c.classList.toggle('advanced',premiumCurrenciesVisible());
  const n = NAV.find(x=>x.id===view)||NAV[0];
  $('#pageTitle').textContent = n.label; $('#pageEyebrow').textContent = n.eyebrow;
}

/* ---------- home ---------- */
function renderHome(){
  const total = players.length, moments = momentPlayers.length;
  const totalOwned = players.filter(p=>cardOf(p).copies>0).length;
  const firstMoment = momentPlayers[0] || players[0];
  const featured = players.slice().sort((a,b)=>b.ovr-a.ovr)[0];
  const dailyTasks = TASKS.map(t => {
    const done = !!state.claims['task_'+t.id];
    return `<div class="task-row"><div class="tr-ico">✦</div><div class="tr-main"><b>${t.title}</b><span>${t.desc} · ${rewardText(t.rew)}</span></div><button class="btn sm ${done?'':'gold'}" data-action="claim-task" data-id="${t.id}" ${done?'disabled':''}>${done?'已领':'领取'}</button></div>`;
  }).join('');
  const quick = [
    ['gacha','✦','招募中心'],['shop','▤','商店'],['transfer','⇄','转会大亨'],['players','◉','球员养成'],['activities','✺','活动中心'],['backpack','▣','背包']
  ].map(([id,ico,label])=>`<button class="shortcut" data-view="${id}"><div class="sc-ico">${ico}</div><span>${label}</span></button>`).join('');
  return `
  <section class="home-hero">
    <div class="hero-copy">
      <div class="kicker">F GRADE · 巅峰对决</div>
      <h2>巅峰<span>对决</span></h2>
      <p>收集 ${players.length} 名球员，突破到 9 阶、分配能力点，组建你的首发阵容。招募、转会、活动与养成四条线同步推进。</p>
      <div class="hero-actions">
        <button class="btn gold" data-view="gacha">进入招募</button>
        ${DEBUG?'<button class="btn blue" data-action="test-tools">测试工具</button>':''}
        <button class="btn ghost" data-action="prob">概率公示</button>
      </div>
      <div class="hero-stats">
        <div><b>${total}</b><span>球员</span></div>
        <div><b>${moments}</b><span>时刻</span></div>
        <div><b>${totalOwned}</b><span>已收集</span></div>
        <div><b>${state.drawCount}</b><span>累计抽卡</span></div>
      </div>
    </div>
    <div class="hero-feature">
      ${sportCardHTML(featured,{featured:true,pose:1})}
      <div class="hero-feature-label">FEATURED · TOP OVR</div>
    </div>
  </section>
<div class="notice-strip">
    <span class="notice-tag">公告</span>
    <div class="notice-text"><b>招募概率公示已更新</b> · 十连球员概率 5.5%，普通池不含时刻紫卡 · 时刻卡仅在时刻招募与兑换所产出</div>
    <button class="btn sm ghost" data-action="prob">查看详情</button>
  </div>
  <div class="event-row">
    <div class="event-card ec-gold" data-view="gacha"><div class="ec-tag">RECRUIT</div><b>普通招募</b><span>十连必出 · 概率公示</span><div class="ec-cta">前往招募 →</div></div>
    <div class="event-card ec-violet" data-view="gacha"><div class="ec-tag">MOMENT</div><b>时刻招募</b><span>每日 1 次免费时刻抽</span><div class="ec-cta">立即抽取 →</div></div>
    <div class="event-card ec-cyan" data-view="players"><div class="ec-tag">ROSTER</div><b>球员养成</b><span>突破 · 升级 · 徽章</span><div class="ec-cta">进入养成 →</div></div>
  </div>
  <div class="shortcuts">${quick}</div>
  <div class="home-grid">
    <div class="home-card">
      <div class="hc-head"><h3>每日任务</h3><span class="small muted">全部完成领额外包</span></div>
      ${dailyTasks}
      <div style="margin-top:10px"><button class="btn sm block" data-view="activities">查看全部活动</button></div>
    </div>
    <div class="home-card">
      <div class="hc-head"><h3>敲招募锣</h3><span class="small muted">每 5-15 下一次奖励</span></div>
      <div class="gong-mini">
        <div class="gong-circle" data-action="gong" data-n="1">锣</div>
        <div class="gong-info"><b>今日 ${state.gongClicks} 下</b><span>点一下算一下 · 随机 3-17 下掉落<br>稀有概率出荣耀券 / 水晶</span><div style="margin-top:6px"><span class="small muted">只能一下一下敲</span></div></div>
      </div>
      <div class="divider"></div>
      <div class="hc-head"><h3>新手 / 内测福利</h3><span class="small muted">一次领取</span></div>
      <div class="task-row"><div class="tr-ico">券</div><div class="tr-main"><b>新手时刻礼</b><span>${actRewardText('newbie')}</span></div><button class="btn sm ghost" data-action="ev-theme" data-id="rookie">前往</button></div>
      <div class="task-row"><div class="tr-ico">晶</div><div class="tr-main"><b>内测福利</b><span>${actRewardText('inner')}</span></div><button class="btn sm ghost" data-action="ev-theme" data-id="beta">前往</button></div>
    </div>
  </div>
  <div class="section" style="margin-top:16px">
    <div class="section-head"><h3>最近招募</h3><span class="more">${state.drawCount} 次</span></div>
    <div class="panel flat"><div class="recent-list">${(state.recent||[]).slice(0,5).map(r=>recentRowHTML(r)).join('')||'<div class="small muted">还没有抽卡记录</div>'}</div></div>
  </div>`;
}
function rewardText(g){
  const arr=[]; if(g.check)arr.push('支票'+g.check+'万'); if(g.fund)arr.push('资金'+g.fund+'万'); if(g.honor)arr.push('券'+g.honor); if(g.crystal)arr.push('晶'+g.crystal); if(g.recruit)arr.push('招募包'+g.recruit); if(g.exp)arr.push('经验'+g.exp); if(g.checkPack)Object.entries(g.checkPack).forEach(([n,c])=>arr.push(n+'万支票包×'+c)); if(g.fundPack)Object.entries(g.fundPack).forEach(([n,c])=>arr.push(n+'万资金包×'+c)); return arr.join(' · ')||'奖励';
}
function recentRowHTML(r){
  if (r.type==='player') return `<div class="recent-row"><span class="rr-dot"></span>球员 · ${esc(r.player.name)}<b>${QUALITY[r.quality]?.short||''}</b></div>`;
  if (r.type==='honor') return `<div class="recent-row"><span class="rr-dot"></span>荣耀券<b>+${r.amount}</b></div>`;
  if (r.type==='crystal') return `<div class="recent-row"><span class="rr-dot"></span>荣耀水晶<b>+${r.amount}</b></div>`;
  return `<div class="recent-row"><span class="rr-dot"></span>${r.nominal}万${r.type==='checkPack'?'支票包':'资金包'}<b>×1</b></div>`;
}

/* ---------- gacha view ---------- */
function renderGacha(){
  const normal = gachaTab === 'normal';
  const probs = `<div class="rate-strip">
    <span class="rate-pill">资源包<b>94.5%</b></span><span class="rate-pill">球员<b>5%</b></span><span class="rate-pill">荣耀券<b>0.5%</b></span>
    <span class="rate-pill">银卡<b>2.5%</b></span><span class="rate-pill">金卡<b>1.5%</b></span><span class="rate-pill">紫卡<b>0.75%</b></span><span class="rate-pill">回忆<b>0.25%</b></span>
  </div>`;
  return `<div class="page-top"><div><h2>招募中心</h2><div class="sub">普通池不含时刻紫卡 · 十连球员概率 5.5% · 概率公示可查</div></div><div class="gacha-tabs"><button class="tab ${normal?'on':''}" data-action="gacha-tab" data-tab="normal">普通招募</button><button class="tab ${!normal?'on':''}" data-action="gacha-tab" data-tab="moment">时刻招募</button></div></div>
  <div class="gacha-layout">
    <div>
      <div class="gacha-banner">
        <div class="gb-copy"><div class="kicker">${normal?'STANDARD RECRUIT':'MOMENT RECRUIT'}</div><h2>${normal?'普通<em>招募</em>':'荣耀<em>时刻</em>'}</h2><p>${normal?'消耗招募卡包，获取支票包、资金包、球员卡与极小概率荣耀券。球员池只含普通球员，时刻紫卡不进入普通池。':'每天 1 次免费时刻招募，可能获得荣耀券或荣耀水晶。新手礼和 7 日登录会额外送抽取次数。'}</p>
        <div class="rate-strip">${normal?probs:'<span class="rate-pill">荣耀券 75%</span><span class="rate-pill">荣耀水晶 25%</span><span class="rate-pill">单抽券<b>50/88/188</b></span><span class="rate-pill">水晶<b>1/3/5/8</b></span>'}</div>
        </div>
        <div class="gb-pack"><div class="pack-visual" style="width:170px;height:226px" data-view="gacha"><div class="pack-brand">F GRADE</div><div class="pack-star" style="font-size:70px">✦</div><div class="pack-name" style="font-size:18px">${normal?'普通招募':'时刻招募'}</div><div class="pack-sub">${normal?'RECRUIT PACK':'MOMENT'}</div><div class="pack-strip">LOCAL TEST</div></div></div>
      </div>
      <div class="gacha-panel" style="margin-top:12px">
        <div class="gp-head"><h3>${normal?'选择招募方式':'免费时刻招募'}</h3><span>${normal?'每日 05:00 刷新':'每天 1 次免费'}</span></div>
        ${normal ? (function(){
          const free = Math.min(state.recruitFree||0, 10);
          const packs = state.packs.recruit||0;
          const total = free + packs;
          const pct = Math.round(free/10*100);
          return `<div class="gacha-quota">
            <div class="gq-main"><small>今日还可以招募</small><b>${total}<em>次</em></b></div>
            <div class="gq-split">
              <div class="gq-cell free"><span>免费次数</span><b>${free}</b><i>/ 10</i></div>
              <div class="gq-cell pack"><span>招募卡包</span><b>${packs}</b><i>张</i></div>
            </div>
            <div class="gq-bar"><i style="width:${pct}%"></i></div>
            <div class="gq-hint">免费次数每天 05:00 恢复 10 次 · 用完后消耗招募卡包</div>
          </div>`;
        })() : (function(){
          const f = state.momentFree||0, ex = state.momentExtra||0;
          return `<div class="gacha-quota">
            <div class="gq-main"><small>时刻招募可用</small><b>${f+ex}<em>次</em></b></div>
            <div class="gq-split">
              <div class="gq-cell free"><span>今日免费</span><b>${f}</b><i>/ 1</i></div>
              <div class="gq-cell pack"><span>额外次数</span><b>${ex}</b><i>次</i></div>
            </div>
            <div class="gq-hint">额外次数来自新手 7 日登录</div>
          </div>`;
        })()}
        ${normal?`<div class="draw-options">
          <div class="draw-option"><div class="do-label">单抽</div><div class="do-price">1 张<small>招募卡包</small></div><div class="do-free">${(state.recruitFree||0)>0?'优先用免费次数':'消耗 1 张卡包'} · 球员 5%</div><button class="btn gold do-btn" data-action="draw-normal" data-count="1" ${((Math.min(state.recruitFree||0,10)+(state.packs.recruit||0))<1)?'disabled':''}>招募 1 次</button></div>
          <div class="draw-option"><div class="do-label">十连</div><div class="do-price">10 张<small>招募卡包</small></div><div class="do-free">十连球员概率 5.5% · 30 抽保底必出球员</div><button class="btn blue do-btn" data-action="draw-normal" data-count="10" ${((Math.min(state.recruitFree||0,10)+(state.packs.recruit||0))<10)?'disabled':''}>十连招募</button></div>
        </div>`:`<div class="draw-options">
          <div class="draw-option"><div class="do-label">今日免费</div><div class="do-price">免费<small>每日 1 次</small></div><div class="do-free">最高 188 券 / 8 水晶</div><button class="btn gold do-btn" data-action="draw-moment" ${(state.momentFree||0)<=0?'disabled':''}>免费招募</button></div>
          <div class="draw-option"><div class="do-label">额外次数</div><div class="do-price">${state.momentExtra}<small>新手 7 日剩余</small></div><div class="do-free">每次可能出券/水晶</div><button class="btn do-btn" data-action="draw-moment" ${(state.momentExtra||0)<=0?'disabled':''}>使用额外次数</button></div>
        </div>`}
        ${normal?`<div class="pity-row">
          <span>30 抽保底</span>
          <div class="pity-bar"><i style="width:${Math.min(100,Math.round((state.pity||0)/30*100))}%"></i></div>
          <b>${state.pity||0} / 30</b>
          <em>${(state.pity||0)>=25?'快保底了！':''}</em>
        </div>`:''}
        <div class="rate-strip" style="margin-top:10px"><button class="btn sm ghost" data-action="prob">查看完整概率</button>${DEBUG?'<button class="btn sm ghost" data-action="test-tools">爆率模拟</button>':''}</div>
      </div>
      <div class="section" style="margin-top:14px"><div class="section-head"><h3>最近结果</h3></div><div class="panel flat"><div class="recent-list">${(normal?state.recent:state.momentRecent||[]).slice(0,8).map(r=>recentRowHTML(r)).join('')||'<div class="small muted">暂无记录</div>'}</div></div></div>
    </div>
    <div>
      <div class="gacha-panel">
        <div class="gp-head"><h3>概率公示</h3><span>单抽</span></div>
        <table class="prob-table"><thead><tr><th>结果</th><th>概率</th></tr></thead><tbody>
          <tr><td>支票包</td><td>55% × 94.5%</td></tr><tr><td>资金包</td><td>39.5% × 94.5%</td></tr>
          <tr><td>球员</td><td>5%</td></tr><tr><td>荣耀券</td><td>0.5%</td></tr>
          <tr><td>银 / 金 / 紫 / 回忆</td><td>2.5 / 1.5 / 0.75 / 0.25%</td></tr>
          <tr><td>十连球员</td><td>5.5%</td></tr>
        </tbody></table>
        <div class="formula" style="margin-top:9px">普通池不含时刻。十连每抽独立判定，不设额外保底。资源包进入背包后按实际额度开包。</div>
      </div>
      <div class="gacha-panel" style="margin-top:10px">
        <div class="gp-head"><h3>新手时刻礼</h3><span>NEWBIE</span></div>
        <div class="small muted" style="line-height:1.8">${actRewardText('newbie')}。领取后可在商店兑换时刻卡，或留作水晶商店使用。</div>
        <button class="btn gold block" style="margin-top:9px" data-action="claim-act" data-id="newbie" ${state.claims.newbie?'disabled':''}>${state.claims.newbie?'已领取':'领取新手时刻礼'}</button>
      </div>
      <div class="gacha-panel" style="margin-top:10px">
        <div class="gp-head"><h3>7 日额外抽</h3><span>${state.momentExtra} 次</span></div>
        <div class="small muted" style="line-height:1.8">累计登录第 1/2/3/4/5/6/7 天分别额外 +1/+1/+2/+2/+3/+3/+5 次。</div>
        <button class="btn block" style="margin-top:9px" data-view="activities">去领取 7 日奖励</button>
      </div>
    </div>
  </div>`;
}

/* ---------- shop ---------- */
function shopCard(title,tag,desc,price,action,label='购买',unit='',attrs='',art=null){
  const a = art || {kind:'bundle', glyph:'包', num:'', sk:'PACK'};
  return `<div class="shop-card">
    <div class="pp-art pp-${a.kind}">
      <span class="pp-glyph">${a.glyph}</span>
      ${a.num?`<span class="pp-num">${a.num}</span>`:''}
      <span class="pp-kind">${a.sk||''}</span>
    </div>
    <div class="pp-body">
      <div class="sc-tag">${tag}</div>
      <h4>${title}</h4>
      <p>${desc}</p>
      <div class="sc-price"><b>${price}</b><span>${unit}</span></div>
      <button class="btn block" data-action="${action}" ${attrs}>${label}</button>
    </div>
  </div>`;
}
function shopZone(cls,title,tag,sub,body){
  return `<div class="shop-zone ${cls}"><div class="shop-zone-head"><div><div class="zone-kicker">${tag}</div><h3>${title}</h3><p>${sub}</p></div><div class="zone-lines"></div></div><div class="shop-grid">${body}</div></div>`;
}
function renderShop(){
  const tabs = [['recruit','招募卡包','RECRUIT'],['check','支票直购','CHECK'],['crystal','水晶兑换','CRYSTAL'],['moment','时刻兑换','MOMENT']];
  const tabBar = tabs.map(([id,label,en])=>`<button class="shop-tab ${shopTab===id?'on':''}" data-action="shop-tab" data-tab="${id}"><span>${label}</span><small>${en}</small></button>`).join('');
  const heroCopy = {
    recruit:['招募卡包','用球队资金换取招募机会，单张或十连都能买'],
    check:['支票直购','转会专用支票，即时到账，随买随用'],
    crystal:['荣耀水晶兑换','水晶专属货架，不消耗资金与支票'],
    moment:['时刻球员兑换','荣耀券专用，单卡兑换，不进入转会市场']
  }[shopTab];

  let body = '';
  if (shopTab==='recruit'){
    body = `<div class="product-grid">
      ${shopCard('招募卡包 ×10','RECRUIT ×10','一张对应一次普通招募机会。',wan(500),'buy-recruit','购买 10 张','球队资金','data-count="10" data-cost="500"',{kind:'recruit',glyph:'✦',num:'×10',sk:'RECRUIT'})}
      ${shopCard('招募卡包 ×20','RECRUIT ×20','折合单张更便宜，适合十连。',wan(800),'buy-recruit','购买 20 张','球队资金','data-count="20" data-cost="800"',{kind:'recruit',glyph:'✦',num:'×20',sk:'RECRUIT'})}
      ${shopCard('招募卡包 ×50','RECRUIT ×50','五连十抽，长期囤货首选。',wan(1800),'buy-recruit','购买 50 张','球队资金','data-count="50" data-cost="1800"',{kind:'recruit',glyph:'✦',num:'×50',sk:'RECRUIT'})}
      <div class="shop-card featured"><div class="pp-art pp-bundle"><span class="pp-glyph">十</span><span class="pp-num">×12</span><span class="pp-kind">BUNDLE</span></div><div class="pp-body"><div class="sc-tag">超值 · 十连礼包</div><h4>十连招募礼包</h4><p>一次十连 + 额外 2 张招募卡包，球员概率 5.5%。</p><div class="sc-price"><b>${wan(1288)}</b><span>球队资金</span></div><button class="btn block" data-action="buy-recruit" data-count="12" data-cost="1288">立即购买</button></div></div>
      <div class="shop-card"><div class="pp-art pp-recruit"><span class="pp-glyph">✦</span><span class="pp-num">×1</span><span class="pp-kind">SINGLE</span></div><div class="pp-body"><div class="sc-tag">体验 · 试手</div><h4>招募卡包 ×1</h4><p>先抽一张试试手气，随时可补。</p><div class="sc-price"><b>${wan(60)}</b><span>球队资金</span></div><button class="btn block" data-action="buy-recruit" data-count="1" data-cost="60">购买 1 张</button></div></div>
    </div>`;
  } else if (shopTab==='check'){
    body = `<div class="product-grid">
      ${shopCard('转会支票 10 万','CHECK','直接获得 10 万转会支票。',wan(200),'buy-check','购买 10 万','球队资金','data-amount="10" data-cost="200"',{kind:'check',glyph:'支',num:'10 万',sk:'CHECK'})}
      ${shopCard('转会支票 40 万','CHECK','转会市场大额扫货必备。',wan(500),'buy-check','购买 40 万','球队资金','data-amount="40" data-cost="500"',{kind:'check',glyph:'支',num:'40 万',sk:'CHECK'})}
      ${shopCard('转会支票 80 万','CHECK','凑齐紫卡转会费的常用档。',wan(900),'buy-check','购买 80 万','球队资金','data-amount="80" data-cost="900"',{kind:'check',glyph:'支',num:'80 万',sk:'CHECK'})}
      <div class="shop-card featured"><div class="pp-art pp-bundle"><span class="pp-glyph">支</span><span class="pp-num">100 万</span><span class="pp-kind">CHECK BOX</span></div><div class="pp-body"><div class="sc-tag">热卖 · 大额</div><h4>支票箱 100 万</h4><p>一次到账 100 万支票，适合直接拿下紫卡。</p><div class="sc-price"><b>${wan(1088)}</b><span>球队资金</span></div><button class="btn block" data-action="buy-check" data-amount="100" data-cost="1088">立即购买</button></div></div>
      <div class="product-card"><div class="pc-tag">小额 · 补差</div><h4>转会支票 5 万</h4><p>差一点转会费时补一手。</p><div class="pc-price"><b>${wan(110)}</b><span>球队资金</span></div><button class="btn block" data-action="buy-check" data-amount="5" data-cost="110">购买 5 万</button></div>
    </div>`;
  } else if (shopTab==='crystal'){
    body = `<div class="product-grid">
      ${shopCard('支票包 10 万','1 水晶','1 个荣耀水晶兑换，开包得 1-10 万。','1 水晶','crystal-buy','兑换','荣耀水晶','data-item="check10"',{kind:'fund',glyph:'支',num:'10 万',sk:'PACK'})}
      ${shopCard('支票包 50 万','3 水晶','3 个荣耀水晶兑换，开包得 15-50 万。','3 水晶','crystal-buy','兑换','荣耀水晶','data-item="check50"',{kind:'fund',glyph:'支',num:'50 万',sk:'PACK'})}
      ${shopCard('招募卡包 ×10','3 水晶','3 个荣耀水晶兑换 10 次招募。','3 水晶','crystal-buy','兑换','荣耀水晶','data-item="recruit10"',{kind:'recruit',glyph:'✦',num:'×10',sk:'RECRUIT'})}
      ${shopCard('招募卡包 ×20','5 水晶','5 个荣耀水晶兑换 20 次招募。','5 水晶','crystal-buy','兑换','荣耀水晶','data-item="recruit20"',{kind:'recruit',glyph:'✦',num:'×20',sk:'RECRUIT'})}
      ${shopCard('荣耀券 ×1000','10 水晶','10 个水晶换 1000 券，可换时刻卡。','10 水晶','crystal-buy','兑换','荣耀水晶','data-item="honor1000"',{kind:'honor',glyph:'券',num:'×1000',sk:'HONOR'})}
    </div>`;
  } else {
    const pk = p => p.price ? p.price : (MOMENT_PRICES[p.name] || (p.ovr>=127?2000:p.ovr>=126?1000:800));
    body = `<div class="moment-shop">
      <div class="ms-head">
        <div><b>时刻球员货架</b><span>${momentPlayers.length} 张 · 单卡兑换 · 不进入转会市场</span></div>
        <div class="ms-wallet">荣耀券 <b>${fmt(state.currencies.honor)}</b></div>
      </div>
      <div class="ms-grid">${momentPlayers.map(p=>`
        <div class="ms-card">
          <button class="ms-art" data-action="open-player" data-id="${p.id}" data-max="1" title="查看卡面与面板">
            ${sportCardHTML(p,{noClick:true,size:'l'})}
          </button>
          <div class="ms-info">
            <div class="ms-name">${esc(p.name)}<em>${p.ovr}</em></div>
            <div class="ms-meta">${esc(p.pos)} · ${p.h}cm · 时刻</div>
            <div class="ms-price"><b>${pk(p)}</b><span>荣耀券</span></div>
            ${(()=>{ const full=cardOf(p).copies>=MAX_COPIES; const poor=(state.currencies.honor||0)<pk(p);
              return `<button class="btn gold block" data-action="exchange-moment" data-id="${p.id}" ${(full||poor)?'disabled':''}>${full?'已达上限':(poor?'荣耀券不足':'兑换单卡')}</button>`; })()}
          </div>
        </div>`).join('')}</div>
    </div>`;
  }

  const noteCopy = {
    recruit:['招募须知',[
      ['卡包怎么用','每张招募卡包对应 1 次普通招募，可在招募中心单抽或凑够 10 张十连。'],
      ['球员概率','单抽 5%，十连每抽 5.5%。普通池只出普通球员，时刻紫卡不进入普通池。'],
      ['资源包去向','抽到的支票包与资金包先进入背包，开包后才变成实际额度。']
    ]],
    check:['支票须知',[
      ['支票用途','转会市场买入球员需要转会支票，价格按球员基准价挂牌。'],
      ['到账方式','购买后立即进入支票余额，可用于任何位置的转会。'],
      ['卖出回收','转出球员按基准价 98% 到账，扣 2% 交易税。']
    ]],
    crystal:['水晶须知',[
      ['水晶来源','时刻招募有 25% 概率产出荣耀水晶，新手礼与活动也会赠送。'],
      ['兑换范围','支票包、招募卡包、荣耀券，不占用球队资金与支票。'],
      ['开包规则','支票包按档位开包，名义面值不等于实际获得，最高档概率最低。']
    ]],
    moment:['时刻兑换须知',[
      ['荣耀券来源','时刻招募 75% 产出荣耀券，新手礼、内测福利与活动也会发放。'],
      ['单卡兑换','兑换得到 1 张同名卡，用于突破，不会整卡直接满突。'],
      ['流通限制','时刻球员不进入转会市场，只能通过兑换获得。']
    ]]
  }[shopTab];
  const note = `<div class="shop-note"><div class="shop-note-h">${noteCopy[0]}</div><div class="shop-note-grid">${noteCopy[1].map(([t,d])=>`<div class="shop-note-item"><b>${t}</b><span>${d}</span></div>`).join('')}</div></div>`;

  return `<div class="page-top"><div><h2>商店</h2><div class="sub">四套独立货架：招募 / 支票 / 水晶 / 时刻，购买与兑换分开陈列。</div></div><div class="tag gold">球队资金 ${fmt(state.currencies.fund)}</div></div>
  <div class="shop-hero">
    <div class="shop-hero-copy"><div class="kicker">F GRADE STORE</div><h3>${heroCopy[0]}</h3><p>${heroCopy[1]}</p></div>
    <div class="shop-tabs">${tabBar}</div>
  </div>
  <div class="shop-body">${body}</div>
  ${note}`;
}
function buyRecruit(n, cost){
  cost = Number(cost) || 0;
  if (cost) { if (!canAfford('fund', cost)) { toast('球队资金不足：需要 '+wan(cost)); return; } spendCur('fund', cost); state.spendFunds += cost; }
  grant({recruit:n}); toast('已获得 '+n+' 张招募卡包'+(cost?' · 花费 '+wan(cost):'')); render();
}
function buyCheck(amount, cost){
  cost = Number(cost) || 0;
  if (cost) { if (!canAfford('fund', cost)) { toast('球队资金不足：需要 '+wan(cost)); return; } spendCur('fund', cost); state.spendFunds += cost; }
  grant({check:amount}); toast('已获得 '+wan(amount)+' 转会支票'+(cost?' · 花费 '+wan(cost):'')); render();
}
function crystalBuy(item){
  const cost = {check10:1,check50:3,recruit10:3,recruit20:5,honor1000:10}[item] || 0;
  if (!canAfford('crystal', cost)) { toast('荣耀水晶不足（需要 '+cost+' 个，当前 '+(state.currencies.crystal||0)+' 个）'); return; }
  spendCur('crystal', cost);
  if (item==='check10'){ addPack('check',10); }
  if (item==='check50'){ addPack('check',50); }
  if (item==='recruit10'){ grant({recruit:10}); }
  if (item==='recruit20'){ grant({recruit:20}); }
  if (item==='honor1000'){ grant({honor:1000}); }
  toast('兑换成功 · 消耗 '+cost+' 荣耀水晶'); saveState(); render();
}
function momentPrice(p){
  return (p.price ? p.price : (MOMENT_PRICES[p.name] || (p.ovr>=127?2000:p.ovr>=126?1000:800))) || 800;
}
function exchangeMoment(id){
  const p = byId[id]; if (!p) return;
  const price = momentPrice(p);
  const c = cardOf(p);
  if (c.copies >= MAX_COPIES){ toast(p.name + ' 已持有 ' + MAX_COPIES + ' 张（上限），无法继续兑换'); return; }
  if (!canAfford('honor', price)){
    toast('荣耀券不足：需要 ' + price + ' 张，当前 ' + (state.currencies.honor||0) + ' 张');
    return;
  }
  spendCur('honor', price);
  c.copies += 1;
  addExp(30);
  saveState();
  showRewards('时刻球员兑换成功',{},'获得 '+p.name+' 单卡 ×1（消耗 '+price+' 荣耀券）',p);
  render();
}

/* ---------- transfer ---------- */
function renderTransfer(){
  const sorters = {
    ovr: (a,b)=>b.ovr-a.ovr,
    price: (a,b)=>(b.price||100)-(a.price||100),
    name: (a,b)=>a.name.localeCompare(b.name,'zh')
  };
  const sorter = sorters[transferSort] || sorters.ovr;
  // 时刻球员不可交易：转入/转出/解雇 全部只走普通球员；关注可看全部但会标注不可交易
  const pool = transferTab==='buy' ? normalPlayers
             : transferTab==='sell' ? normalPlayers.filter(p=>cardOf(p).copies>0)
             : transferTab==='fire' ? normalPlayers.filter(p=>cardOf(p).copies>0)
             : players.slice();
  const list = pool.slice().sort(sorter);
  if (!transferSel || !list.find(p=>p.id===transferSel)) transferSel = list[0] ? list[0].id : null;
  const sel = transferSel ? byId[transferSel] : null;

  const menu = [
    ['buy','转入球员','⇩'],
    ['sell','转出球员','⇧'],
    ['fire','解雇球员','✕'],
    ['watch','我的关注','☆']
  ].map(([id,label,ico])=>`<button class="tr-menu-item ${transferTab===id?'on':''}" data-action="transfer-tab" data-tab="${id}"><span class="tr-mi-ico">${ico}</span><b>${label}</b></button>`).join('');

  const cards = list.map(p=>{
    const price = p.price || 100;
    const net = Math.round(price*0.98*100)/100;
    const watch = state.watch.includes(p.id);
    return `<div class="tr-card ${transferSel===p.id?'sel':''}" data-action="tr-select" data-id="${p.id}">
      ${sportCardHTML(p,{noClick:true,size:'m'})}
      <div class="tr-price"><span class="tr-coin">支</span><b>${transferTab==='sell'||transferTab==='fire'?wan(net):wan(price)}</b></div>
      ${watch?'<span class="tr-watch-dot" title="已关注">★</span>':''}
      ${p.special==='moment'?'<span class="tr-lock-tag">不可交易</span>':''}
    </div>`;
  }).join('');

  const detail = sel ? `
    <div class="tr-detail-card" data-action="open-player" data-id="${sel.id}" data-max="1">${sportCardHTML(sel,{noClick:true,size:'l'})}</div>
    <div class="tr-detail-name">${esc(sel.name)}<span>${esc(sel.pos)}</span></div>
    <div class="tr-detail-rows">
      <div><small>基准价</small><b>${sel.special==='moment' ? '不挂牌' : wan(sel.price||100)}</b></div>
      <div><small>持有张数</small><b>${cardOf(sel).copies}</b></div>
      <div><small>突破</small><b>${cardOf(sel).bt} 突</b></div>
      <div><small>成交税率</small><b>2%</b></div>
    </div>
    ${transferTab==='buy'
      ? (cardOf(sel).copies >= MAX_COPIES
          ? `<div class="tr-locked">持有已达上限 ${MAX_COPIES} 张 · 再买也无法继续升突</div>`
          : `<button class="btn gold block tr-detail-btn" data-action="buy-player" data-id="${sel.id}">转入 · ${wan(sel.price||100)} 支票</button>`)
      : transferTab==='sell'
      ? `<button class="btn gold block tr-detail-btn" data-action="sell-player" data-id="${sel.id}">转出 · 到账 ${wan(Math.round((sel.price||100)*0.98*100)/100)}</button>`
      : transferTab==='fire'
      ? `<button class="btn danger block tr-detail-btn" data-action="fire-player" data-id="${sel.id}">解雇 1 张（无收益）</button>`
      : sel.special==='moment'
        ? `<div class="tr-locked">时刻球员不可交易 · 只能通过荣耀券兑换获得</div>`
        : `<button class="btn blue block tr-detail-btn" data-action="watch-player" data-id="${sel.id}">${state.watch.includes(sel.id)?'取消关注':'加入关注'}</button>`}
    ` : '<div class="small muted">左侧列表里选一名球员</div>';

  const money = transferTab==='buy' ? `支票 ${fmt(state.currencies.check)}` : `可卖 ${normalPlayers.reduce((s,p)=>s+cardOf(p).copies,0)} 张`;

  /* 待收款 */
  const sales = (state.pendingSales || []).slice().sort((a,b)=>a.readyAt-b.readyAt);
  const nowTs = Date.now();
  const readyN = sales.filter(x => nowTs >= x.readyAt).length;
  const salesBlock = sales.length ? `<div class="sale-panel">
    <div class="sale-head">
      <div><b>待收款</b><span>${sales.length} 笔 · 挂出后 5 分钟 ~ 3 小时到账</span></div>
      <button class="btn sm ${readyN?'gold':'ghost'}" data-action="claim-all-sales" ${readyN?'':'disabled'}>一键领取${readyN?' '+readyN:''}</button>
    </div>
    <div class="sale-list">
      ${sales.map(x => {
        const left = x.readyAt - nowTs;
        const ok = left <= 0;
        return `<div class="sale-row ${ok?'ready':''}">
          <span class="sale-ico">支</span>
          <div class="sale-main"><b>${esc(x.playerName)}</b><span>成交 ${wan(x.price)} · 税后 ${wan(x.net)}</span></div>
          <div class="sale-right">
            <b class="sale-amount">${wan(x.net)}</b>
            <span class="sale-cd" data-sale-until="${x.readyAt}">${fmtCountdown(left)}</span>
          </div>
          <button class="btn sm ${ok?'gold':''}" data-action="claim-sale" data-id="${x.id}" ${ok?'':'disabled'}>${ok?'领取':'等待'}</button>
        </div>`;
      }).join('')}
    </div>
  </div>` : '';
  return `<div class="page-top"><div><h2>转会市场</h2><div class="sub">挂单立即成交 · 成交扣 2% 税 · 时刻球员不进入市场</div></div><div class="tag new">${money}</div></div>
  ${salesBlock}
  <div class="tr-layout">
    <aside class="tr-menu">${menu}<div class="tr-menu-foot">转会支票 <b>${fmt(state.currencies.check)}</b></div></aside>
    <div class="tr-center">
      <div class="tr-bar">
        <span class="tr-refresh">刷新倒计时：<b class="tr-clock" id="trClock">--:--:--</b></span>
        <button class="tr-sort" data-action="tr-sort">${({ovr:'总能力值降序',price:'价格从高到低',name:'姓名排序'})[transferSort]||'总能力值降序'} ▾</button>
        <div class="tr-search-wrap"><input class="tr-search" id="trSearch" placeholder="输入球员名字" autocomplete="off"><span class="tr-search-ico">⌕</span></div>
        <button class="tr-list-btn" data-action="tr-sort" title="切换排序">☰</button>
      </div>
      <div class="tr-grid" id="trGrid">${cards || '<div class="small muted" style="padding:20px">没有可交易的球员</div>'}</div>
    </div>
    <aside class="tr-detail">${detail}</aside>
  </div>`;
}
function buyPlayer(id){
  const p=byId[id]; if(!p) return;
  if (p.special === 'moment'){ toast('时刻球员不进入转会市场'); return; }
  if (cardOf(p).copies >= MAX_COPIES){
    toast(p.name + ' 已持有 ' + MAX_COPIES + ' 张（上限），再买也升不了突');
    return;
  }
  const price = p.price || 100;
  if ((state.currencies.check || 0) < price){ toast('转会支票不足，需要 ' + wan(price)); return; }
  spendCur('check', price);
  cardOf(p).copies += 1;
  state.daily = state.daily || {draw:0,gong:0,buy:0,bt:0,pack:0};
  state.daily.buy = (state.daily.buy||0) + 1;
  addExp(25);
  state.logs=[{text:'买入 '+p.name+' · '+wan(price),time:nowStr()},...(state.logs||[])].slice(0,30);
  saveState();
  toast('买入 '+p.name+' · '+wan(price)); render();
}
/* ============================================================
   玩家等级 / 经验 / 成就
   ============================================================ */
const ACHIEVEMENTS = [
  {id:'login1',  name:'初次登场', desc:'登录 1 天',            goal:1,   get:()=>state.loginDays,        rew:{check:20}},
  {id:'login3',  name:'渐入佳境', desc:'登录 3 天',            goal:3,   get:()=>state.loginDays,        rew:{fund:150}},
  {id:'login7',  name:'七日坚守', desc:'登录 7 天',            goal:7,   get:()=>state.loginDays,        rew:{fund:400, check:60}},
  {id:'login14', name:'常驻球场', desc:'登录 14 天',           goal:14,  get:()=>state.loginDays,        rew:{fund:800}},
  {id:'login30', name:'月度元老', desc:'登录 30 天',           goal:30,  get:()=>state.loginDays,        rew:{fund:2000, crystal:2}},
  {id:'draw10',  name:'初试手气', desc:'累计招募 10 次',        goal:10,  get:()=>state.drawCount,        rew:{recruit:2}},
  {id:'draw50',  name:'渐有所得', desc:'累计招募 50 次',        goal:50,  get:()=>state.drawCount,        rew:{recruit:5, check:50}},
  {id:'draw100', name:'百抽老手', desc:'累计招募 100 次',       goal:100, get:()=>state.drawCount,        rew:{honor:100}},
  {id:'draw300', name:'招募狂人', desc:'累计招募 300 次',       goal:300, get:()=>state.drawCount,        rew:{crystal:3}},
  {id:'col5',    name:'收集起步', desc:'收集 5 名球员',         goal:5,   get:()=>ownedPlayers().length,  rew:{recruit:3}},
  {id:'col10',   name:'阵容成型', desc:'收集 10 名球员',        goal:10,  get:()=>ownedPlayers().length,  rew:{check:200}},
  {id:'col20',   name:'百科全书', desc:'收集 20 名球员',        goal:20,  get:()=>ownedPlayers().length,  rew:{crystal:2}},
  {id:'bt1',     name:'首次突破', desc:'任意球员突破到 1 突',    goal:1,   get:()=>maxBtOwned(),           rew:{fund:200}},
  {id:'bt5',     name:'初露锋芒', desc:'任意球员突破到 5 突',    goal:5,   get:()=>maxBtOwned(),           rew:{honor:80}},
  {id:'bt9',     name:'满突之路', desc:'任意球员突破到 9 突',    goal:9,   get:()=>maxBtOwned(),           rew:{crystal:5}},
  {id:'lv5',     name:'小有名气', desc:'球队等级达到 5 级',      goal:5,   get:()=>state.level,            rew:{check:100}},
  {id:'lv10',    name:'声名鹊起', desc:'球队等级达到 10 级',     goal:10,  get:()=>state.level,            rew:{fund:500}},
  {id:'lv20',    name:'名震一方', desc:'球队等级达到 20 级',     goal:20,  get:()=>state.level,            rew:{honor:150}},
  {id:'pow15k',  name:'战力破万', desc:'个人战力达到 15000',     goal:15000, get:()=>personalPower(),      rew:{fund:300}},
  {id:'pow25k',  name:'锋芒毕露', desc:'个人战力达到 25000',     goal:25000, get:()=>personalPower(),      rew:{crystal:2}},
  {id:'team60k', name:'团队合力', desc:'团队战力达到 60000',     goal:60000, get:()=>teamPower(),          rew:{check:300}}
];
function maxBtOwned(){
  let m = 0;
  ownedPlayers().forEach(p => { m = Math.max(m, cardOf(p).bt); });
  return m;
}
function achClaimed(id){ return !!state.claims['ach_'+id]; }
function achDone(a){ return a.get() >= a.goal; }

function addExp(n){
  if (!n || n <= 0) return;
  state.exp += n;
  let up = 0;
  let guard = 0;
  while (state.exp >= expNeed(state.level) && guard++ < 200){
    state.exp -= expNeed(state.level);
    state.level++;
    up++;
  }
  if (up > 0){
    saveState();
    toast('球队等级提升！Lv.' + state.level);
  }
}
function claimLevelReward(l){
  if (l > state.level) { toast('等级不足'); return; }
  if (state.levelClaimed.includes(l)) { toast('已领取'); return; }
  state.levelClaimed.push(l);
  grant(levelReward(l));
  addExp(10);
  saveState();
  toast('Lv.' + l + ' 等级奖励已领取');
  render();
}
function claimAchievement(id){
  const a = ACHIEVEMENTS.find(x => x.id === id);
  if (!a) return;
  if (achClaimed(id)) { toast('已领取'); return; }
  if (!achDone(a)) { toast('条件未达成'); return; }
  state.claims['ach_'+id] = 1;
  grant(a.rew);
  addExp(25);
  saveState();
  toast('成就达成：' + a.name);
  render();
}
function claimableLevelCount(){
  let n = 0;
  for (let l = 2; l <= state.level; l++) if (!state.levelClaimed.includes(l)) n++;
  return n;
}
function claimableAchCount(){
  return ACHIEVEMENTS.filter(a => achDone(a) && !achClaimed(a.id)).length;
}

/* ---------- 每日刷新 ---------- */
function dayKey(d){
  const t = d || new Date();
  return t.getFullYear() + '-' + String(t.getMonth()+1).padStart(2,'0') + '-' + String(t.getDate()).padStart(2,'0');
}
function refreshDaily(){
  const today = dayKey();
  if (state.lastLoginDay === today) return;
  const nowDayChanged = !!state.lastLoginDay;
  if (state.lastLoginDay) state.loginDays = (state.loginDays||0) + 1;
  else state.loginDays = Math.max(1, state.loginDays||1);
  state.lastLoginDay = today;
  /* 每日重置 */
  state.gongClicks = 0;
  state.momentFree = 1;
  state.recruitFree = 10;
  if (nowDayChanged) {
    state.activityPoint = (state.activityPoint||0) + 30;
    toast('每日登录 · 活动值 +30');
  }
  state.daily = {draw:0,gong:0,buy:0,bt:0,pack:0,sell:0};
  state.memoryTaskCount = 0;
  Object.keys(state.claims||{}).forEach(k => { if (k.indexOf('task_') === 0) delete state.claims[k]; });
  /* 签到按月重置 */
  const ym = today.slice(0, 7);
  if (state.signMonth !== ym) { state.sign = 0; state.signMonth = ym; state.lastSignDay = ''; }
  saveState();
}

/* 出售：立刻成交，但支票要 5 分钟 ~ 3 小时后才到账 */
function sellPlayer(id){
  const p=byId[id]; if(!p) return;
  if (p.special === 'moment'){ toast('时刻球员不可交易'); return; }
  const c=cardOf(p); if(c.copies<=0){toast('没有可出售的卡');return;}
  const price = p.price || 100;
  const tax = 0.02;
  const net = Math.round(price*(1-tax)*100)/100;
  c.copies -= 1;
  state.daily = state.daily || {draw:0,gong:0,buy:0,bt:0,pack:0};
  state.daily.sell = (state.daily.sell||0) + 1;
  const waitMs = (5*60*1000) + Math.floor(Math.random() * (3*60*60*1000 - 5*60*1000));
  state.pendingSales = (state.pendingSales||[]);
  state.pendingSales.push({
    id: 'sale_' + Date.now() + '_' + Math.floor(Math.random()*1000),
    playerId: p.id,
    playerName: p.name,
    price, net,
    createdAt: Date.now(),
    readyAt: Date.now() + waitMs
  });
  addExp(15);
  state.logs=[{text:'挂出 '+p.name+' · 待收款 '+wan(net),time:nowStr()},...(state.logs||[])].slice(0,30);
  saveState();
  const mins = Math.round(waitMs/60000);
  toast('已挂出 ' + p.name + ' · 约 ' + (mins>=60 ? (mins/60).toFixed(1)+' 小时' : mins+' 分钟') + '后到账');
  render();
}
/* 领取已到账的支票 */
function claimSale(id){
  const list = state.pendingSales || [];
  const i = list.findIndex(x => x.id === id);
  if (i < 0){ toast('这笔收款不存在'); return; }
  const item = list[i];
  if (Date.now() < item.readyAt){ toast('还没到账，再等等'); return; }
  list.splice(i, 1);
  addCur('check', item.net);
  state.logs=[{text:'收款 '+item.playerName+' · '+wan(item.net),time:nowStr()},...(state.logs||[])].slice(0,30);
  saveState();
  toast('已收款 ' + wan(item.net));
  render();
}
function claimAllSales(){
  const list = state.pendingSales || [];
  const now = Date.now();
  const ready = list.filter(x => now >= x.readyAt);
  if (!ready.length){ toast('暂时没有可领取的收款'); return; }
  let total = 0;
  ready.forEach(x => { total += x.net; });
  state.pendingSales = list.filter(x => now < x.readyAt);
  addCur('check', total);
  saveState();
  toast('已领取 ' + wan(total) + ' 转会支票');
  render();
}
function fmtCountdown(ms){
  if (ms <= 0) return '可领取';
  const s = Math.floor(ms/1000);
  const h = Math.floor(s/3600), m = Math.floor((s%3600)/60), sec = s%60;
  if (h > 0) return h + ' 时 ' + String(m).padStart(2,'0') + ' 分';
  return String(m).padStart(2,'0') + ':' + String(sec).padStart(2,'0');
}
function nowStr(){ const d=new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }

/* ---------- players ---------- */
function playerCardHTML(p){
  const c=cardOf(p), ovr=currentOvr(p);
  const q=QUALITY[p.rarity].short;
  const sp=p.special==='moment'?' · 时刻':p.special==='memory'?' · 回忆':'';
  const owned = c.copies > 0;
  const strip = owned ? `${ovr} · ${q}${sp} · ${c.copies} 张` : '未获得';
  return `<button class="player-wrap ${owned?'':'unowned'}" data-action="open-player" data-id="${p.id}" title="${esc(p.name)}">
    <div class="player-art">${sportCardHTML(p,{noClick:true,ovr})}</div>
    <span class="player-strip">${strip}</span>
    ${owned?`<span class="player-power">${fmtPower(playerPower(p))}</span>`:''}
  </button>`;
}
function renderPlayers(){
  /* 只显示已拥有（持有 > 0）的球员 */
  const owned = players.filter(p => cardOf(p).copies > 0);
  const byFilter = {
    all: owned,
    purple: owned.filter(p=>p.rarity==='purple'),
    gold: owned.filter(p=>p.rarity==='gold'),
    silver: owned.filter(p=>p.rarity==='silver'),
    moment: owned.filter(p=>p.special==='moment'),
    memory: owned.filter(p=>p.special==='memory')
  };
  const list = byFilter[rosterFilter] || owned;
  const totalOvr = list.reduce((s,p)=>s+currentOvr(p),0);
  const avg = list.length ? Math.round(totalOvr/list.length) : 0;
  const tabs = ['all','purple','gold','silver','moment','memory'].map(f=>{
    const n = byFilter[f].length;
    const label = f==='all'?'全部':f==='purple'?'紫卡':f==='gold'?'金卡':f==='silver'?'银卡':f==='moment'?'时刻':'回忆';
    return `<button class="tab ${rosterFilter===f?'on':''}" data-action="roster-filter" data-filter="${f}" ${n?'':'disabled'}>${label}<em>${n}</em></button>`;
  }).join('');
  const empty = `<div class="roster-empty">
      <div class="re-ico">◉</div>
      <b>这里还没有球员</b>
      <span>${owned.length ? '这个分类下暂时没有已拥有的球员' : '去「招募」抽卡，或者在「转会」买入球员后就会出现在这里'}</span>
      <div class="re-actions">
        <button class="btn gold" data-action="goto" data-view="gacha">去招募</button>
        <button class="btn ghost" data-action="goto" data-view="transfer">去转会</button>
      </div>
    </div>`;
  return `<div class="page-top"><div><h2>球员</h2><div class="sub">只显示你已拥有的球员 · 未获得的球员在「图鉴」里查看</div></div><div class="tag gold">${owned.length} 名已拥有 · 平均 ${avg}</div></div>
  <div class="roster-filters">${tabs}<button class="tab ghost" data-action="goto" data-view="album">去图鉴看全部 →</button></div>
  ${list.length ? `<div class="player-grid">${list.map(playerCardHTML).join('')}</div>` : empty}`;
}
function renderAlbum(){
  const groups = [
    ['all','全部'],['moment','时刻'],['memory','回忆'],['purple','紫卡'],['gold','金卡'],['silver','银卡']
  ];
  const pass = p => albumFilter==='all' ? true
    : albumFilter==='moment' ? p.special==='moment'
    : albumFilter==='memory' ? p.special==='memory'
    : p.rarity===albumFilter;
  const list = players.filter(pass);
  const owned = players.filter(p=>cardOf(p).copies>0).length;
  const pills = groups.map(([k,l])=>{
    const n = k==='all' ? players.length
      : k==='moment' ? players.filter(p=>p.special==='moment').length
      : k==='memory' ? players.filter(p=>p.special==='memory').length
      : players.filter(p=>p.rarity===k).length;
    return `<button class="tab ${albumFilter===k?'on':''}" data-action="album-filter" data-filter="${k}">${l}<em>${n}</em></button>`;
  }).join('');
  const tiles = list.map((p,i)=>{
    const c=cardOf(p), ovr=currentOvr(p);
    const owned = c.copies > 0;
    return `<button class="player-wrap ${owned?'':'unowned'}" data-action="open-player" data-id="${p.id}" title="${esc(p.name)}">
      <span class="album-no">#${String(p._idx+1).padStart(3,'0')}</span>
      <div class="player-art">${sportCardHTML(p,{noClick:true,ovr})}</div>
      <span class="player-strip">${owned ? esc(p.name)+' · '+ovr : '未获得'}</span>
    </button>`;
  }).join('');
  return `<div class="page-top"><div><h2>图鉴</h2><div class="sub">按品质归档的球员档案 · 点亮即计入收集</div></div><div class="tag gold">${owned} / ${players.length}</div></div>
  <div class="album-progress"><span>收集进度</span><div class="evx-bar"><i style="width:${owned/players.length*100}%"></i></div><b>${Math.round(owned/players.length*100)}%</b></div>
  <div class="roster-filters album-filters">${pills}</div>
  <div class="player-grid album-grid2">${tiles}</div>`;
}
function playerDetailHTML(p, opts={}){
  const shown = opts.max ? (maxedCardOf(p) || cardOf(p)) : cardOf(p);
  const isPreview = opts.max && shown !== cardOf(p);
  const c=shown; const cur=currentAttrs(p,c); const ovr=currentOvr(p,c); const q=p.rarity; const qq=qvar(q);
  const nextBreak = c.bt < 9 ? BREAK[c.bt] : null;
  const free = c.free;
  const groupHTML = ATTR_GROUPS.map(g=>`<div class="stat-group"><h4>${g.name} · ${groupSpent(p,g,shown)}/10</h4>${g.items.map(([k,label])=>`<div class="stat-row"><span>${label}</span><div class="bar"><i style="width:${clamp(cur[k],0,150)/150*100}%;color:${qvar(q)}"></i></div><b class="${statCls(cur[k])}">${cur[k]}</b></div>`).join('')}</div>`).join('');
  const unlocked = currentBadges(p, c);
  const badges = p.badges.length ? `<div class="badges">${unlocked.map(b=>`<span class="badge"><span class="tier tier-${b.tier}">${TIERS[b.tier]||'铜'}</span>${esc(b.name)}</span>`).join('')}${c.bt<9?`<span class="badge" style="opacity:.4">＋${p.badges.length-unlocked.length} 枚待突破解锁</span>`:''}</div>` : '<div class="small muted">暂无徽章</div>';
  const hot = HOT_IDS.map(id=>`<div class="hot-cell ${p.hotzones.includes(id)?'on':''}">${p.hotzones.includes(id)?'热':''}</div>`).join('');
  return `<div class="modal wide">
    <div class="modal-head"><div><h3>${esc(p.name)} · 球员详情${isPreview?'<em class="mh-max">满突展示</em>':''}</h3><div class="mh-sub">${QUALITY[q].label} · ${SPECIAL[p.special]} · ${esc(p.pos)} · ${p.h}cm · ${esc(p.hand)} · 持有 ${cardOf(p).copies} 张</div></div><button class="modal-close" data-action="modal-close">×</button></div>
    <div class="modal-body">
      <div class="pd-hero">
        <div class="pd-card">${sportCardHTML(p,{large:true,noClick:true,ovr,bt:c.bt,pose:1})}</div>
        <div class="pd-info">
          <h2 class="pd-name">${esc(p.name)}</h2><div class="pd-sub"><span class="tag ${q}">${QUALITY[q].label}</span>${p.special!=='none'?`<span class="tag ${p.special}">${SPECIAL[p.special]}</span>`:''}<span class="tag">${esc(p.pos)}</span><span class="tag">${p.h}cm</span></div>
          <div class="pd-ovr"><small>OVR · ${c.bt} 突</small>${ovr}</div>
          <div class="pd-meta"><div>突破<b>${c.bt} / 9</b></div><div>能力点<b>${Object.values(c.alloc).reduce((s,n)=>s+n,0)}</b></div><div>持有<b>${cardOf(p).copies} / ${MAX_COPIES}</b></div><div>基准价<b>${p.special==='moment'?'—':wan(p.price||100)}</b></div></div>
          ${isPreview ? '' : (()=>{
            const have = cardOf(p).copies;
            const need = nextBreak ? nextBreak.cost : 0;
            const fundNeed = nextBreak ? (BREAK_FUND[c.bt]||0) : 0;
            const enough = nextBreak && have >= need;
            const fundOK = (state.currencies.fund||0) >= fundNeed;
            const pct = nextBreak ? Math.min(100, Math.round(have/need*100)) : 100;
            if (!nextBreak) return `<div class="pd-hold full"><div class="pd-hold-row"><span>已满突</span><b>持有 ${have} 张</b></div><div class="pd-hold-tip">MAX · 无需继续突破</div></div>`;
            return `<div class="pd-hold ${enough?'ok':'lack'}">
              <div class="pd-hold-row">
                <span>持有该球员</span>
                <b>${have} <small>张 · 本次需 ${need} 张</small></b>
              </div>
              <div class="pd-hold-bar"><i style="width:${pct}%"></i></div>
              <div class="pd-hold-tip">
                ${enough
                  ? `<span class="ok">材料已够</span> 突破消耗 ${need} 张 + ${wan(fundNeed)}资金${fundOK?'':' · <span class="bad">资金不足</span>'}`
                  : `<span class="bad">还差 ${need-have} 张</span> 同名卡 · 去「招募」或「转会」获取`}
              </div>
            </div>`;
          })()}
          <div class="pd-actions">
            ${isPreview?'<div class="pd-preview-note">这是满突展示数值，实际养成进度见球员页</div>':`<button class="btn gold" data-action="bt" data-id="${p.id}" ${(!nextBreak||cardOf(p).copies<nextBreak.cost)?'disabled':''}>突破 +1 ${nextBreak?`（${cardOf(p).copies}/${nextBreak.cost} 张 · ${nextBreak.pts}点）`:'（已满突）'}</button>`}
            ${isPreview?'':`<button class="btn" data-action="max-bt" data-id="${p.id}">一键满突</button>
            <button class="btn ghost" data-action="points" data-id="${p.id}">能力点面板</button>
            <button class="btn ghost" data-action="reset-player" data-id="${p.id}">重置</button>`}
          </div>
          <div class="pd-bar"><span>突破进度</span><div class="bd"><i style="width:${c.bt/9*100}%"></i></div><span>${c.bt} / 9</span></div>
        </div>
      </div>
      <div class="detail-grid">
        <div class="panel"><div class="section-head"><h3>36 项数值</h3><span class="more">&lt;80 灰 / 80-109 绿 / ≥110 紫</span></div><div class="stat-groups">${groupHTML}</div></div>
        <div>
          <div class="panel" style="margin-bottom:10px"><div class="section-head"><h3>徽章</h3><span class="more">${currentBadges(p,c).length} / ${p.badges.length} 枚 · 突破解锁</span></div>${badges}</div>
          <div class="panel"><div class="section-head"><h3>热区</h3><span class="more">${p.hotzones.length} 个</span></div><div class="hot-grid">${hot}</div><div class="small muted" style="margin-top:6px;line-height:1.7">${p.hotzones.map(h=>HOT_LABEL[h]).join(' · ')||'无热区'}</div></div>
        </div>
      </div>
    </div>
    <div class="modal-actions"><button class="btn ghost" data-action="modal-close">关闭</button></div>
  </div>`;
}
function openPlayer(id, opts){
  const p=byId[id]; if(!p) return;
  openModal(playerDetailHTML(p, opts||{}), {type:'player', id, max: !!(opts&&opts.max)});
}
function openPoints(id){
  const p=byId[id]; const c=cardOf(p);
  const spent=Object.values(c.alloc).reduce((s,n)=>s+n,0);
  if(c.free<=0 && spent<=0){ toast('暂无能力点'); return; }
  const rows = ATTR_GROUPS.map(g=>`<div class="panel" style="margin-bottom:8px"><div class="section-head"><h3>${g.name}</h3><span class="more">${groupSpent(p,g)} 点 · 每项 +1</span></div><div class="point-list">${g.items.map(([k,label])=>`<div class="point-row"><span>${label} · ${currentAttrs(p)[k]}</span><div class="point-ops"><button class="btn sm" data-action="alloc-minus" data-id="${p.id}" data-attr="${k}" ${(c.alloc[k]||0)<=0?'disabled':''}>−</button><button class="btn sm gold" data-action="alloc" data-id="${p.id}" data-attr="${k}" ${c.free<=0?'disabled':''}>+</button></div></div>`).join('')}</div></div>`).join('');
  openModal(`<div class="modal narrow"><div class="modal-head"><div><h3>能力点面板 · ${esc(p.name)}</h3><div class="mh-sub">自动加点可随时重置 · 剩余 ${c.free} 点 · 已分配 ${spent} 点</div></div><button class="modal-close" data-action="modal-close">×</button></div><div class="modal-body"><div class="point-pool"><span>剩余能力点</span><b>${c.free}</b><small>已自动分配 ${spent}</small></div><div class="act-actions" style="margin-bottom:10px"><button class="btn ghost" data-action="alloc-reset" data-id="${p.id}">重置全部</button><button class="btn gold" data-action="alloc-auto" data-id="${p.id}" ${c.free<=0?'disabled':''}>自动分配</button></div>${rows}</div><div class="modal-actions"><button class="btn gold" data-action="modal-close">完成</button></div></div>`, {type:'points',id});
}
function breakPlayer(id){
  const p=byId[id],c=cardOf(p); if(c.bt>=9){toast('已满突');return;} const b=BREAK[c.bt];
  if(c.copies < b.cost){toast('同名卡不足，需要 '+b.cost+' 张');return;}
  const fundNeed = BREAK_FUND[c.bt] || 0;
  if((state.currencies.fund||0) < fundNeed){toast('球队资金不足，需要 '+wan(fundNeed));return;}
  const before=snapshotPlayer(p);
  spendCur('fund', fundNeed); state.spendFunds += fundNeed;
  c.copies-=b.cost; c.bt++;
  state.daily = state.daily || {draw:0,gong:0,buy:0,bt:0,pack:0};
  state.daily.bt = (state.daily.bt||0) + 1;
  const auto=autoAllocate(p,b.pts);
  const after=snapshotPlayer(p); saveState();
  addExp(40);
  showUpgrade(p,'break',before,after,auto,badgeDiff(before,after,p));
}
function maxBt(id){ const p=byId[id],c=cardOf(p); let guard=0; while(c.bt<9 && guard++<20){ const b=BREAK[c.bt]; const fundNeed=BREAK_FUND[c.bt]||0; if(c.copies<b.cost || (state.currencies.fund||0)<fundNeed) break; spendCur('fund',fundNeed); state.spendFunds+=fundNeed; c.copies-=b.cost; c.bt++; autoAllocate(p,b.pts); } saveState(); openPlayer(id); }
function resetPlayer(id){ const p=byId[id]; const keep=cardOf(p).copies; state.cards[id]={copies:keep,bt:0,free:0,alloc:{},growth:{},allBonus:0}; saveState(); openPlayer(id); }

/* ---------- 活动中心 5.0：全屏主题页 + 每个子活动独立面板 ---------- */

/* 面板零件 -------------------------------------------------- */
function evBar(pct, cls=''){
  return `<div class="evx-bar ${cls}"><i style="width:${clamp(Math.round(pct),0,100)}%"></i></div>`;
}
function evRow(ico, title, desc, right='', cls=''){
  return `<div class="evx-row ${cls}"><span class="evx-row-ico">${ico}</span><div class="evx-row-main"><b>${title}</b><span>${desc}</span></div><div class="evx-row-right">${right}</div></div>`;
}
function evTile(ico, name, sub, foot, cls=''){
  return `<div class="evx-tile ${cls}"><span class="evx-tile-ico">${ico}</span><b>${name}</b><span class="evx-tile-sub">${sub}</span>${foot?`<em>${foot}</em>`:''}</div>`;
}
function evHead(title, right=''){
  return `<div class="evx-ph"><h4>${title}</h4>${right?`<span>${right}</span>`:''}</div>`;
}
function evClaimBtn(id, label, claimed, extra=''){
  return `<button class="evx-claim" data-action="claim-act" data-id="${id}" ${claimed?'disabled':''} ${extra}>${claimed?'已领取':label}</button>`;
}

/* 24 个子活动面板，每个都不一样 ---------------------------------- */
const EV_PANELS = {
  /* —— 时刻招募 —— */
  moment(){
    const free = `<span class="evx-badge green">今日免费 1 次</span>`;
    return `${evHead('时刻招募','75% 荣耀券 · 25% 荣耀水晶')}
      <div class="evx-cols">
        <div class="evx-box">
          <div class="evx-box-h"><b>卡池状态</b>${free}</div>
          ${evRow('✦','每日免费抽','每天 05:00 重置，不累计','1 次')}
          ${evRow('◈','额外次数','新手 7 日登录赠送','' + state.momentExtra + ' 次')}
          ${evRow('◷','本周期已抽','计入内测纪念档案','' + state.momentDraws + ' 次')}
        </div>
        <div class="evx-box">
          <div class="evx-box-h"><b>结果概率</b><span class="evx-badge">公示</span></div>
          ${evBar(75)}<div class="evx-bar-lab"><span>荣耀券 50 / 88 / 188</span><b>75%</b></div>
          ${evBar(25,'violet')}<div class="evx-bar-lab"><span>荣耀水晶 1 / 3 / 5 / 8</span><b>25%</b></div>
        </div>
      </div>`;
  },
  momentback(){
    const list = momentPlayers.slice(0,4).map(p=>{
      const base = p.price || MOMENT_PRICES[p.name] || 800;
      const off = Math.round(base*0.8);
      return evTile('返', p.name, `${p.ovr} · ${QUALITY[p.rarity].label}`, `${off} 券 <s>${base}</s>`);
    }).join('');
    return `${evHead('时刻返场','限时 8 折，仅本周期')}
      <div class="evx-tiles">${list || '<div class="evx-empty">本期没有返场卡</div>'}</div>`;
  },
  exchange(){
    const rows = momentPlayers.map(p=>{
      const price = p.price || MOMENT_PRICES[p.name] || 800;
      const full = cardOf(p).copies >= MAX_COPIES;
      const poor = (state.currencies.honor||0) < price;
      return evRow('券', p.name, `${p.ovr} · ${QUALITY[p.rarity].label} · ${p.pos}`,
        `<button class="evx-mini" data-action="exchange-moment" data-id="${p.id}" ${(full||poor)?'disabled':''}>${full?'已满':(poor?price+' 券 · 不足':price+' 券兑换')}</button>`);
    }).join('');
    return `${evHead('荣耀券兑换','荣耀券专用，不进转会市场')}
      <div class="evx-box">${rows || '<div class="evx-empty">暂无可兑换卡</div>'}</div>`;
  },
  crystal(){
    const items = [
      ['支','10 万支票包','开包得 1-10 万','1 水晶','check10'],
      ['支','50 万支票包','开包得 15-50 万','3 水晶','check50'],
      ['招','10 张招募卡包','10 次普通招募','3 水晶','recruit10'],
      ['招','20 张招募卡包','20 次普通招募','5 水晶','recruit20'],
      ['券','1000 荣耀券','换时刻卡用','10 水晶','honor1000']
    ];
    return `${evHead('水晶兑换','荣耀水晶专属货架')}
      <div class="evx-tiles">${items.map(([i,n,s,c,k])=>`<div class="evx-tile"><span class="evx-tile-ico">${i}</span><b>${n}</b><span class="evx-tile-sub">${s}</span><em>${c}</em><button class="evx-mini wide" data-action="crystal-buy" data-item="${k}">兑换</button></div>`).join('')}</div>`;
  },

  /* —— 限时福利 —— */
  winter(){
    const steps = [['登录 1 天','给 300 万资金',1],['完成 3 次招募','给 30 万支票',2],['敲锣 100 下','给 5 张招募包',3]];
    return `${evHead('迎冬好礼','任务式季节活动 · 剩 3 天')}
      <div class="evx-cols">
        <div class="evx-box">${steps.map(([t,d,i])=>evRow(i===1?'①':i===2?'②':'③', t, d, `<span class="evx-badge ${state.claims['winter']?'':'green'}">${state.claims['winter']?'已完成':'进行中'}</span>`)).join('')}</div>
        <div class="evx-box center">
          <div class="evx-big">${state.claims['winter']?'已达成':'0 / 3'}</div>
          <div class="evx-big-lab">任务进度</div>
          ${evClaimBtn('winter','领取迎冬好礼',!!state.claims['winter'])}
        </div>
      </div>`;
  },
  weekend(){
    return `${evHead('周末福利','周六 05:00 — 周一 05:00')}
      <div class="evx-cols two">
        <div class="evx-box"><div class="evx-box-h"><b>周六登录包</b><span class="evx-badge">200 万</span></div>
          <div class="evx-lines"><span>球队资金 200 万</span><span>转会支票 20 万</span><span>招募卡包 2 张</span></div></div>
        <div class="evx-box"><div class="evx-box-h"><b>周日登录包</b><span class="evx-badge">300 万</span></div>
          <div class="evx-lines"><span>球队资金 300 万</span><span>转会支票 30 万</span><span>招募卡包 3 张</span></div></div>
      </div>
      <div class="evx-foot">${evClaimBtn('weekend','领取周末礼包',!!state.claims['weekend'])}</div>`;
  },
  cumdraw(){
    const marks = [[10,'10 抽','50 万支票'],[30,'30 抽','10 张招募包'],[60,'60 抽','30 万支票'],[100,'100 抽','1 水晶'],[150,'150 抽','3 水晶']];
    const cur = state.drawCount;
    return `${evHead('累计招募',`当前 ${cur} 抽`)}
      <div class="evx-track">${marks.map(([n,l,r])=>`<div class="evx-node ${cur>=n?'on':''}"><b>${l}</b><span>${r}</span></div>`).join('')}</div>
      ${evBar(cur/150*100)}<div class="evx-bar-lab"><span>0</span><b>${Math.min(cur,150)} / 150</b></div>`;
  },
  wheel(){
    const cells = [['资金 100 万','缓'],['支票 10 万','支'],['招募包 1','招'],['荣耀券 50','券'],['水晶 1','晶'],['资金 300 万','缓'],['支票 30 万','支'],['招募包 3','招']];
    return `${evHead('幸运转盘','每天免费 1 次 · 每 10 次保底中档')}
      <div class="evx-wheel">${cells.map(([n,i],idx)=>`<div class="evx-wcell ${idx===state.wheelSpins%8?'on':''}"><i>${i}</i><span>${n}</span></div>`).join('')}</div>
      <div class="evx-foot"><span class="evx-badge">已转 ${state.wheelSpins} 次</span>${evClaimBtn('wheel','转一次',!!state.claims['wheel'])}</div>`;
  },

  /* —— 收藏精选 —— */
  collection(){
    const total = players.length;
    const owned = players.filter(p=>cardOf(p).copies>0).length;
    const marks = [5,10,15,20,total];
    const achN = claimableAchCount();
    return `${evHead('图鉴收集',`已收集 ${owned} / ${total}`)}
      ${achN ? `<div class="evx-foot"><span class="evx-badge green">${achN} 个成就可领取</span><button class="evx-mini" data-action="open-growth">打开成长</button></div>` : ''}
      <div class="evx-track">${marks.map((n,i)=>`<div class="evx-node ${owned>=n?'on':''}"><b>${n} 名</b><span>${['招募包 5','支票包 10','招募包 10','支票包 20','水晶 2'][i]}</span></div>`).join('')}</div>
      ${evBar(owned/total*100)}<div class="evx-bar-lab"><span>收集进度</span><b>${Math.round(owned/total*100)}%</b></div>`;
  },
  invite(){
    const code = 'FGRADE-' + String(1000 + players.length*7).slice(-4);
    return `${evHead('邀请好友','好友升到 5 级双方各得一份')}
      <div class="evx-cols">
        <div class="evx-box center"><div class="evx-code">${code}</div><div class="evx-big-lab">我的邀请码</div>
          <button class="evx-mini wide" data-action="ev-copy" data-text="${code}">复制邀请码</button></div>
        <div class="evx-box"><div class="evx-box-h"><b>邀请进度</b></div>
          ${evRow('①','好友注册','填写邀请码即绑定','0 / 1')}
          ${evRow('②','好友 5 级','升级后自动到账','—')}
        </div>
      </div>`;
  },
  festival(){
    const have = state.activityPoint || 0;
    return `${evHead('节日活动',`活动值 ${have} · 可反复兑换`)}
      ${activityPointBar()}
      <div class="evx-tiles">${FESTIVAL_ITEMS.map((it,i)=>{
        const ok = have >= it.cost;
        return `<div class="evx-tile"><span class="evx-tile-ico">${it.ico}</span><b>${it.name}</b>
          <span class="evx-tile-sub ${ok?'':'lack'}">${it.cost} 活动值</span>
          <button class="evx-mini wide" data-action="ev-buy" data-kind="festival" data-idx="${i}" ${ok?'':'disabled'}>${ok?'兑换':'活动值不足'}</button></div>`;
      }).join('')}</div>`;
  },
  eventshop(){
    const have = state.activityPoint || 0;
    return `${evHead('活动兑换',`活动值 ${have} · 兑换即到账`)}
      ${activityPointBar()}
      <div class="evx-tiles">${EVENTSHOP_ITEMS.map((it,i)=>{
        const ok = have >= it.cost;
        return `<div class="evx-tile"><span class="evx-tile-ico">${it.ico}</span><b>${it.name}</b>
          <span class="evx-tile-sub ${ok?'':'lack'}">${it.cost} 活动值</span>
          <button class="evx-mini wide" data-action="ev-buy" data-kind="eventshop" data-idx="${i}" ${ok?'':'disabled'}>${ok?'兑换':'活动值不足'}</button></div>`;
      }).join('')}</div>`;
  },

  /* —— 新手起步 —— */
  newbie(){
    return `${evHead('新手时刻礼','一次性领取')}
      <div class="evx-cols">
        <div class="evx-box center">
          <div class="evx-gift">券</div>
          <div class="evx-big">${ACT_REWARDS.newbie.g.honor}</div>
          <div class="evx-big-lab">荣耀券</div>
        </div>
        <div class="evx-box">
          <div class="evx-box-h"><b>礼包内容</b><span class="evx-badge">新手专享</span></div>
          <div class="evx-lines">${Object.entries(ACT_REWARDS.newbie.g).map(([k,v])=>{
            const L={check:'转会支票',fund:'球队资金',honor:'荣耀券',crystal:'荣耀水晶',recruit:'招募卡包'}[k]||k;
            const U={check:' 万',fund:' 万',honor:' 张',crystal:' 个',recruit:' 张'}[k]||'';
            return `<span>${L} ${v}${U}</span>`;
          }).join('')}<span>可用来抽卡起步</span></div>
          <div class="evx-foot">${evClaimBtn('newbie','领取新手时刻礼',!!state.claims.newbie)}</div>
        </div>
      </div>`;
  },
  sign7(){
    const days = [1,1,2,2,3,3,5];
    return `${evHead('七日登录',`已领 ${state.sign7} / 7 天 · 累计登录 ${state.loginDays} 天 · 额外时刻抽 +${days.reduce((a,b)=>a+b,0)}`)}
      <div class="evx-days">${days.map((n,i)=>`<div class="evx-day ${state.sign7>=i+1?'on':''}"><b>第${i+1}天</b><i>${i===6?'✦':'券'}</i><span>+${n} 抽</span></div>`).join('')}</div>
      <div class="evx-foot"><button class="evx-claim" data-action="sign7" ${(state.sign7>=7||state.lastSign7Day===dayKey())?'disabled':''}>${state.sign7>=7?'七日已领完':(state.lastSign7Day===dayKey()?'今日已领 · 明天再来':'领取第 '+(state.sign7+1)+' 天')}</button></div>`;
  },
  memory(){
    const cand = players.filter(p=>p.special==='memory');
    const mv = state.memoryValue || 0;
    const used = state.memoryTaskCount || 0;
    const left = Math.max(0, 10 - used);
    const pct = Math.min(100, Math.round(mv / 30 * 100));
    return `<div class="mem-wrap">${evHead('回忆球员','选一名回忆球员 · 30 回忆值换 1 张')}
      <div class="evx-pick">${cand.map(p=>`<button class="evx-pickcard ${state.memoryChoice===p.id?'on':''}" data-action="memory-choice" data-id="${p.id}">
        <span class="evx-pick-ico">忆</span><b>${esc(p.name)}</b><span>${p.ovr} · ${esc(p.pos)}</span><em>持有 ${cardOf(p).copies} 张</em>
      </button>`).join('')}</div>
      <div class="ap-bar mem">
        <span>回忆值</span><b>${mv}</b>
        <em>完成下面的每日任务获得 · 30 点换 1 张</em>
        <i class="ap-prog"><s style="width:${pct}%"></s></i>
      </div>
      <div class="mem-tasks">${MEMORY_TASKS.map(t=>{
        const got = Math.min(t.get(), t.goal), done = memTaskDone(t), claimed = memTaskClaimed(t);
        const p = Math.round(got/t.goal*100);
        return `<div class="mem-task ${claimed?'done':(done?'ready':'')}">
          <div class="mt-main">
            <b>${t.name}</b>
            <span>${got} / ${t.goal} · 奖励回忆值 +${t.rew}</span>
            <i class="mt-bar"><s style="width:${p}%"></s></i>
          </div>
          <button class="evx-mini ${done&&!claimed?'gold':''}" data-action="claim-mem-task" data-id="${t.id}" ${(!done||claimed)?'disabled':''}>${claimed?'已领':(done?'领取':'未完成')}</button>
        </div>`;
      }).join('')}</div>
      <div class="evx-foot">
        <button class="evx-mini" data-action="memory-redeem" ${(!state.memoryChoice||mv<30)?'disabled':''}>30 回忆值换 1 张${state.memoryChoice?'':'（先选球员）'}</button>
      </div></div>`;
  },
  growth(){
    const tiers = [[10,'50 万资金'],[20,'20 万支票'],[30,'5 张招募包'],[40,'50 万支票'],[50,'1 水晶']];
    const lv = state.passLevel;
    return `${evHead('成长基金',`当前通行证 Lv.${lv}`)}
      <div class="evx-track">${tiers.map(([l,r])=>`<div class="evx-node ${lv>=l?'on':''}"><b>Lv.${l}</b><span>${r}</span></div>`).join('')}</div>
      <div class="evx-foot">${evClaimBtn('growth','领取成长基金',!!state.claims.growth)}<span class="evx-badge">全部免费</span></div>`;
  },

  /* —— 每日日常 —— */
  sign(){
    const grid = Array.from({length:30},(_,i)=>{
      const d=i+1, big = d%7===0;
      return `<div class="evx-day ${state.sign>=d?'on':''} ${big?'big':''}"><b>${d}</b><i>${big?'✦':'包'}</i></div>`;
    }).join('');
    const monthNew = state.sign === 0;
    return `${evHead('每日签到',`已签 ${state.sign} / 30 天 · 累计登录 ${state.loginDays} 天`)}
      ${monthNew?`<div class="evx-note" style="margin:0 0 8px;color:#ffd37a">新月开始 · 签到进度已重置，第 7/14/21/28 天双倍</div>`:''}
      <div class="evx-cal">${grid}</div>
      <div class="evx-foot">
        <button class="evx-claim" data-action="claim-sign" ${(state.sign>=30||state.lastSignDay===dayKey())?'disabled':''}>${state.sign>=30?'本月已签完':(state.lastSignDay===dayKey()?'今日已签 · 明天再来':'签到第 '+(state.sign+1)+' 天')}</button>
        <span class="evx-badge">第 7/14/21/28 天双倍</span>
      </div>`;
  },
  tasks(){
    const rows = TASKS.map(t=>{
      const done = !!state.claims['task_'+t.id];
      return evRow('✓', t.title, `${t.desc} · ${rewardText(t.rew)}`, `<button class="evx-mini ${done?'':'gold'}" data-action="claim-task" data-id="${t.id}" ${done?'disabled':''}>${done?'已领':'领取'}</button>`);
    }).join('');
    const wrows = WEEK_TASKS.map(t=>{
      const done = !!state.claims['week_'+t.id];
      return evRow('◆', t.title, `${t.desc} · ${rewardText(t.rew)}`, `<button class="evx-mini ${done?'':'gold'}" data-action="claim-week" data-id="${t.id}" ${done?'disabled':''}>${done?'已领':'领取'}</button>`);
    }).join('');
    return `${evHead('每日任务','每日 05:00 刷新')}
      <div class="evx-cols two"><div class="evx-box">${rows}</div><div class="evx-box">${wrows}</div></div>`;
  },
  pass(){
    const levels=[1,5,10,15,20,25,30,35,40,45,50];
    return `${evHead('通行证',`Lv.${state.passLevel} / 50 · 无付费高级版`)}
      <div class="evx-track tight">${levels.map(l=>{
        const r = passReward(l);
        const tag = l>=50?'终极大奖':(l%10===0?'大奖':(l%5===0?'小奖':'资源'));
        return `<div class="evx-node ${state.passLevel>=l?'on':''}"><b>${l}</b><span>${tag}</span><em>${r.check}支票 · ${r.fund}资金${r.crystal?' · '+r.crystal+'水晶':''}</em></div>`;
      }).join('')}</div>
      <div class="evx-foot">
        <span class="evx-badge">活动值 ${state.activityPoint||0}</span>
        <button class="evx-mini" data-action="pass-up" ${(state.passLevel>=50 || (state.activityPoint||0)<100)?'disabled':''}>${state.passLevel>=50?'已满级':'升 5 级（100 活动值）'}</button>
        <button class="evx-mini gold" data-action="pass-claim-all">领取已达等级奖励</button>
      </div>
      <div class="evx-note">活动值来源：每日登录 +30 · 每日任务 +10 · 敲锣 +2 · 招募 +1</div>`;
  },
  gong(){
    const n = state.gongClicks;
    return `${evHead('敲招募锣',`今日 ${n} 下 · 收件箱 ${(state.gongInbox||[]).reduce((s,x)=>s+x.n,0)} 个`)}
      <div class="evx-cols">
        <div class="evx-box center">
          <button class="evx-gong" data-action="gong" data-n="1">锣</button>
          <div class="evx-foot"><span class="evx-badge">一下一下敲 · 没有快捷</span></div>
        </div>
        <div class="evx-box">
          <div class="evx-box-h"><b>掉落规则</b></div>
          <div class="evx-lines"><span>每 3-17 下掉一个奖励</span><span>58% 支票包 / 40% 资金包 / 1.5% 券 / 0.5% 水晶</span><span>奖励先进收件箱</span></div>
          <div class="evx-foot"><button class="evx-claim" data-action="gong-claim">一键领取到背包</button></div>
        </div>
      </div>`;
  },

  /* —— 内测纪念 —— */
  inner(){
    return `${evHead('内测福利','内测期间一次性发放')}
      <div class="evx-cols">
        <div class="evx-box center"><div class="evx-gift red">测</div><div class="evx-big">1000 + 20</div><div class="evx-big-lab">荣耀券 + 荣耀水晶</div></div>
        <div class="evx-box">
          <div class="evx-box-h"><b>福利清单</b><span class="evx-badge red">限量</span></div>
          <div class="evx-lines"><span>荣耀券 1000 张</span><span>荣耀水晶 20 个</span><span>招募卡包 20 张</span><span>支票 500 万 · 资金 1000 万</span></div>
          <div class="evx-foot">${evClaimBtn('inner','领取内测福利',!!state.claims.inner)}</div>
        </div>
      </div>`;
  },
  inner7(){
    const days = [1,2,2,3,3,4,10];
    return `${evHead('内测 7 日','累计登录领额外时刻抽')}
      <div class="evx-days">${days.map((n,i)=>`<div class="evx-day ${state.sign7>=i+1?'on':''}"><b>第${i+1}天</b><i>测</i><span>+${n} 抽</span></div>`).join('')}</div>
      <div class="evx-foot"><button class="evx-claim" data-action="claim-act" data-id="inner7" ${state.claims.inner7?'disabled':''}>${state.claims.inner7?'已领取':'领取内测 7 日'}</button></div>`;
  },
  memorial(){
    const badges = [['首抽','完成第 1 次招募',state.drawCount>0],['百抽','累计 100 次招募',state.drawCount>=100],['满突','任意球员满突',Object.values(state.cards).some(c=>c.bt>=9)],['全图鉴','收集全部球员',players.every(p=>cardOf(p).copies>0)],['万金','累计消耗 1 亿资金',state.spendFunds>=10000],['纪念','内测全程参与',true]];
    return `${evHead('内测纪念','上线后不再复刻')}
      <div class="evx-medals">${badges.map(([n,d,on])=>`<div class="evx-medal ${on?'on':''}"><span>${on?'★':'☆'}</span><b>${n}</b><em>${d}</em></div>`).join('')}</div>
      <div class="evx-foot">${evClaimBtn('memorial','领取纪念奖励',!!state.claims.memorial)}</div>`;
  }
};

function activityBody(id){
  const fn = EV_PANELS[id];
  if (typeof fn !== 'function') return '<div class="evx-empty">这个活动还没有内容</div>';
  try { return fn(); } catch(e){ return '<div class="evx-empty">这个活动的内容加载失败</div>'; }
}

const EV_THEMES = [
  {id:'moment', label:'时刻招募', icon:'✦', c1:'#0b3327', c2:'#1d8a55', big:'MOMENT', timerKind:'month',
   desc:'消耗荣耀券抽取时刻球员，\n每天还有一次免费机会。',
   sides:[{n:'概率公示',a:'prob'},{n:'卡池阵容',a:'ev-sub',id:'exchange'},{n:'兑换入口',a:'ev-sub',id:'crystal'},{n:'活动记录',a:'ev-record'}],
   chips:['免费 1 次','75% 券 / 25% 水晶'],
   blue:{label:'去招募',a:'go-moment'}, red:{label:'卡池阵容',a:'ev-sub',id:'exchange'},
   subs:[{id:'moment',name:'时刻招募',on:true},{id:'momentback',name:'时刻返场'},{id:'exchange',name:'荣耀券兑换'},{id:'crystal',name:'水晶兑换'}]},

  {id:'limited', label:'限时福利', icon:'⏱', c1:'#0b2d4a', c2:'#2f7fd8', big:'SEASON', timerKind:'week',
   desc:'季节与周末限时福利，\n过期奖励自动补发。',
   sides:[{n:'活动说明',a:'ev-info'},{n:'奖励清单',a:'ev-sub',id:'weekend'},{n:'累计进度',a:'ev-sub',id:'cumdraw'},{n:'往期记录',a:'ev-record'}],
   chips:['剩 1 天','奖励可补发'],
   blue:{label:'去参与',a:'ev-sub',id:'winter'}, red:{label:'查看进度',a:'ev-sub',id:'cumdraw'},
   subs:[{id:'winter',name:'迎冬好礼',on:true},{id:'weekend',name:'周末福利'},{id:'cumdraw',name:'累计招募'},{id:'wheel',name:'幸运转盘'}]},

  {id:'select', label:'收藏精选', icon:'❖', c1:'#3a2408', c2:'#c98a1e', big:'ARCHIVE', timerKind:'month',
   desc:'收集球员、邀请好友，\n解锁限定收集奖励。',
   sides:[{n:'图鉴进度',a:'view',view:'album'},{n:'邀请规则',a:'ev-sub',id:'invite'},{n:'兑换入口',a:'ev-sub',id:'eventshop'},{n:'收集奖励',a:'ev-sub',id:'collection'}],
   chips:['每 5 名领一次','活动值'],
   blue:{label:'打开图鉴',a:'view',view:'album'}, red:{label:'活动兑换',a:'ev-sub',id:'eventshop'},
   subs:[{id:'collection',name:'图鉴收集',on:true},{id:'invite',name:'邀请好友'},{id:'festival',name:'节日活动'},{id:'eventshop',name:'活动兑换'}]},

  {id:'rookie', label:'新手起步', icon:'☘', c1:'#0a3a24', c2:'#2fbf6a', big:'ROOKIE', timerKind:'rookie',
   desc:'七日成长路线，\n从第一张卡到第一套阵容。',
   sides:[{n:'成长路线',a:'ev-sub',id:'growth'},{n:'奖励总览',a:'ev-sub',id:'newbie'},{n:'新手指引',a:'ev-info'},{n:'七天节奏',a:'ev-sub',id:'sign7'}],
   chips:['七日共 17 抽','全部免费'],
   blue:{label:'领取新手礼',a:'claim-act',id:'newbie'}, red:{label:'七日登录',a:'ev-sub',id:'sign7'},
   subs:[{id:'newbie',name:'新手时刻礼',on:true},{id:'sign7',name:'七日登录'},{id:'memory',name:'回忆球员'},{id:'growth',name:'成长基金'}]},

  {id:'daily', label:'每日日常', icon:'▤', c1:'#0a2233', c2:'#2f8fbf', big:'DAILY', timer:'每日 05:00 刷新',
   desc:'签到、任务、通行证与招募锣，\n每天上线都有事做。',
   sides:[{n:'签到日历',a:'ev-sub',id:'sign'},{n:'任务列表',a:'ev-sub',id:'tasks'},{n:'通行证',a:'ev-sub',id:'pass'},{n:'招募锣',a:'ev-sub',id:'gong'}],
   chips:['签到 / 任务 / 通行证','每日 05:00 刷新'],
   blue:{label:'立即签到',a:'claim-sign'}, red:{label:'任务列表',a:'ev-sub',id:'tasks'},
   subs:[{id:'sign',name:'每日签到',on:true},{id:'tasks',name:'每日任务'},{id:'pass',name:'通行证'},{id:'gong',name:'敲招募锣'}]},

  {id:'beta', label:'内测纪念', icon:'⚑', c1:'#3a0a0a', c2:'#c22b1e', big:'BETA', timer:'长期开放',
   desc:'内测专属福利与纪念徽章，\n上线后不再复刻。',
   sides:[{n:'内测说明',a:'ev-info'},{n:'纪念墙',a:'ev-sub',id:'memorial'},{n:'福利一览',a:'ev-sub',id:'inner'},{n:'七日节奏',a:'ev-sub',id:'inner7'}],
   chips:['限量发放','上线后绝版'],
   blue:{label:'领取内测福利',a:'claim-act',id:'inner'}, red:{label:'查看纪念',a:'ev-sub',id:'memorial'},
   subs:[{id:'inner',name:'内测福利',on:true},{id:'inner7',name:'内测 7 日'},{id:'memorial',name:'内测纪念'}]}
];

let evThemeId = 'moment';
let evSubId = null;
function evTheme(){ return EV_THEMES.find(t=>t.id===evThemeId) || EV_THEMES[0]; }

function evbtnHTML(b){
  if (!b) return '';
  const cls = b.cls || '';
  if (b.a === 'view') return `<button class="evx-btn ${cls}" data-view="${b.view}">${b.label}</button>`;
  /* 今日已签 / 已领 -> 变灰 + 改文案 */
  let label = b.label, dis = '';
  if (b.a === 'claim-sign' && (state.sign>=30 || state.lastSignDay === dayKey())){
    label = state.sign>=30 ? '本月已签完' : '今日已签 · 明天再来';
    dis = ' disabled';
  }
  if (b.a === 'sign7' && state.lastSign7Day === dayKey()){
    label = '今日已领 · 明天再来'; dis = ' disabled';
  }
  return `<button class="evx-btn ${cls}" data-action="${b.a}"${b.id?` data-id="${b.id}"`:''}${dis}>${label}</button>`;
}

function renderActivities(){
  const th = evTheme();
  const sub = th.subs.find(x=>x.id===evSubId) || th.subs[0];
  const majors = EV_THEMES.map(t=>`
    <button class="evx-major ${t.id===th.id?'on':''}" data-action="ev-theme" data-id="${t.id}">
      ${themeHasClaim(t.id)?'<span class="evx-dot"></span>':''}<i>${t.icon}</i><b>${t.label}</b>
    </button>`).join('');
  const subs = th.subs.map(x=>`
    <button class="evx-subitem ${x.id===sub.id?'on':''}" data-action="ev-sub" data-id="${x.id}">
      ${x.name}${subClaimable(x.id)?'<em></em>':''}
    </button>`).join('');
  const side = th.sides.map((s,i)=>`
    <button class="evx-sidebtn" ${s.a==='view'?`data-view="${s.view}"`:`data-action="${s.a}"${s.id?` data-id="${s.id}"`:''}`}>
      <span class="evx-sb-ico">${['▣','◔','⌂','%','◈'][i%5]}</span><b>${s.n}</b>
    </button>`).join('');
  const feat = th.id==='moment'
    ? (momentPlayers.slice().sort((a,b)=>b.ovr-a.ovr)[0] || players[0])
    : th.id==='rookie'
    ? (normalPlayers.slice().sort((a,b)=>a.ovr-b.ovr)[0] || players[0])
    : th.id==='beta'
    ? (players.filter(p=>p.special!=='none')[0] || players[0])
    : (normalPlayers.slice().sort((a,b)=>b.ovr-a.ovr)[0] || players[0]);
  const blue = {...th.blue, cls:'blue'};
  const red = {...th.red, cls:'red'};
  const fxAttr = pendingFx.theme ? 'data-fx="theme"' : (pendingFx.sub ? 'data-fx="sub"' : '');
  pendingFx.theme = null; pendingFx.sub = null;
  return `<div class="evx" data-theme="${th.id}" ${fxAttr} style="--c1:${th.c1};--c2:${th.c2}">
    <button class="evx-back" data-action="ev-back">‹ 返回大厅</button>
    <aside class="evx-rail">${majors}</aside>
    <div class="evx-side">
      <div class="evx-themehead"><span>F GRADE</span><b>${th.label}</b></div>
      <nav class="evx-sublist">${subs}</nav>
      <div class="evx-sidefoot">活动值 <b>${state.activityPoint||0}</b><em>登录/任务/敲锣/招募获得</em></div>
    </div>
    <main class="evx-stage">
      <div class="evx-art" aria-hidden="true"><i></i><b></b></div>
      <div class="evx-ghost">${th.big}</div>
      <div class="evx-titlebox">
        <h1>${sub.name}<button class="evx-q" data-action="ev-info">?</button></h1>
        <p>${th.desc.replace(/\n/g,'<br>')}</p>
      </div>
      <div class="evx-timer">◷ ${themeTimer(th)}</div>
      <div class="evx-hero">
        <div class="evx-cardwrap" data-action="open-player" data-id="${feat.id}" data-max="1">${sportCardHTML(feat,{noClick:true,size:'l'})}<div class="evx-playtip">点击查看卡面与面板</div></div>
      </div>
      <div class="evx-actions">${side}</div>
      <div class="evx-bottom">
        <span class="evx-chip"><i>◉</i>${th.chips[0]}</span>
        <span class="evx-pity">${th.chips[1]==='活动值'?('活动值 '+(state.activityPoint||0)):th.chips[1]}</span>
      </div>
      <div class="evx-cta">${evbtnHTML(blue)}${evbtnHTML(red)}</div>
      <div class="evx-panel">
        <div class="evx-panel-in">${activityBody(sub.id)}</div>
      </div>
    </main>
  </div>`;
}

function evInfoModal(){
  const th = evTheme();
  const rows = th.subs.map(x=>`<div class="task-row"><div class="tr-ico">✺</div><div class="tr-main"><b>${x.name}</b><span>${(EV_PANELS[x.id]?'已开放':'筹备中')} · 点击左侧列表切换</span></div></div>`).join('');
  openModal(`<div class="modal"><div class="modal-head"><div><h3>${th.label} · 活动说明</h3><div class="mh-sub">${themeTimer(th)}</div></div><button class="modal-close" data-action="modal-close">×</button></div>
    <div class="modal-body">
      <div class="formula">${th.desc.replace(/\n/g,'<br>')}</div>
      <div class="section-head" style="margin-top:12px"><h3>包含内容</h3></div>${rows}
      <div class="section-head" style="margin-top:12px"><h3>规则</h3></div>
      <div class="formula">${th.chips[0]} · ${th.chips[1]}。活动奖励领取后进入背包或直接到账，重复领取会被拦截。</div>
    </div>
    <div class="modal-actions"><button class="btn gold" data-action="modal-close">知道了</button></div></div>`);
}

function evRecordModal(){
  const logs = (state.logs||[]).slice(0,12);
  openModal(`<div class="modal"><div class="modal-head"><div><h3>活动记录</h3><div class="mh-sub">最近的招募与交易</div></div><button class="modal-close" data-action="modal-close">×</button></div>
    <div class="modal-body">${logs.length?`<div class="task-list">${logs.map(l=>`<div class="task-row"><div class="tr-ico">◷</div><div class="tr-main"><b>${esc(l.text)}</b><span>${l.time}</span></div></div>`).join('')}</div>`:'<div class="small muted">还没有记录</div>'}</div>
    <div class="modal-actions"><button class="btn gold" data-action="modal-close">关闭</button></div></div>`);
}

/* ---------- claim handlers ---------- */
/* 活动奖励唯一数据源：文案与实发都从这里读 */
const ACT_REWARDS = {
  newbie:    {title:'新手时刻礼',   g:{honor:100, recruit:5, check:100}},
  inner:     {title:'内测福利',     g:{honor:200, crystal:2, recruit:10, check:300, fund:500}},
  inner7:    {title:'内测 7 日福利', g:{recruit:5, check:100, fund:200}},
  launch:    {title:'上线福利',     g:{honor:100, recruit:5, check:200, fund:300}},
  winter:    {title:'迎冬好礼',     g:{check:30, fund:300, recruit:5}},
  weekend:   {title:'周末福利',     g:{check:20, fund:200, recruit:2}},
  memorial:  {title:'内测纪念',     g:{check:50}},
  growth:    {title:'新手成长基金', g:{check:50, fund:500, recruit:5}},
  cumdraw:   {title:'累计招募',     g:{check:50, recruit:10}},
  cumspend:  {title:'累计消耗',     g:{check:30, fund:300}},
  collection:{title:'图鉴收集',     g:{check:40, recruit:5}},
  invite:    {title:'邀请好友',     g:{check:20, recruit:3}},
  festival:  {title:'节日活动',     g:{check:20, fund:200, recruit:3}},
  eventshop: {title:'活动兑换',     g:{check:10, fund:100, recruit:2}},
  momentback:{title:'时刻返场福利', g:{honor:60}}
};
function actRewardText(id){ const a = ACT_REWARDS[id]; return a ? rewardText(a.g) : ''; }
function claimAct(id){
  if (state.claims[id]) { toast('已领取'); return; }
  const def = ACT_REWARDS[id];
  let g = def ? def.g : null, title = def ? def.title : '奖励领取';
  if(id==='wheel'){g={check:10,fund:100,recruit:1};title='幸运转盘';state.wheelSpins++; if(rnd()<.15)g.crystal=(g.crystal||0)+1;}
  if(!g){toast('该活动需要单独操作');return;}
  state.claims[id]=true; grant(g); addExp(20); showRewards(title,g); render();
}
function claimTask(id){
  if(state.claims['task_'+id])return; const t=TASKS.find(x=>x.id===id); if(!t)return;
  state.claims['task_'+id]=true; grant(t.rew); addExp(10);
  state.activityPoint=(state.activityPoint||0)+10;
  toast('任务奖励已领取 · 活动值 +10'); render();
}
function claimWeek(id){
  if(state.claims['week_'+id])return; const t=WEEK_TASKS.find(x=>x.id===id); if(!t)return;
  state.claims['week_'+id]=true; grant(t.rew); addExp(20);
  state.activityPoint=(state.activityPoint||0)+30;
  toast('周任务奖励已领取 · 活动值 +30'); render();
}
function claimSign(){
  if(state.sign>=30){toast('本月已签满');return;}
  if(state.lastSignDay===dayKey()){toast('今天已经签过了，明天再来');return;}
  const d=state.sign+1; state.sign=d;
  state.lastSignDay=dayKey();
  state.activityPoint=(state.activityPoint||0)+10;
  const g = d%7===0 ? {check:20,fund:300,recruit:3,crystal:d===28?2:0} : {check:5,fund:60,recruit:1};
  grant(g); showRewards('签到第 '+d+' 天',g); render();
}
function sign7(){
  if(state.sign7>=7){toast('已领完');return;}
  if(state.lastSign7Day===dayKey()){toast('今天已经领过了，明天再来');return;}
  state.lastSign7Day=dayKey();
  state.activityPoint=(state.activityPoint||0)+10;
  state.sign7++; state.momentExtra+= [1,1,2,2,3,3,5][state.sign7-1];
  const g= state.sign7===7 ? {check:50,fund:500,recruit:5,crystal:1} : {check:10,fund:100,recruit:1};
  grant(g); showRewards('新手 7 日第 '+state.sign7+' 天',g,'额外时刻抽次数 +'+[1,1,2,2,3,3,5][state.sign7-1]); render();
}
function passReward(l){
  if (l >= 50) return {check:300, fund:3000, recruit:20, crystal:10};
  if (l % 10 === 0) return {check:120, fund:1200, recruit:8, crystal:3};
  if (l % 5 === 0)  return {check:60,  fund:600,  recruit:4, crystal:1};
  return {check:20, fund:200, recruit:1};
}
function claimPass(l){
  if(state.passLevel<l||state.passClaimed.includes(l))return;
  state.passClaimed.push(l);
  const g=passReward(l);
  grant(g); showRewards('通行证 Lv.'+l,g); render();
}
const PASS_UP_COST = 100;
function passUp(){
  if(state.passLevel>=50){ toast('通行证已满级'); return; }
  if((state.activityPoint||0) < PASS_UP_COST){ toast('活动值不足：升 5 级需要 '+PASS_UP_COST+' 活动值（当前 '+(state.activityPoint||0)+'）'); return; }
  state.activityPoint -= PASS_UP_COST;
  state.passLevel=Math.min(50,state.passLevel+5);
  saveState(); render();
}
function passClaimAll(){
  const levels=[1,5,10,15,20,25,30,35,40,45,50].filter(l=>state.passLevel>=l && !state.passClaimed.includes(l));
  if(!levels.length){ toast('没有可领取的通行证奖励'); return; }
  let g={check:0,fund:0,recruit:0,crystal:0};
  levels.forEach(l=>{
    state.passClaimed.push(l);
    const r = passReward(l);
    g.check+=r.check||0; g.fund+=r.fund||0; g.recruit+=r.recruit||0; g.crystal+=r.crystal||0;
  });
  grant(g); showRewards('通行证奖励 × '+levels.length+' 档',g); render();
}
function passMax(){ state.passLevel=50; saveState(); render(); }
function memoryChoice(id){ if(state.memoryChoice){toast('已选择');return;} state.memoryChoice=id; saveState(); toast('已选择 '+byId[id].name); render(); }
function memoryRedeem(){ if(!state.memoryChoice){toast('先选择回忆球员');return;} const p=byId[state.memoryChoice]; if(cardOf(p).copies>=MAX_COPIES){toast(p.name+' 已持有 '+MAX_COPIES+' 张（上限）');return;} if((state.memoryValue||0)<30){toast('回忆值不足（需要 30，当前 '+(state.memoryValue||0)+'）');return;} state.memoryValue-=30; cardOf(p).copies+=1; addExp(15); saveState(); showRewards('回忆球员兑换',{},'获得 '+p.name+' ×1（30 回忆值）'); render(); }
function memoryTask(){ toast('回忆值现在需要通过每日任务获得'); render(); }
function memoryMax(){ toast('该功能已关闭：回忆球员只能通过回忆值兑换'); return; }

/* ---------- 云端：战力上报 + 账号设置 ---------- */
function reportCloudPower(){
  if (!window.FGRADE_CLOUD || !window.FGRADE_CLOUD.enabled) return;
  try { window.FGRADE_CLOUD.reportPower(personalPower(), teamPower(), ownedPlayers().length); }
  catch(e){}
}
function openAccountPanel(){
  const prof = (window.FGRADE_CLOUD && window.FGRADE_CLOUD.profile()) || {};
  const team = prof.team || '';
  const nick = prof.nickname || '';
  const phone = prof.phone || '';
  const isCloud = !!(window.FGRADE_CLOUD && window.FGRADE_CLOUD.enabled);
  openModal(`<div class="modal narrow acc-modal">
    <div class="modal-head"><div><h3>账号设置</h3><div class="mh-sub">${isCloud?'云端账号 · 换设备登录同一手机号即可继续':'当前为本地模式（未连接服务器）'}</div></div><button class="modal-close" data-action="modal-close">×</button></div>
    <div class="modal-body">
      <div class="acc-id">${phone? `<span>账号</span><b>${esc(phone)}</b>` : '<span>账号</span><b>本地模式</b>'}</div>
      <div class="field"><label>队伍名 <small>2-12 字，排行榜显示</small></label><input id="accTeam" maxlength="12" value="${esc(team)}" placeholder="例如：巅峰火箭队"></div>
      <div class="field"><label>昵称 <small>玩家名</small></label><input id="accNick" maxlength="16" value="${esc(nick)}" placeholder="例如：篮球老炮"></div>
      <button class="btn gold block" id="accSave" ${isCloud?'':'disabled'}>保存资料</button>
      <div class="divider"></div>
      <div class="acc-sub">修改密码</div>
      <div class="field"><label>原密码</label><input id="accOld" type="password" autocomplete="current-password" placeholder="当前密码"></div>
      <div class="field"><label>新密码</label><input id="accNew" type="password" autocomplete="new-password" placeholder="至少 6 位"></div>
      <button class="btn block" id="accPwd" ${isCloud?'':'disabled'}>修改密码</button>
    </div>
    <div class="modal-actions">
      ${isCloud?'<button class="btn ghost" id="accOut">退出登录</button>':''}
      <button class="btn" data-action="modal-close">关闭</button>
    </div>
  </div>`);

  setTimeout(function(){
    var save = document.getElementById('accSave');
    if (save) save.addEventListener('click', function(){
      var t = (document.getElementById('accTeam').value||'').trim();
      var nk = (document.getElementById('accNick').value||'').trim();
      if (t.length < 2) { toast('队伍名至少 2 个字'); return; }
      save.disabled = true; save.textContent = '保存中…';
      window.FGRADE_CLOUD.setProfile(t, nk).then(function(res){
        save.disabled = false; save.textContent = '保存资料';
        if (!res.ok) { toast((res.data && res.data.error) || '保存失败'); return; }
        toast('资料已保存');
        closeModal(); render();
      }).catch(function(){ save.disabled = false; save.textContent = '保存资料'; toast('网络错误'); });
    });
    var pwd = document.getElementById('accPwd');
    if (pwd) pwd.addEventListener('click', function(){
      var o = document.getElementById('accOld').value||'';
      var nw = document.getElementById('accNew').value||'';
      if (nw.length < 6) { toast('新密码至少 6 位'); return; }
      pwd.disabled = true; pwd.textContent = '提交中…';
      window.FGRADE_CLOUD.changePassword(o, nw).then(function(res){
        pwd.disabled = false; pwd.textContent = '修改密码';
        if (!res.ok) { toast((res.data && res.data.error) || '修改失败'); return; }
        document.getElementById('accOld').value=''; document.getElementById('accNew').value='';
        toast('密码已修改');
      }).catch(function(){ pwd.disabled = false; pwd.textContent = '修改密码'; toast('网络错误'); });
    });
    var out = document.getElementById('accOut');
    if (out) out.addEventListener('click', function(){
      if (confirm('确定退出登录？云端存档已保存。')) { window.FGRADE_CLOUD.logout(); }
    });
  }, 60);
}
document.addEventListener('fgrade:open-account', openAccountPanel);

/* ---------- growth ---------- */
function openGrowth(){
  const need = expNeed(state.level);
  const pct = Math.min(100, Math.round((state.exp||0) / Math.max(1, need) * 100));

  const lvStart = Math.max(2, state.level - 6);
  let lvRows = '';
  for (let l = state.level; l >= lvStart; l--){
    const claimed = state.levelClaimed.includes(l);
    const rw = levelReward(l);
    lvRows += `<div class="gw-row ${claimed?'done':''}">
      <span class="gw-lv">Lv.${l}</span>
      <div class="gw-main"><b>等级奖励 · Lv.${l}</b><span>${rewardText(rw)}</span></div>
      <button class="btn sm ${claimed?'':'gold'}" data-action="claim-level" data-l="${l}" ${claimed?'disabled':''}>${claimed?'已领':'领取'}</button>
    </div>`;
  }
  if (!lvRows) lvRows = '<div class="gw-empty">升到 2 级后可以领取第一份等级奖励</div>';

  const achRows = ACHIEVEMENTS.map(a => {
    const got = a.get();
    const done = achDone(a);
    const claimed = achClaimed(a.id);
    const p = Math.min(100, Math.round(got / a.goal * 100));
    return `<div class="gw-row ach ${claimed?'done':''}">
      <span class="gw-ico ${done?'on':''}">${done?'★':'☆'}</span>
      <div class="gw-main">
        <b>${a.name}${claimed?' · 已领取':''}</b>
        <span>${a.desc} · ${fmtPower(Math.min(got,a.goal))}/${fmtPower(a.goal)}</span>
        <i class="gw-bar"><s style="width:${p}%"></s></i>
      </div>
      <button class="btn sm ${done&&!claimed?'gold':''}" data-action="claim-ach" data-id="${a.id}" ${(!done||claimed)?'disabled':''}>${claimed?'已领':(done?'领取':'未达成')}</button>
    </div>`;
  }).join('');

  openModal(`<div class="modal growth-modal">
    <div class="modal-head"><div><h3>球队成长</h3><div class="mh-sub">升级、突破、招募、转会都会获得经验</div></div><button class="modal-close" data-action="modal-close">×</button></div>
    <div class="modal-body">
      <div class="gw-hero">
        <div class="gw-lvbig"><small>球队等级</small><b>${state.level}</b></div>
        <div class="gw-expbox">
          <div class="gw-exp"><i style="width:${pct}%"></i></div>
          <span>经验 ${fmtPower(state.exp||0)} / ${fmtPower(need)}</span>
        </div>
      </div>
      <div class="gw-sec"><h4>等级奖励<em>${claimableLevelCount() ? '可领 '+claimableLevelCount() : '暂无可领'}</em></h4>${lvRows}</div>
      <div class="gw-sec"><h4>成就<em>${claimableAchCount() ? '可领 '+claimableAchCount() : '进行中'}</em></h4>${achRows}</div>
    </div>
    <div class="modal-actions"><button class="btn gold" data-action="modal-close">完成</button></div>
  </div>`);
}

/* ============================================================
   红点：哪里有「可领取」哪里才亮
   ============================================================ */
function subClaimable(id){
  const C = state.claims || {};
  switch(id){
    case 'newbie':     return !C.newbie;
    case 'inner':      return !C.inner;
    case 'inner7':     return !C.inner7;
    case 'launch':     return !C.launch;
    case 'winter':     return !C.winter;
    case 'weekend':    return !C.weekend;
    case 'memorial':   return !C.memorial;
    case 'growth':     return !C.growth;
    case 'momentback': return !C.momentback;
    case 'wheel':      return !C.wheel;
    case 'cumdraw':    return !C.cumdraw && (state.drawCount||0) >= 10;
    case 'cumspend':   return !C.cumspend && ((state.spendFunds||0) + (state.spendChecks||0)) > 0;
    case 'collection': return !C.collection && ownedPlayers().length >= 5;
    case 'invite':     return !C.invite;
    case 'sign':       return (state.sign||0) < 30;
    case 'sign7':      return (state.sign7||0) < 7;
    case 'tasks':      return TASKS.some(t => !C['task_'+t.id]);
    case 'gong':       return (state.gongInbox||[]).length > 0;
    case 'memory':     return (state.memoryValue||0) >= 30;
    default:           return false;
  }
}
function themeHasClaim(themeId){
  const th = EV_THEMES.find(t => t.id === themeId);
  return th ? th.subs.some(x => subClaimable(x.id)) : false;
}
function anyActivityClaim(){ return EV_THEMES.some(t => themeHasClaim(t.id)); }
function recruitDot(){ return (state.recruitFree||0) > 0 || (state.momentFree||0) > 0; }
function backpackDot(){ return (state.gongInbox||[]).length > 0; }
function navDotFor(id){
  if (id === 'gacha') return recruitDot();
  if (id === 'activities') return anyActivityClaim();
  if (id === 'backpack') return backpackDot();
  return false;
}

/* ---------- 回忆任务（每日 3 个，靠玩法完成） ---------- */
const MEMORY_TASKS = [
  {id:'draw', name:'今日招募 3 次',    goal:3,  rew:12, get:()=> (state.daily||{}).draw||0},
  {id:'gong', name:'今日敲锣 30 下',   goal:30, rew:10, get:()=> (state.daily||{}).gong||0},
  {id:'trade', name:'今日完成 1 次转会', goal:1,  rew:8,  get:()=> ((state.daily||{}).buy||0)+((state.daily||{}).sell||0)}
];
function memTaskDone(t){ return t.get() >= t.goal; }
function memTaskClaimed(t){ return !!(state.claims||{})['mem_'+t.id]; }
function claimMemoryTask(id){
  const t = MEMORY_TASKS.find(x => x.id === id);
  if (!t) return;
  if (memTaskClaimed(t)){ toast('今天已经领过了'); return; }
  if (!memTaskDone(t)){ toast('还没完成：' + t.name + '（' + Math.min(t.get(),t.goal) + '/' + t.goal + '）'); return; }
  state.claims['mem_'+t.id] = true;
  state.memoryValue = (state.memoryValue||0) + t.rew;
  addExp(5);
  saveState();
  toast('回忆值 +' + t.rew + '（当前 ' + state.memoryValue + '）');
  render();
}

/* ---------- 活动倒计时（真实计算） ---------- */
function fmtLeft(ms){
  if (ms <= 0) return '已结束';
  const d = Math.floor(ms/86400000), h = Math.floor(ms%86400000/3600000), m = Math.floor(ms%3600000/60000);
  if (d > 0) return d + ' 天 ' + h + ' 时';
  if (h > 0) return h + ' 时 ' + m + ' 分';
  return m + ' 分';
}
function themeTimer(th){
  const now = Date.now();
  if (th.timerKind === 'month'){
    const e = new Date(now); e.setMonth(e.getMonth()+1, 1); e.setHours(5,0,0,0);
    return '本期剩余 ' + fmtLeft(e - now);
  }
  if (th.timerKind === 'week'){
    const e = new Date(now);
    const dow = e.getDay() === 0 ? 7 : e.getDay();
    e.setDate(e.getDate() + (8 - dow)); e.setHours(5,0,0,0);
    return '本周剩余 ' + fmtLeft(e - now);
  }
  if (th.timerKind === 'rookie'){
    const start = state.createdAt || now;
    const end = start + 7*86400000;
    return end > now ? '剩余 ' + fmtLeft(end - now) : '已结束';
  }
  return th.timer || '';
}

/* ---------- 活动值兑换 ---------- */
const FESTIVAL_ITEMS = [
  {ico:'资', name:'资金 500 万',  cost:100, give:{fund:500}},
  {ico:'支', name:'支票 50 万',   cost:80,  give:{check:50}},
  {ico:'招', name:'招募卡包 5 张', cost:60,  give:{recruit:5}},
  {ico:'晶', name:'荣耀水晶 1',   cost:300, give:{crystal:1}}
];
const EVENTSHOP_ITEMS = [
  {ico:'支', name:'10 万支票包',  cost:10,  give:{checkPack:10}},
  {ico:'支', name:'50 万支票包',  cost:45,  give:{checkPack:50}},
  {ico:'招', name:'10 张招募卡包', cost:30, give:{recruit:10}},
  {ico:'券', name:'1000 荣耀券',  cost:200, give:{honor:1000}}
];
function buyActivityItem(kind, idx){
  const list = kind === 'festival' ? FESTIVAL_ITEMS : EVENTSHOP_ITEMS;
  const it = list[Number(idx)];
  if (!it) return;
  const have = state.activityPoint || 0;
  if (have < it.cost){ toast('活动值不足：需要 ' + it.cost + '，当前 ' + have); return; }
  state.activityPoint = have - it.cost;
  if (it.give.fund) addCur('fund', it.give.fund);
  if (it.give.check) addCur('check', it.give.check);
  if (it.give.crystal) addCur('crystal', it.give.crystal);
  if (it.give.honor) addCur('honor', it.give.honor);
  if (it.give.recruit) state.packs.recruit = (state.packs.recruit||0) + it.give.recruit;
  if (it.give.checkPack) addPack('check', it.give.checkPack);
  addExp(5);
  saveState();
  toast('兑换成功：' + it.name + ' · 消耗 ' + it.cost + ' 活动值');
  render();
}
function activityPointBar(){
  const n = state.activityPoint || 0;
  return `<div class="ap-bar"><span>活动值</span><b>${n}</b><em>每日登录 +30 · 每日任务 +10 · 敲锣 +2 · 招募 +1</em></div>`;
}

/* ---------- rank ---------- */
/* 榜单来源：云端真实数据；离线时退回本地模拟对手 */
function rankRows(kind){
  const mine = kind === 'team' ? teamPower() : personalPower();
  const remote = window.FGRADE_RANK && window.FGRADE_RANK[kind];
  const hasRemote = !!(window.FGRADE_RANK && Array.isArray(remote));
  const rows = [];
  if (hasRemote){
    remote.forEach(function(r){
      rows.push({ id: r.uid || r.name, name: r.name, lv: r.lv || 1, power: r.power, me: false });
    });
  } else {
    RIVALS.forEach(function(r){
      rows.push({ id: r.id, name: r.name, lv: r.lv, power: kind === 'team' ? r.team : r.personal, me: false });
    });
  }
  rows.push({ id: 'me', name: MY_TEAM, lv: state.level, power: mine, me: true });
  rows.sort(function(a,b){ return b.power - a.power; });
  return rows;
}
function fmtPower(n){ return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function renderRank(){
  const kind = rankTab;
  const rows = rankRows(kind);
  const myIdx = rows.findIndex(r => r.me);
  const myRank = myIdx + 1;
  const myPower = rows[myIdx].power;
  const above = myIdx > 0 ? rows[myIdx - 1] : null;
  const gap = above ? Math.max(0, above.power - myPower) : 0;
  const best = personalPowerPlayer();

  const tabs = `<div class="rank-tabs">
    <button class="tab ${kind==='personal'?'on':''}" data-action="rank-tab" data-tab="personal">个人战力</button>
    <button class="tab ${kind==='team'?'on':''}" data-action="rank-tab" data-tab="team">团队战力</button>
  </div>`;

  const mineCard = `<div class="rank-me">
    <div class="rm-rank"><small>我的排名</small><b>#${myRank}</b></div>
    <div class="rm-main">
      <b>${MY_TEAM}</b>
      <span>Lv.${state.level} · ${kind==='personal' ? '个人战力（最高球员）' : '团队战力（全队总和）'}</span>
      ${kind==='personal' && best ? `<em>最高：${esc(best.name)} · ${fmtPower(playerPower(best))}</em>` : ''}
      ${kind==='team' ? `<em>全队 ${ownedPlayers().length} 名球员合计</em>` : ''}
    </div>
    <div class="rm-power"><b>${fmtPower(myPower)}</b><span>战力</span></div>
  </div>
  <div class="rank-gap">${above ? `距离上一名 <b>${esc(above.name)}</b> 还差 <b>${fmtPower(gap)}</b> 战力` : '已登顶榜首'}</div>`;

  const list = rows.slice(0, 50).map((r, i) => {
    const rank = i + 1;
    const medal = rank === 1 ? 'gold' : rank === 2 ? 'silver' : rank === 3 ? 'bronze' : '';
    return `<div class="rank-row ${r.me?'me':''} ${medal}">
      <span class="rk-no">${rank}</span>
      <span class="rk-name">${esc(r.name)}<small>Lv.${r.lv}</small>${r.me?'<em>我</em>':''}</span>
      <span class="rk-power">${fmtPower(r.power)}</span>
    </div>`;
  }).join('');

  return `<div class="page-top"><div><h2>战力排行榜</h2><div class="sub">个人战力 = 队伍中最高战力球员 · 团队战力 = 全队球员战力总和</div></div><div class="tag gold">全服 ${(window.FGRADE_RANK && window.FGRADE_RANK.total) ? window.FGRADE_RANK.total : rows.length} 队</div></div>
  ${tabs}
  ${mineCard}
  <div class="rank-list">${list}</div>`;
}

/* ---------- gong ---------- */
/* ---------- 招募锣：掉落算法 ---------- */
/* 下一次掉落需要敲几下：分档随机，带长尾 */
function gongRollGap(){
  const r = Math.random() * 100;
  if (r < 8)  return 3 + R(2);        // 3-4   欧气
  if (r < 55) return 5 + R(5);        // 5-9
  if (r < 90) return 10 + R(4);       // 10-13
  return 14 + R(4);                   // 14-17 长尾
}
/* 掉什么：货币包为主，极小概率荣耀券 / 荣耀水晶 */
function gongRollDrop(){
  const r = Math.random() * 100;
  if (r < 0.5)  return {kind:'crystal', amount:1};                                    // 0.5%  水晶
  if (r < 2.0)  return {kind:'honor', amount: pickWeighted([[10,86],[20,14]])};        // 1.5%  券（10 张一档）
  if (r < 42.0) return {kind:'fund',  nominal: pickWeighted([[5,26],[10,30],[20,22],[50,12],[88,7],[100,2.5],[200,0.5]])};
  return {kind:'check', nominal: pickWeighted([[1,34],[3,28],[5,20],[8,11],[10,5],[20,1.6],[50,0.4]])};
}
function gongKey(x){ return x.kind + ':' + (x.nominal != null ? x.nominal : (x.amount != null ? x.amount : 0)); }
function gongItemName(x){
  if (x.kind==='check')   return x.nominal + ' 万支票包';
  if (x.kind==='fund')    return x.nominal + ' 万资金包';
  if (x.kind==='honor')   return x.amount + ' 张荣耀券';
  if (x.kind==='crystal') return x.amount + ' 个荣耀水晶';
  return '奖励';
}
function gongItemIco(x){
  return x.kind==='check' ? '支' : x.kind==='fund' ? '资' : x.kind==='honor' ? '券' : '晶';
}
function gongIsRare(x){ return x.kind==='honor' || x.kind==='crystal'; }

function gongPushDrop(d){
  const k = gongKey(d);
  const found = (state.gongInbox||[]).find(x=>gongKey(x)===k);
  if (found) found.n++; else state.gongInbox.push(Object.assign({}, d, {n:1}));
  state.gongLog = [{...d, ts:Date.now()}].concat(state.gongLog||[]).slice(0,12);
}

/* 敲锣：单点 / 连敲 走同一套累计逻辑 */
function gong(n){
  n = Math.max(1, Number(n) || 1);
  if (!Number.isFinite(state.gongSince)) state.gongSince = 0;
  if (!Number.isFinite(state.gongNext) || state.gongNext <= 0) state.gongNext = gongRollGap();

  const drops = [];
  for (let i = 0; i < n; i++){
    state.gongClicks++;
    state.daily = state.daily || {draw:0,gong:0,buy:0,bt:0,pack:0};
    state.daily.gong = (state.daily.gong||0) + 1;
    state.gongSince++;
    if (state.gongSince >= state.gongNext){
      const d = gongRollDrop();
      gongPushDrop(d);
      drops.push(d);
      state.gongSince = 0;
      state.gongNext = gongRollGap();
    }
  }
  saveState();

  if (n <= 1 && !drops.length){
    gongHitFx();
    gongSyncPanel();
    return;
  }
  if (n <= 1 && drops.length === 1){
    gongHitFx();
    gongDropFx(drops[0]);
    gongSyncPanel();
    return;
  }
  gongDropFx(drops[drops.length-1], drops.length > 1 ? drops.length : 0);
  if (drops.length){
    addExp(drops.length * 3);
    state.activityPoint = (state.activityPoint||0) + drops.length * 2;
  }
  toast('敲锣 ' + n + ' 下 · 掉落 ' + drops.length + ' 个奖励');
  render();
}

/* 锣体反馈 */
function gongHitFx(){
  const g = document.querySelector('.gong-huge');
  if (g){ g.classList.remove('hit'); void g.offsetWidth; g.classList.add('hit'); }
  const lbl = document.querySelector('.gong-label');
  if (lbl){ lbl.classList.remove('pop'); void lbl.offsetWidth; lbl.classList.add('pop'); }
  document.querySelectorAll('.gong-ring').forEach(r=>{
    r.classList.remove('pulse'); void r.offsetWidth; r.classList.add('pulse');
  });
}

/* 局部刷新统计与进度，不整页重绘（保证连点顺滑） */
function gongSyncPanel(){
  const inbox = (state.gongInbox||[]).reduce((a,x)=>a+x.n,0);
  const st = document.querySelector('.gong-stats');
  if (st){
    st.innerHTML =
      '<div><b>' + state.gongClicks + '</b><span>本轮已敲</span></div>' +
      '<div class="' + (inbox ? 'has' : '') + '"><b>' + inbox + '</b><span>收件箱</span></div>' +
      '<div><b>' + (state.gongLog||[]).length + '</b><span>掉落次数</span></div>';
  }
  const bar = document.querySelector('.gong-progress i');
  if (bar){
    const pct = Math.max(0, Math.min(100, Math.round(state.gongSince / Math.max(1,state.gongNext) * 100)));
    bar.style.width = pct + '%';
    if (bar.parentElement) bar.parentElement.classList.toggle('near', pct > 66);
  }
  const btn = document.querySelector('[data-action="gong-claim"]');
  if (btn){ btn.disabled = !inbox; btn.textContent = '查看收件箱' + (inbox ? ' · ' + inbox : ''); }
  renderTop();
}

/* 掉落演出 */
function gongDropFx(drop, extraCount){
  const layer = document.querySelector('.gong-fx');
  if (!layer || !drop) return;
  const rare = gongIsRare(drop);
  const el = document.createElement('div');
  el.className = 'gdrop gdrop-' + drop.kind + (rare ? ' rare' : '');
  const amount = (drop.kind==='check' || drop.kind==='fund')
    ? drop.nominal + '<small>万</small>'
    : (drop.kind==='honor' ? drop.amount + '<small>张</small>' : drop.amount + '<small>个</small>');
  el.innerHTML =
    '<span class="gdrop-ring"></span>' +
    '<span class="gdrop-ico">' + gongItemIco(drop) + '</span>' +
    '<b class="gdrop-amt">' + amount + '</b>' +
    '<span class="gdrop-name">' + gongItemName(drop) + '</span>' +
    (extraCount ? '<span class="gdrop-extra">另有 ' + (extraCount-1) + ' 个</span>' : '');
  layer.appendChild(el);
  FX.later(()=>el.remove(), rare ? 1900 : 1400);

  if (rare){
    const stage = document.querySelector('.gong-stage');
    if (stage){ stage.classList.remove('rare-flash'); void stage.offsetWidth; stage.classList.add('rare-flash'); }
    FX.flash();
    toast(drop.kind==='honor' ? '稀出！荣耀券 ×' + drop.amount + ' 张' : '稀出！荣耀水晶 ×' + drop.amount + ' 个');
  }
}

/* 调试钩子（只读，便于统计概率）· 仅 ?debug=1 */
/* 非调试：把 HTML 里带 debug-only 的入口整体移除 */
if (!DEBUG){
  document.querySelectorAll('.debug-only').forEach(el => el.remove());
  document.documentElement.classList.remove('debug');
} else {
  document.documentElement.classList.add('debug');
}

if (DEBUG) try { window.__GONG = {
  rollGap: gongRollGap,
  rollDrop: gongRollDrop,
  snap: () => ({ clicks: state.gongClicks, since: state.gongSince, next: state.gongNext,
                 inbox: (state.gongInbox||[]).reduce((a,x)=>a+x.n,0),
                 log: (state.gongLog||[]).length })
}; } catch(e){}

/* 收件箱：先看再领 */
function gongClaim(){
  if (!(state.gongInbox||[]).length){ toast('收件箱是空的，先去敲锣'); return; }
  const rows = state.gongInbox.map(x=>{
    const rare = gongIsRare(x);
    return '<div class="gi-row ' + (rare?'rare':'') + '">' +
      '<span class="gi-ico">' + gongItemIco(x) + '</span>' +
      '<div class="gi-main"><b>' + gongItemName(x) + '</b><span>数量 ×' + x.n + (rare?' · 稀有':'') + '</span></div>' +
      '<span class="gi-count">×' + x.n + '</span>' +
    '</div>';
  }).join('');
  const total = state.gongInbox.reduce((a,x)=>a+x.n,0);
  const rareN = state.gongInbox.filter(gongIsRare).reduce((a,x)=>a+x.n,0);
  openModal('<div class="modal">' +
    '<div class="modal-head"><div><h3>招募锣 · 收件箱</h3>' +
      '<div class="mh-sub">共 ' + total + ' 个奖励' + (rareN ? ' · 含 ' + rareN + ' 个稀有' : '') + ' · 领取后进入背包</div></div>' +
      '<button class="modal-close" data-action="modal-close">×</button></div>' +
    '<div class="modal-body">' +
      '<div class="gi-grid">' + rows + '</div>' +
      '<div class="gi-note">支票包 / 资金包 领取后进入背包；荣耀券与荣耀水晶直接计入余额。</div>' +
    '</div>' +
    '<div class="modal-actions">' +
      '<button class="btn ghost" data-action="modal-close">再敲几下</button>' +
      '<button class="btn gold" data-action="gong-claim-do">全部领取到背包（' + total + '）</button>' +
    '</div></div>');
}
function gongClaimDo(){
  if (!(state.gongInbox||[]).length){ toast('收件箱是空的'); return; }
  let total = 0, honor = 0, crystal = 0;
  state.gongInbox.forEach(x=>{
    total += x.n;
    if (x.kind==='honor')        honor   += x.amount * x.n;
    else if (x.kind==='crystal') crystal += x.amount * x.n;
    else addPack(x.kind, x.nominal, x.n);
  });
  if (honor)   addCur('honor', honor);
  if (crystal) addCur('crystal', crystal);
  state.gongInbox = [];
  saveState();
  closeModal();
  const bits = [];
  if (honor)   bits.push('荣耀券 +' + honor);
  if (crystal) bits.push('荣耀水晶 +' + crystal);
  toast('已领取 ' + total + ' 个奖励到背包' + (bits.length ? ' · ' + bits.join(' · ') : ''));
  render();
}

/* ---------- gong ---------- */
function renderGong(){
  const inbox = (state.gongInbox||[]).reduce((a,x)=>a+x.n,0);
  const since = Number.isFinite(state.gongSince) ? state.gongSince : 0;
  const next  = Number.isFinite(state.gongNext) && state.gongNext > 0 ? state.gongNext : 6;
  const pct   = Math.max(0, Math.min(100, Math.round(since / Math.max(1,next) * 100)));
  const drops = state.gongLog || [];
  const logRows = drops.slice(0,8).map(x=>{
    const rare = gongIsRare(x);
    return `<div class="gl-row ${rare?'rare':''}">
      <span class="gl-ico">${gongItemIco(x)}</span>
      <b>${gongItemName(x)}</b>
      ${rare?'<em>稀有</em>':''}
    </div>`;
  }).join('');

  return `<div class="gong-page">
    <div class="gong-head">
      <div><h2>招募锣</h2><div class="sub">点一下算敲一下 · 每一下都在累积，随机 3-17 下必掉一个</div></div>
      <div class="gong-stats">
        <div><b>${state.gongClicks}</b><span>本轮已敲</span></div>
        <div class="${inbox?'has':''}"><b>${inbox}</b><span>收件箱</span></div>
        <div><b>${drops.length}</b><span>掉落次数</span></div>
      </div>
    </div>

    <div class="gong-stage">
      <div class="gong-halo"></div>
      <button class="gong-huge" data-action="gong" data-n="1" aria-label="敲锣">
        <span class="gong-face"><b class="gong-label">锣</b></span>
        <span class="gong-ring"></span>
        <span class="gong-ring r2"></span>
        <span class="gong-hammer"></span>
      </button>
      <div class="gong-fx"></div>
      <div class="gong-progress ${pct>66?'near':''}"><i style="width:${pct}%"></i></div>
      <div class="gong-tip">点击铜锣 · 每下 +1 · 锣声越急，掉落越近</div>
      <div class="gong-foot"><span class="gong-nofast">只能一下一下敲 · 没有连敲</span></div>
    </div>

    <div class="gong-bottom">
      <div class="gong-logbox">
        <div class="gl-head"><b>最近掉落</b><span>${drops.length?drops.length+' 次':'还没掉过'}</span></div>
        <div class="gong-log">${logRows || '<div class="gl-empty">敲几下，看看能掉出什么</div>'}</div>
      </div>
      <div class="gong-rulebox">
        <div class="gl-head"><b>掉落概率</b><span>公示</span></div>
        <div class="gr-rows">
          <div><span>支票包</span><b>58%</b></div>
          <div><span>资金包</span><b>40%</b></div>
          <div class="rare"><span>荣耀券</span><b>1.5%<small>10 张一档</small></b></div>
          <div class="rare"><span>荣耀水晶</span><b>0.5%</b></div>
        </div>
        <div class="gr-note">间隔随机：3-4 下 8% · 5-9 下 47% · 10-13 下 35% · 14-17 下 10%</div>
        <button class="btn gold block" data-action="gong-claim" ${inbox?'':'disabled'}>查看收件箱${inbox?' · '+inbox:''}</button>
      </div>
    </div>
  </div>`;
}
/* ---------- backpack ---------- */
function renderBackpack(){
  const check = Object.entries(state.packs.check||{}).filter(([,n])=>n>0).map(([n,c])=>`<div class="inv-pack"><div class="ip-ico">支</div><b>${n}万支票包</b><span>实际额度开包决定</span><span class="ip-count">×${c}</span><div class="ip-ops"><button class="btn sm gold" data-action="open-pack" data-kind="check" data-n="${n}">开启 1 个</button><button class="btn sm" data-action="open-pack-all" data-kind="check" data-n="${n}">全开 ×${c}</button></div></div>`).join('');
  const fund = Object.entries(state.packs.fund||{}).filter(([,n])=>n>0).map(([n,c])=>`<div class="inv-pack"><div class="ip-ico">资</div><b>${n}万资金包</b><span>实际额度开包决定</span><span class="ip-count">×${c}</span><div class="ip-ops"><button class="btn sm gold" data-action="open-pack" data-kind="fund" data-n="${n}">开启 1 个</button><button class="btn sm" data-action="open-pack-all" data-kind="fund" data-n="${n}">全开 ×${c}</button></div></div>`).join('');
  const inbox = (state.gongInbox||[]).map(x=>`${gongItemName(x)}×${x.n}`).join(' · ');
  const premium = `<div class="section"><div class="section-head"><h3>稀有货币</h3><span class="more">时刻招募 / 活动产出</span></div>
    <div class="bp-premium">
      <div class="bp-prem"><span class="bp-prem-ico honor">券</span><div><small>荣耀券</small><b>${fmt(state.currencies.honor)}</b></div></div>
      <div class="bp-prem"><span class="bp-prem-ico crystal">晶</span><div><small>荣耀水晶</small><b>${fmt(state.currencies.crystal)}</b></div></div>
      <div class="bp-prem"><span class="bp-prem-ico check">支</span><div><small>转会支票</small><b>${fmt(state.currencies.check)}</b></div></div>
      <div class="bp-prem"><span class="bp-prem-ico fund">资</span><div><small>球队资金</small><b>${fmt(state.currencies.fund)}</b></div></div>
    </div></div>`;
  return `<div class="page-top"><div><h2>背包</h2><div class="sub">所有包先进入背包，开包后才变成实际货币</div></div><div class="tag green">${Object.values(state.packs.check||{}).reduce((s,n)=>s+n,0)+Object.values(state.packs.fund||{}).reduce((s,n)=>s+n,0)} 个资源包</div></div>
  ${premium}
  <div class="section"><div class="section-head"><h3>招募卡包</h3><span class="more">${fmt(state.packs.recruit)} 张</span></div><div class="panel"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b class="bp-amount">${fmt(state.packs.recruit)} 张招募卡包</b><div class="small muted" style="margin-top:5px">可直接去招募中心单抽或十连</div></div><button class="btn gold" data-view="gacha">去招募</button></div></div></div>
  <div class="section"><div class="section-head"><h3>支票包</h3><span class="more">${Object.values(state.packs.check||{}).reduce((s,n)=>s+n,0)} 个</span></div><div class="pack-inv">${check||'<div class="empty"><b>暂无支票包</b>可从招募、敲锣、活动获得</div>'}</div></div>
  <div class="section"><div class="section-head"><h3>资金包</h3><span class="more">${Object.values(state.packs.fund||{}).reduce((s,n)=>s+n,0)} 个</span></div><div class="pack-inv">${fund||'<div class="empty"><b>暂无资金包</b>可从招募、敲锣、活动获得</div>'}</div></div>
  <div class="section"><div class="section-head"><h3>招募锣奖励</h3><span class="more">${inbox||'空'}</span></div><div class="panel"><div class="small muted">${inbox||'收件箱为空，去敲锣'}</div><button class="btn gold" style="margin-top:8px" data-action="gong-claim" ${(state.gongInbox||[]).length?'':'disabled'}>查看收件箱并领取</button></div></div>
  <div class="section"><div class="section-head"><h3>开包概率说明</h3></div><div class="formula">3万支票包：1万 85% / 2万 14% / 3万 1%；其他包按档位逐级降低最高额度概率。名义面值不等于实际获得，正常以保底为主。</div></div>`;
}
function openPackAll(kind,n){
  const key=String(n); const c=state.packs[kind][key]||0; if(c<=0){toast('没有这个包');return;}
  let total=0; for(let i=0;i<c;i++) total += openValue(kind,n);
  state.packs[kind][key]=0; addCur(kind==='check'?'check':'fund',total); saveState();
  showRewards('开启 '+c+' 个 '+n+'万'+(kind==='check'?'支票包':'资金包'),{[kind]:total},'共开出 '+wan(total)+'（名义面值 '+(n*c)+'万）'); render();
}
function firePlayer(id){
  const p=byId[id]; if(!p) return; const c=cardOf(p);
  if(c.copies<=0){toast('没有可解雇的卡');return;}
  c.copies-=1; saveState(); toast('已解雇 '+p.name+' ×1'); render();
}
function toggleWatch(id){
  const i=state.watch.indexOf(id);
  if(i>=0){ state.watch.splice(i,1); toast('已取消关注'); }
  else { state.watch.push(id); toast('已加入关注'); }
  saveState(); render();
}
function openPack(kind,n){
  const key=String(n); const c=state.packs[kind][key]||0; if(c<=0){toast('没有这个包');return;}
  state.packs[kind][key]=c-1; const val=openValue(kind,n); addCur(kind==='check'?'check':'fund',val); saveState();
  showRewards('开启 '+n+'万'+(kind==='check'?'支票包':'资金包'),{[kind]:val},'实际开出 '+wan(val)+'（名义面值 '+n+'万）'); render();
}

/* ---------- test tools ---------- */
function openTestTools(){
  if (!DEBUG){ toast('该功能未开放'); return; }
  openModal(`<div class="modal wide"><div class="modal-head"><div><h3>测试工具</h3><div class="mh-sub">离线测试 · 所有货币/次数∞ · 卡面自制</div></div><button class="modal-close" data-action="modal-close">×</button></div><div class="modal-body">
    <div class="kv-grid"><div class="kv">累计抽卡<b>${state.drawCount}</b></div><div class="kv">累计资金消耗<b>${wan(state.spendFunds)}</b></div><div class="kv">累计支票消耗<b>${wan(state.spendChecks)}</b></div><div class="kv">持有球员<b>${players.length}</b></div></div>
    <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px"><button class="btn gold" data-action="sim-normal" data-n="1000">模拟普通抽卡 1000</button><button class="btn" data-action="sim-normal" data-n="10000">模拟 10000</button><button class="btn blue" data-action="sim-moment" data-n="1000">模拟时刻 1000</button><button class="btn" data-action="sim-pack" data-kind="check" data-n="1000">模拟开 3 万支票包 1000</button></div>
    <div class="divider"></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn" data-action="fill-cards">补满所有球员 62 张</button><button class="btn" data-action="max-all">全部一键满突满级</button><button class="btn danger" data-action="reset-save">重置存档</button></div>
    <div class="divider"></div>
    <div class="save-io">
      <div class="save-io-copy"><b>存档管理</b><span>换设备 / 清缓存前，先导出一份备份（包含进度与图鉴收藏）</span></div>
      <div class="save-io-btns">
        <button class="btn blue" data-action="export-save">导出存档</button>
        <label class="btn">导入存档<input type="file" accept="application/json,.json" id="importSaveInput" hidden></label>
      </div>
    </div>
    <div id="simOut" style="margin-top:12px"></div>
  </div><div class="modal-actions"><button class="btn ghost" data-action="modal-close">关闭</button></div></div>`);
}
function simNormal(n){
  const counts={check:0,fund:0,player:0,honor:0}; const q={silver:0,gold:0,purple:0,memory:0};
  for(let i=0;i<n;i++){const r=rollNormal(5); if(r.type==='checkPack')counts.check++;else if(r.type==='fundPack')counts.fund++;else if(r.type==='player'){counts.player++;q[r.quality]++;}else counts.honor++;}
  const out=`<div class="formula"><b style="color:var(--gold2)">普通抽卡 ${n} 次</b><br>支票包 ${(counts.check/n*100).toFixed(2)}% · 资金包 ${(counts.fund/n*100).toFixed(2)}% · 球员 ${(counts.player/n*100).toFixed(2)}% · 荣耀券 ${(counts.honor/n*100).toFixed(2)}%<br>球员品质：银 ${q.silver} / 金 ${q.gold} / 紫 ${q.purple} / 回忆 ${q.memory}</div>`;
  $('#simOut').innerHTML=out;
}
function simMoment(n){
  let tickets=0,crystals=0;
  for(let i=0;i<n;i++){ if(rnd()<.75)tickets++; else crystals++; }
  $('#simOut').innerHTML=`<div class="formula"><b style="color:var(--gold2)">时刻招募 ${n} 次</b><br>荣耀券结果 ${(tickets/n*100).toFixed(2)}% · 水晶结果 ${(crystals/n*100).toFixed(2)}%</div>`;
}
function simPack(kind,n){
  const counts={};
  for(let i=0;i<n;i++){const v=openValue(kind,3); counts[v]=(counts[v]||0)+1;}
  $('#simOut').innerHTML=`<div class="formula"><b style="color:var(--gold2)">3万${kind==='check'?'支票包':'资金包'} ×${n}</b><br>${Object.entries(counts).map(([v,c])=>v+'万：'+(c/n*100).toFixed(2)+'%').join(' · ')}</div>`;
}

/* ---------- probability modal ---------- */
function openProb(){
  openModal(`<div class="modal"><div class="modal-head"><div><h3>概率公示</h3><div class="mh-sub">离线测试版 · 与设计文档一致</div></div><button class="modal-close" data-action="modal-close">×</button></div><div class="modal-body">
    <div class="section-head"><h3>普通招募（单抽）</h3></div><table class="prob-table"><tbody>
    <tr><td>支票包</td><td>94.5% × 55%</td></tr><tr><td>资金包</td><td>94.5% × 39.5%</td></tr><tr><td>球员</td><td>5%</td></tr><tr><td>荣耀券</td><td>0.5%</td></tr>
    <tr><td>银卡</td><td>2.5%</td></tr><tr><td>金卡</td><td>1.5%</td></tr><tr><td>紫卡</td><td>0.75%</td></tr><tr><td>回忆球员</td><td>0.25%</td></tr>
    </tbody></table>
    <div class="section-head" style="margin-top:14px"><h3>十连</h3></div><div class="formula">每抽球员概率 5.5%，资源 94%，荣耀券 0.5%；不设额外保底。</div>
    <div class="section-head" style="margin-top:14px"><h3>支票包实际开包</h3></div><div class="formula">3万：1万 85% / 2万 14% / 3万 1%；5万、8万、10万等按档位表，最高档仅 5%。</div>
    <div class="section-head" style="margin-top:14px"><h3>时刻招募</h3></div><div class="formula">荣耀券 75%（50/88/188：60/30/10）；水晶 25%（1/3/5/8：55/25/15/5）。</div>
  </div><div class="modal-actions"><button class="btn gold" data-action="modal-close">知道了</button></div></div>`);
}

/* ---------- test actions ---------- */
function fillCards(){ players.forEach(p=>{const c=cardOf(p);c.copies=Math.max(c.copies,62);}); saveState(); toast('所有球员补到至少 62 张'); }
function maxAll(){ players.forEach(p=>{const c=cardOf(p); if(c.copies<62)c.copies=62; while(c.bt<9){const b=BREAK[c.bt]; if(c.copies<b.cost)c.copies+=b.cost; c.copies-=b.cost;c.bt++;c.free+=b.pts;} }); saveState(); toast('全部球员已满突'); }
/* ---------- 存档导出 / 导入 ---------- */
function exportSave(){
  try{
    const payload = {
      app:'FGradeOffline',
      version: 2,
      exportedAt: new Date().toISOString(),
      state: state,
      favorites: (function(){ try{ return JSON.parse(localStorage.getItem('f_grade_album_fav_v1')||'[]'); }catch(e){ return []; } })()
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type:'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'fgrade-save-' + dayKey() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href), 3000);
    toast('存档已导出：' + a.download);
  }catch(e){ toast('导出失败：' + e.message); }
}
function importSaveFile(file){
  if (!file) return;
  const fr = new FileReader();
  fr.onload = function(){
    try{
      const d = JSON.parse(fr.result);
      const st = d && d.state ? d.state : d;
      if (!st || typeof st !== 'object' || !st.currencies || !st.cards) throw new Error('不是有效的存档文件');
      if (!confirm('导入会覆盖当前进度，确定继续？')) return;
      localStorage.setItem(SAVE_KEY, JSON.stringify(st));
      if (Array.isArray(d && d.favorites)) localStorage.setItem('f_grade_album_fav_v1', JSON.stringify(d.favorites));
      toast('导入成功，正在重新载入…');
      setTimeout(()=>location.reload(), 600);
    }catch(e){ toast('导入失败：' + e.message); }
  };
  fr.readAsText(file);
}
function resetSave(){ if(!confirm('确定重置所有离线存档？'))return; localStorage.removeItem(SAVE_KEY); state=freshState(); saveState(); closeModal(); view='home'; render(); toast('已重置'); }

/* ---------- global render ---------- */
function render(){
  renderNav(); renderTop();
  const v=$('#view');
  if(view==='home')v.innerHTML=renderHome();
  else if(view==='gacha')v.innerHTML=renderGacha();
  else if(view==='shop')v.innerHTML=renderShop();
  else if(view==='transfer')v.innerHTML=renderTransfer();
  else if(view==='players')v.innerHTML=renderPlayers();
  else if(view==='album')v.innerHTML=renderAlbum();
  else if(view==='activities')v.innerHTML=renderActivities();
  else if(view==='backpack')v.innerHTML=renderBackpack();
  else if(view==='gong')v.innerHTML=renderGong();
  else if(view==='rank')v.innerHTML=renderRank();

  else v.innerHTML=renderHome();

  /* 养成变化后同步战力到云端（真实排行榜用） */
  reportCloudPower();


  /* 画面变化后的入场动效 */
  if (pendingFx.view){
    const dir = fxNavDir;
    FX.play(v, dir === 'back' ? 'fx-anim-page-back' : 'fx-anim-page-fwd', 460);
    pendingFx.view = false;
  }
  if (pendingFx.tab){
    const body = v.querySelector('.shop-body, .product-grid, .moment-shop, .evx-panel-in, .gong-stage, .roster-filters, .album-grid2, .tr-center, .draw-options, .gacha-layout');
    if (body){ FX.play(body, 'fx-anim-tab', 460); }
    v.querySelectorAll('.shop-tab.on, .tab.on').forEach(t=>FX.play(t, 'fx-anim-tab-on', 380));
    pendingFx.tab = false;
  }
  if (v.querySelector('.evx[data-fx]')){
    FX.later(()=>{ v.querySelectorAll('.evx[data-fx]').forEach(el=>el.removeAttribute('data-fx')); }, 1400);
  }
  fxStagger(v);
  fxCurrencies();
  saveState();
}
function navigate(v){
  const from = NAV.findIndex(x=>x.id===view);
  const to   = NAV.findIndex(x=>x.id===v);
  fxNavDir = (from >= 0 && to >= 0 && to < from) ? 'back' : 'fwd';
  pendingFx.view = true;
  view=v;
  const n=NAV.find(x=>x.id===v);
  if(n){
    const t = $('#pageTitle');
    if (t.textContent !== n.label){
      FX.once(t, 'fx-txt-out', 170);
      FX.later(()=>{ t.textContent = n.label; FX.once(t, 'fx-txt-in', 360); }, 150);
    }
    $('#pageEyebrow').textContent=n.eyebrow;
  }
  $('#sidebar').classList.remove('open');
  FX.veil();
  render();
  window.scrollTo({top:0,behavior:'smooth'});
}

/* ---------- event delegation ---------- */
/* 按下反馈 */
const PRESSABLE = 'button, .nav-item, .shortcut, .event-card, .player-wrap, .tr-card, .shop-card, .product-card, .ms-card, .evx-major, .evx-subitem, .evx-sidebtn, .evx-tile, .evx-node, .shop-tab, .tab, .gong-huge, .open-pack, .cur, .badge, .choice-card, .evx-pickcard';
document.addEventListener('pointerdown', e=>{
  const el = e.target.closest(PRESSABLE);
  if (!el || el.disabled) return;
  el.classList.add('fx-down');
  FX.later(()=>el.classList.remove('fx-down'), 150);
  const gold = el.classList.contains('gold') || el.classList.contains('evx-claim') || el.closest('.evx-cta');
  FX.ripple(e.clientX, e.clientY, !!gold);
}, true);
document.addEventListener('pointerup', e=>{
  const el = e.target.closest(PRESSABLE);
  if (el) FX.once(el, 'fx-up', 300);
}, true);

document.addEventListener('click',e=>{
  const viewEl=e.target.closest('[data-view]');
  if(viewEl && !e.target.closest('[data-action]')){ navigate(viewEl.dataset.view); return; }
  const el=e.target.closest('[data-action]');
  if(!el)return;
  const a=el.dataset.action;
  if(a==='toggle-nav'){$('#sidebar').classList.toggle('open');return;}
  if(a==='test-tools'){openTestTools();return;}
  if(a==='modal-close'||a==='modal-mask'){closeModal();return;}
  if(a==='reward-close'){const r=$('#rewardRoot');r.classList.add('fx-closing');FX.later(()=>{r.classList.remove('on','fx-closing');r.innerHTML='';document.body.style.overflow='';render();},240);return;}
  if(a==='ev-theme'){if(evThemeId===el.dataset.id)return;evThemeId=el.dataset.id;evSubId=null;pendingFx.theme=true;FX.veil();render();return;}
  if(a==='ev-sub'){const id=el.dataset.id;const th=evTheme();const same=(evSubId||th.subs[0].id)===id;evSubId=id;if(!same){pendingFx.sub=true;}render();return;}
  if(a==='ev-back'){navigate('home');return;}
  if(a==='ev-claim'){claimAct(el.dataset.id);return;}
  if(a==='ev-info'){evInfoModal();return;}
  if(a==='ev-record'){evRecordModal();return;}
  if(a==='ev-copy'){const t=el.dataset.text||'';try{navigator.clipboard.writeText(t);toast('邀请码已复制：'+t);}catch(e){toast(t);}return;}
  if(a==='ev-buy'){buyActivityItem(el.dataset.kind, el.dataset.idx);return;}
  if(a==='gacha-reveal'){
    if (el.dataset.busy === '1') return;
    el.dataset.busy = '1';
    const pack = document.querySelector('.open-pack');
    const stage = document.querySelector('.gacha-stage');
    // 1) 蓄力 0.62s
    if (pack) pack.classList.add('op-charge');
    // 2) 白闪
    FX.later(()=>{ FX.flash(); if (pack) pack.classList.add('burst'); }, 300);
    // 3) 整场溶解
    FX.later(()=>{ if (stage) stage.classList.add('opening'); }, 520);
    // 4) 结果登场
    FX.later(()=>showGachaResults(), 800);
    return;
  }
  if(a==='gacha-claim'){claimGacha();return;}
  if(a==='gacha-close'){closeGacha();return;}
  if(a==='gacha-skip'){const st=document.querySelector('.rv-stage');if(st)st.classList.add('done');document.querySelectorAll('.rv-slot').forEach(s2=>{s2.classList.add('flipped','no-anim');});return;}
  if(a==='gacha-again'){const mode=lastGacha?.mode,count=lastGacha?.count||10; closeGacha(); if(mode==='moment')drawMoment(); else drawNormal(count); return;}
  if(a==='gacha-tab'){if(gachaTab===el.dataset.tab)return;gachaTab=el.dataset.tab;pendingFx.tab=true;render();return;}
  if(a==='shop-tab'){if(shopTab===el.dataset.tab)return;shopTab=el.dataset.tab;pendingFx.tab=true;render();return;}
  if(a==='transfer-tab'){if(transferTab===el.dataset.tab)return;transferTab=el.dataset.tab; transferSel=null; pendingFx.tab=true; render();return;}
  if(a==='tr-select'){transferSel=el.dataset.id; render();return;}
  if(a==='roster-filter'){if(rosterFilter===el.dataset.filter)return;rosterFilter=el.dataset.filter; pendingFx.tab=true; render();return;}
  if(a==='album-filter'){if(albumFilter===el.dataset.filter)return;albumFilter=el.dataset.filter; pendingFx.tab=true; render();return;}
  if(a==='draw-normal'){drawNormal(Number(el.dataset.count)||1);return;}
  if(a==='draw-moment'){drawMoment();return;}
  if(a==='prob'){openProb();return;}
  if(a==='buy-recruit'){buyRecruit(Number(el.dataset.count)||10, Number(el.dataset.cost)||0);return;}
  if(a==='buy-check'){buyCheck(Number(el.dataset.amount)||10, Number(el.dataset.cost)||0);return;}
  if(a==='crystal-buy'){crystalBuy(el.dataset.item||'check10');return;}
  if(a==='exchange-moment'){exchangeMoment(el.dataset.id);return;}
  if(a==='buy-player'){buyPlayer(el.dataset.id);return;}
  if(a==='sell-player'){sellPlayer(el.dataset.id);return;}
  if(a==='open-player'){openPlayer(el.dataset.id,{max: el.dataset.max==='1'});return;}
  if(a==='bt'){breakPlayer(el.dataset.id);return;}
  if(a==='max-bt'){maxBt(el.dataset.id);return;}
  if(a==='reset-player'){resetPlayer(el.dataset.id);return;}
  if(a==='points'){openPoints(el.dataset.id);return;}
  if(a==='ug-close'){closeUpgrade(el.dataset.id);return;}
  if(a==='ug-points'){const id=el.dataset.id; closeUpgrade(null); openPlayer(id); setTimeout(()=>openPoints(id),60); return;}
  if(a==='alloc-minus'){const p=byId[el.dataset.id],c=cardOf(p),attr=el.dataset.attr; if((c.alloc[attr]||0)>0){c.alloc[attr]--;c.free++;saveState();openPoints(p.id);} return;}
  if(a==='alloc-reset'){const p=byId[el.dataset.id],c=cardOf(p); const total=Object.values(c.alloc).reduce((s,n)=>s+n,0); c.alloc={}; c.free+=total; saveState(); openPoints(p.id); return;}
  if(a==='alloc-auto'){const p=byId[el.dataset.id],c=cardOf(p); autoAllocate(p,c.free); c.free=0; saveState(); openPoints(p.id); return;}
  if(a==='alloc'){const p=byId[el.dataset.id],c=cardOf(p),attr=el.dataset.attr; const g=ATTR_GROUPS.find(g=>g.items.some(([k])=>k===attr)); if(c.free<=0||!g){toast('无法分配');return;} c.free--;c.alloc[attr]=(c.alloc[attr]||0)+1;saveState();openPoints(p.id);return;}
  if(a==='claim-act'){claimAct(el.dataset.id);return;}
  if(a==='claim-task'){claimTask(el.dataset.id);return;}
  if(a==='claim-week'){claimWeek(el.dataset.id);return;}
  if(a==='claim-sign'){claimSign();return;}
  if(a==='sign7'){sign7();return;}
  if(a==='pass-claim'){claimPass(Number(el.dataset.l));return;}
  if(a==='pass-up'){passUp();return;}
  if(a==='pass-claim-all'){passClaimAll();return;}
  if(a==='claim-mem-task'){claimMemoryTask(el.dataset.id);return;}
  if(a==='pass-max'){passMax();return;}
  if(a==='memory-choice'){memoryChoice(el.dataset.id);return;}
  if(a==='memory-redeem'){memoryRedeem();return;}
  if(a==='memory-task'){memoryTask();return;}
  if(a==='memory-max'){memoryMax();return;}
  if(a==='gong'){gong(Number(el.dataset.n)||10);return;}
  if(a==='gong-claim'){gongClaim();return;}
  if(a==='gong-claim-do'){gongClaimDo();return;}
  if(a==='open-growth'){openGrowth();return;}
  if(a==='claim-level'){claimLevelReward(Number(el.dataset.l));return;}
  if(a==='claim-ach'){claimAchievement(el.dataset.id);return;}
  if(a==='goto'){const v=el.dataset.view;if(v){pendingFx.view=true;navigate(v);}return;}
  if(a==='rank-tab'){if(rankTab===el.dataset.tab)return;rankTab=el.dataset.tab;pendingFx.tab=true;render();return;}
  if(a==='claim-sale'){claimSale(el.dataset.id);return;}
  if(a==='claim-all-sales'){claimAllSales();return;}
  if(a==='open-pack'){openPack(el.dataset.kind,Number(el.dataset.n));return;}
  if(a==='open-pack-all'){openPackAll(el.dataset.kind,Number(el.dataset.n));return;}
  if(a==='tr-sort'){const order=['ovr','price','name'];transferSort=order[(order.indexOf(transferSort)+1)%order.length];render();return;}
  if(a==='fire-player'){firePlayer(el.dataset.id);return;}
  if(a==='watch-player'){toggleWatch(el.dataset.id);return;}
  if(a==='go-moment'){navigate('gacha');gachaTab='moment';render();return;}
  if(a==='go-shop'){navigate('shop');return;}
  if(a==='open-memory'){evThemeId='rookie';evSubId='memory';navigate('activities');return;}
  if(a==='sim-normal'){simNormal(Number(el.dataset.n)||1000);return;}
  if(a==='sim-moment'){simMoment(Number(el.dataset.n)||1000);return;}
  if(a==='sim-pack'){simPack(el.dataset.kind||'check',Number(el.dataset.n)||1000);return;}
  if(a==='fill-cards'){fillCards();closeModal();render();return;}
  if(a==='max-all'){maxAll();closeModal();render();return;}
  if(a==='export-save'){exportSave();return;}
  if(a==='reset-save'){resetSave();return;}
});

document.addEventListener('input', e=>{
  if (e.target && e.target.id === 'trSearch'){
    const q = e.target.value.trim();
    document.querySelectorAll('#trGrid .tr-card').forEach(el=>{
      const p = byId[el.dataset.id];
      el.style.display = (!q || (p && p.name.includes(q))) ? '' : 'none';
    });
  }
});

/* 待收款倒计时（每秒只更新数字，不重绘页面） */
setInterval(()=>{
  const nodes = document.querySelectorAll('[data-sale-until]');
  if (!nodes.length) return;
  const now = Date.now();
  nodes.forEach(el=>{
    const left = Number(el.dataset.saleUntil) - now;
    el.textContent = fmtCountdown(left);
    const row = el.closest('.sale-row');
    if (!row) return;
    const ok = left <= 0;
    row.classList.toggle('ready', ok);
    const btn = row.querySelector('[data-action="claim-sale"]');
    if (btn){
      btn.disabled = !ok;
      btn.textContent = ok ? '领取' : '等待';
      btn.classList.toggle('gold', ok);
    }
  });
}, 1000);

document.addEventListener('change', (e)=>{
  if (e.target && e.target.id === 'importSaveInput') importSaveFile(e.target.files && e.target.files[0]);
});

/* 调试钩子：只在 ?debug=1 时暴露，便于自测 */
if (DEBUG){
  window.__DBG = {
    state: () => state,
    P: (id) => byId[id],
    power: (id) => playerPower(byId[id]),
    personal: personalPower,
    team: teamPower,
    owned: () => ownedPlayers().map(p => p.id),
    badges: (id) => currentBadges(byId[id]),
    attrs: (id) => currentAttrs(byId[id]),
    ovr: (id) => currentOvr(byId[id]),
    addCur, spendCur, grant, addExp, saveState, refreshDaily, dayKey,
    expNeed, levelReward, ACHIEVEMENTS,
    claimableAch: claimableAchCount, claimableLv: claimableLevelCount
  };
}

/* ---------- boot ---------- */
state=loadState();
refreshDaily();
const params=new URLSearchParams(location.search);
if(params.get('still')) document.body.classList.add('still');
if(params.get('view')) view=params.get('view');
if(params.get('ev')){ evThemeId=params.get('ev'); if(params.get('sub')) evSubId=params.get('sub'); }
if(params.get('tab')){
  const t = params.get('tab');
  if(view==='gacha') gachaTab = t;
  if(view==='shop' && ['recruit','check','crystal','moment'].includes(t)) shopTab = t;
  if(view==='transfer' && ['buy','sell','fire','watch'].includes(t)) transferTab = t;
  if(view==='players') rosterFilter = t;
  if(view==='album') albumFilter = t;
}
if(params.get('activity')){
  const aid = params.get('activity');
  const th = EV_THEMES.find(x=>x.subs.some(s=>s.id===aid));
  if(th){ evThemeId = th.id; evSubId = aid; }
  if(view!=='activities') view='activities';
}
render();
if(DEBUG){
  if(params.get('player')) setTimeout(()=>openPlayer(params.get('player')),250);
  if(params.get('demo')==='gacha') setTimeout(()=>{navigate('gacha');drawNormal(10);},250);
  if(params.get('demo')==='reward') setTimeout(()=>{showRewards('新手时刻礼',{honor:500,crystal:10},'新手福利 · 已发放');},500);
  if(params.get('demo')==='result') setTimeout(()=>{navigate('gacha');drawNormal(10);setTimeout(showGachaResults,500);},250);
}
/* 供云端桥接调用：榜单数据到达后重渲染 */
window.FGRADE_RENDER = render;
})();






