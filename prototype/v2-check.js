
(() => {
  'use strict';
  window.addEventListener('error', (e) => {
    const d = document.createElement('pre');
    d.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#3a0b0b;color:#ffd7d7;font:12px monospace;padding:10px;white-space:pre-wrap;max-height:45vh;overflow:auto;border:1px solid #ff5d5d';
    d.textContent = 'ERR: ' + e.message + '\n' + ((e.error && e.error.stack) || '');
    document.body.appendChild(d);
  });
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const pct = (v) => (v >= 0 ? '+' : '') + Math.round(v * 100) + '%';
  const rnd = (a, b) => a + Math.random() * (b - a);

  // ---------------- card data ----------------
  const CARDS = [
    { id:'lvh', name:'吕亦寒', pos:'PG / SG', h:170, img:'../卡牌/吕亦寒卡片详情.png', color:'#4d8dff',
      r:{inside:117,mid:109,three:113,handle:114,def:91,steal:74,block:69,strength:84,speed:113,ft:99,pass:104,rebound:99,height:170} },
    { id:'yzc', name:'杨宗澈', pos:'PG / SG', h:171, img:'../杨宗澈卡片详情.png', color:'#4d8dff',
      r:{inside:104,mid:125,three:104,handle:118,def:77,steal:93,block:65,strength:70,speed:116,ft:95,pass:105,rebound:83,height:171} },
    { id:'xqz', name:'许宇哲', pos:'C', h:182, img:'../卡牌/许宇哲卡片详情.png', color:'#ff8a3d',
      r:{inside:105,mid:104,three:89,handle:87,def:115,steal:84,block:115,strength:114,speed:72,ft:92,pass:98,rebound:118,height:182} },
    { id:'yzk', name:'杨喆凯', pos:'SF', h:162, img:'../卡牌/杨喆凯卡片详情.png', color:'#ff8a3d',
      r:{inside:106,mid:86,three:75,handle:102,def:80,steal:76,block:63,strength:103,speed:87,ft:80,pass:95,rebound:82,height:162} },
    { id:'yjl', name:'姚嘉霖', pos:'SG / SF', h:177, img:'../卡牌/姚嘉霖卡片详情.png', color:'#4d8dff',
      r:{inside:114,mid:108,three:103,handle:106,def:99,steal:97,block:80,strength:88,speed:117,ft:90,pass:98,rebound:103,height:177} },
    { id:'wzh', name:'王梓豪', pos:'SF / SG', h:173, img:'../卡牌/王梓豪卡片详情.png', color:'#ff8a3d',
      r:{inside:91,mid:110,three:96,handle:100,def:85,steal:83,block:70,strength:80,speed:93,ft:88,pass:92,rebound:95,height:173} },
      r:{inside:100,mid:100,three:100,handle:100,def:100,steal:100,block:100,strength:100,speed:100,ft:100,pass:100,rebound:100,height:175} },
  ];
  const overall = (c) => Math.round((c.r.inside + c.r.mid + c.r.three + c.r.handle + c.r.def + c.r.speed) / 6);

  // ---------------- mode config ----------------
  const MODES = {
    '1v1': { target:11, clock:20, label:'1V1 斗牛', pick:1 },
    '3v3': { target:15, clock:20, label:'3V3 半场', pick:3 },
  };

  // 1v1 三段
  const INIT_ACTIONS = {
    jab:      {name:'试探步', stat:'mid', desc:'试探防守重心'},
    crossover:{name:'变向', stat:'handle', desc:'晃开防守人'},
    hesi:     {name:'犹豫步', stat:'handle', desc:'骗防守起速'},
    between:  {name:'胯下运球', stat:'handle', desc:'护球找节奏'},
    backdown: {name:'背身靠打', stat:'strength', desc:'用身体吃位置'},
  };
  const INIT_DEFS = {
    press:{name:'贴身', desc:'贴住不给空间'},
    sag:{name:'放一步', desc:'防突破'},
    reach:{name:'伸手', desc:'赌抢断'},
    crowd:{name:'堵中路', desc:'逼你走底线'},
  };
  const INIT_EDGE = {
    jab:      {press:0.1, sag:0.9, reach:0.4, crowd:0.2},
    crossover:{press:1.1, sag:-0.4, reach:0.9, crowd:0.3},
    hesi:     {press:0.5, sag:0.5, reach:0.3, crowd:0.4},
    between:  {press:0.3, sag:-0.2, reach:0.9, crowd:0.2},
    backdown: {press:0.6, sag:0.3, reach:0.5, crowd:-0.5},
  };
  const ADV_ACTIONS = {
    drive:   {name:'加速突破', stat:'speed', type:'rim', base:0.55},
    pullup:  {name:'急停中投', stat:'mid', type:'mid', base:0.45},
    stepback:{name:'后撤三分', stat:'three', type:'three', base:0.36},
    post:    {name:'背身单打', stat:'strength', type:'post', base:0.50},
    reset:   {name:'拉回重置', stat:'handle', type:'reset', base:0},
  };
  const ADV_DEFS = {
    contest:{name:'扑上去干扰'},
    help:{name:'收缩护框'},
    steal:{name:'伸手掏球'},
    charge:{name:'造进攻犯规'},
  };
  const ADV_EDGE = {
    drive:   {contest:0.2, help:-0.7, steal:0.5, charge:-0.2},
    pullup:  {contest:-0.6, help:0.4, steal:0.4, charge:0.1},
    stepback:{contest:0.3, help:0.4, steal:0.3, charge:0.1},
    post:    {contest:0.1, help:-0.4, steal:0.3, charge:-0.1},
    reset:   {contest:0, help:0, steal:0, charge:0},
  };
  const FINISH_ACTIONS = {
    layup:   {name:'上篮', type:2, base:0.56, stat:'inside'},
    dunk:    {name:'扣篮', type:2, base:0.62, stat:'inside'},
    eurostep:{name:'欧洲步', type:2, base:0.52, stat:'inside'},
    floater: {name:'抛投', type:2, base:0.44, stat:'mid'},
    pullup2: {name:'急停跳投', type:2, base:0.45, stat:'mid'},
    fadeaway:{name:'后仰跳投', type:2, base:0.40, stat:'mid'},
    three:   {name:'三分出手', type:3, base:0.36, stat:'three'},
    hook:    {name:'勾手', type:2, base:0.48, stat:'inside'},
    dropstep:{name:'背身转身', type:2, base:0.52, stat:'strength'},
  };
  const FINISH_DEFS = {
    contest:{name:'起跳干扰'},
    block:{name:'扑上去封盖'},
    charge:{name:'站稳造犯规'},
  };
  const FINISH_BY_TYPE = {
    rim:['layup','dunk','eurostep','floater'],
    mid:['pullup2','fadeaway'],
    three:['three'],
    post:['hook','fadeaway','dropstep'],
  };

  // 3v3
  const PLAY_ACTIONS = {
    pnr:{name:'挡拆', desc:'大个上来掩护'},
    offscreen:{name:'无球掩护', desc:'射手绕掩护'},
    iso:{name:'单打', desc:'清空一侧'},
    post:{name:'低位背身', desc:'喂内线'},
    dho:{name:'手递手', desc:'外线交接'},
  };
  const PLAY_DEFS = {
    switch:{name:'换防'},
    drop:{name:'收缩 drop'},
    hedge:{name:'上提夹击'},
    zone:{name:'联防'},
    trap:{name:'夹击'},
  };
  const PLAY_TABLE = {
    pnr: {
      switch:{role:'big', type:'post', open:1.4, text:'换防形成大打小，内线要位'},
      drop:{role:'big', type:'rim', open:1.2, text:'大个顺下，防守收缩'},
      hedge:{role:'guard', type:'mid', open:0.9, text:'防守上提，持球人中距离'},
      zone:{role:'guard', type:'mid', open:0.8, text:'联防收缩，弧顶中投'},
      trap:{role:'wing', type:'three', open:1.7, text:'夹击持球人，弱侧三分空了'},
    },
    offscreen: {
      switch:{role:'wing', type:'rim', open:1.2, text:'换防错位，射手直接攻筐'},
      drop:{role:'wing', type:'mid', open:1.3, text:'绕掩护出来，中距离空位'},
      hedge:{role:'wing', type:'mid', open:1.1, text:'防守上提，绕出接球'},
      zone:{role:'big', type:'three', open:1.4, text:'联防底角漏人，内线外弹'},
      trap:{role:'big', type:'three', open:1.6, text:'夹击漏底角，大个三分'},
    },
    iso: {
      switch:{role:'guard', type:'mid', open:1.0, text:'换防后单打，干拔中投'},
      drop:{role:'guard', type:'mid', open:1.2, text:'防守退一步，急停中投'},
      hedge:{role:'guard', type:'rim', open:1.1, text:'防守上提，一步过掉'},
      zone:{role:'guard', type:'mid', open:0.8, text:'联防收缩，弧顶中投'},
      trap:{role:'wing', type:'three', open:1.7, text:'夹击漏弱侧，三分大空位'},
    },
    post: {
      switch:{role:'big', type:'post', open:1.3, text:'换防小个，内线强吃'},
      drop:{role:'big', type:'post', open:1.0, text:'防守不夹，内线单打'},
      hedge:{role:'big', type:'post', open:1.1, text:'协防上提，内线要位'},
      zone:{role:'wing', type:'three', open:1.4, text:'联防收缩，底角三分'},
      trap:{role:'guard', type:'three', open:1.7, text:'夹击内线，外线大空位'},
    },
    dho: {
      switch:{role:'wing', type:'three', open:1.2, text:'换防慢半拍，外线三分'},
      drop:{role:'wing', type:'mid', open:1.1, text:'防守退，手递手后中投'},
      hedge:{role:'wing', type:'mid', open:1.0, text:'防守上提，外线接球'},
      zone:{role:'big', type:'three', open:1.3, text:'联防底角，内线外弹'},
      trap:{role:'wing', type:'three', open:1.6, text:'夹击漏外线，三分空位'},
    },
  };
  const TEAM_ADV_ACTIONS = {
    pass:{name:'传给空位', desc:'球转移给机会最好的人'},
    drive:{name:'持球突破', desc:'自己攻筐，吸引协防'},
    shoot:{name:'直接出手', desc:'用当前对位直接投'},
    reset:{name:'拉回重打', desc:'重新组织一次'},
  };
  const TEAM_ADV_DEFS = {
    contest:{name:'扑出去干扰'},
    help:{name:'收缩护框'},
    steal:{name:'断传球路线'},
    switch:{name:'换防补位'},
  };

  // ---------------- state ----------------
  const S = {
    mode:null, screen:'mode', diff:'normal', selected:[],
    teams:[[],[]], roles:[[],[]],
    offense:0, phase:'initiate', handler:0, open:null, finishType:'',
    edge:0, advState:'neutral',
    scores:[0,0], clock:20, stamina:[100,100], round:1,
    busy:false, waiting:false, over:false, timeoutUsed:false,
    playerChoice:null, aiChoice:null, pendingPhase:null, pendingResult:null,
    stats:[[],[]], log:[], lastAction:null, lastPlayerDefense:null,
    aiSkill:.62, consecutiveResets:0,
  };
  const blankStats = () => ({ pts:0, fgm:0, fga:0, tpm:0, tpa:0, ftm:0, fta:0, stl:0, blk:0, reb:0, ast:0, perfect:0 });
  const newTeamStats = () => [blankStats(), blankStats(), blankStats()];
  const phaseNames = { initiate:['发起','1 / 3'], play:['战术','1 / 3'], advantage:['推进','2 / 3'], finish:['终结','3 / 3'] };

  const el = {
    mode:$('#modeScreen'), select:$('#selectScreen'), game:$('#gameScreen'), over:$('#overScreen'),
    cardGrid:$('#cardGrid'), diffRow:$('#diffRow'), startBtn:$('#startBtn'),
    selBrand:$('#selBrand'), selTitle:$('#selTitle'), selSub:$('#selSub'), selHint:$('#selHint'),
    pName:$('#pName'), aName:$('#aName'), pScore:$('#pScore'), aScore:$('#aScore'),
    clock:$('#clock'), targetText:$('#targetText'), phaseBar:$('#phaseBar'), court:$('#court'),
    pStam:$('#pStam'), aStam:$('#aStam'), roundNo:$('#roundNo'), log:$('#log'),
    actionArea:$('#actionArea'), timeoutBtn:$('#timeoutBtn'), quitBtn:$('#quitBtn'),
    transOverlay:$('#transOverlay'), transPhase:$('#transPhase'), transCount:$('#transCount'),
    transYou:$('#transYou'), transAi:$('#transAi'), transOutcome:$('#transOutcome'),
    transDesc:$('#transDesc'), transEdge:$('#transEdge'), transContinue:$('#transContinue'),
    meterOverlay:$('#meterOverlay'), meterTitle:$('#meterTitle'), meterHint:$('#meterHint'),
    meterCursor:$('#meterCursor'), meterStop:$('#meterStop'),
    resultOverlay:$('#resultOverlay'), resultTitle:$('#resultTitle'), resultSub:$('#resultSub'),
    resultLines:$('#resultLines'), resultScore:$('#resultScore'), resultContinue:$('#resultContinue'),
    overTitle:$('#overTitle'), overSub:$('#overSub'), overTable:$('#overTable'),
    rematchBtn:$('#rematchBtn'), changeBtn:$('#changeBtn'),
  };

  // ---------------- screens / select ----------------
  document.querySelectorAll('.mode-card').forEach((b) => b.addEventListener('click', () => {
    S.mode = b.dataset.mode;
    S.selected = [];
    document.querySelectorAll('.mode-card').forEach((x) => x.classList.toggle('sel', x === b));
    el.mode.hidden = true; el.select.hidden = false;
    el.selBrand.textContent = MODES[S.mode].label;
    el.selTitle.textContent = S.mode === '1v1' ? '选 1 张卡' : '选 3 张卡';
    el.selSub.textContent = S.mode === '1v1' ? '人机单挑；先到 11 分。' : '人机 3v3；先到 15 分。系统按控球/三分/身高分 后卫/锋线/内线。';
    el.selHint.textContent = S.mode === '1v1' ? '点卡选中，再点取消。' : '选满 3 张；再点取消。';
    renderCards();
  }));

  function renderCards() {
    const max = MODES[S.mode].pick;
    el.cardGrid.innerHTML = CARDS.map((c, i) => {
      const idx = S.selected.indexOf(i);
      return `<button class="pick${idx >= 0 ? ' sel' : ''}" data-i="${i}">
        <div class="pick-art">${c.img ? `<img src="${c.img}" alt="${c.name}" onerror="this.style.display='none'">`
          : `<div class="ph"><b>?</b><span>第 7 张 · 待补</span></div>`}</div>
        <div class="pick-info">
          <b>${c.name}${idx >= 0 ? `<span class="role-tag">${idx + 1}</span>` : ''}</b>
          <i>总评 ${overall(c)} · ${c.pos}</i>
          <span>${c.h}cm · 控 ${c.r.handle} · 三 ${c.r.three} · 防 ${c.r.def}</span>
          <small>内 ${c.r.inside} · 中 ${c.r.mid} · 传 ${c.r.pass} · 板 ${c.r.rebound} · 力 ${c.r.strength} · 速 ${c.r.speed}</small>
        </div>
      </button>`;
    }).join('');
    el.cardGrid.querySelectorAll('.pick').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.i);
      const at = S.selected.indexOf(i);
      if (at >= 0) S.selected.splice(at, 1);
      else if (S.selected.length < max) S.selected.push(i);
      renderCards();
      el.startBtn.disabled = S.selected.length !== max;
      el.startBtn.textContent = S.selected.length === max ? '开始比赛' : `已选 ${S.selected.length} / ${max}`;
    }));
  }
  el.diffRow.addEventListener('click', (e) => {
    const b = e.target.closest('.diff'); if (!b) return;
    S.diff = b.dataset.diff;
    el.diffRow.querySelectorAll('.diff').forEach((x) => x.classList.toggle('sel', x === b));
  });

  function assignRoles(team) {
    const guard = team.reduce((a, b) => (b.r.handle > a.r.handle ? b : a));
    const rest = team.filter((c) => c !== guard);
    const big = rest.reduce((a, b) => (b.r.height > a.r.height ? b : a), rest[0]);
    const wing = rest.find((c) => c !== big) || rest[0];
    return { guard, wing, big };
  }

  function startGame() {
    const diffSkill = { easy:.42, normal:.62, hard:.78 }[S.diff];
    S.aiSkill = diffSkill;
    S.teams = [[], []];
    S.roles = [[], []];
    if (S.mode === '1v1') {
      S.teams[0] = [CARDS[S.selected[0]]];
      const pool = CARDS.map((_, i) => i).filter((i) => i !== S.selected[0]);
      S.teams[1] = [CARDS[pool[Math.floor(Math.random() * pool.length)]]];
      S.roles[0] = [{ guard:S.teams[0][0] }];
      S.roles[1] = [{ guard:S.teams[1][0] }];
    } else {
      S.teams[0] = S.selected.map((i) => CARDS[i]);
      S.roles[0] = [assignRoles(S.teams[0])];
      const pool = CARDS.map((_, i) => i).filter((i) => !S.selected.includes(i));
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      S.teams[1] = pool.slice(0, 3).map((i) => CARDS[i]);
      S.roles[1] = [assignRoles(S.teams[1])];
    }
    S.screen = 'game';
    S.scores = [0,0]; S.clock = 20; S.stamina = [100,100]; S.round = 0;
    S.busy = false; S.waiting = false; S.over = false; S.timeoutUsed = false;
    S.playerChoice = null; S.aiChoice = null; S.pendingResult = null; S.consecutiveResets = 0;
    S.stats = [newTeamStats(), newTeamStats()];
    S.log = [];
    S.lastAction = null; S.lastPlayerDefense = null;
    el.mode.hidden = true; el.select.hidden = true; el.over.hidden = true; el.game.hidden = false;
    el.pName.textContent = S.mode === '1v1' ? S.teams[0][0].name : '你 · 3人';
    el.aName.textContent = (S.mode === '1v1' ? S.teams[1][0].name : 'AI · 3人') + ' · ' + { easy:'简单', normal:'普通', hard:'困难' }[S.diff];
    el.targetText.textContent = '先到 ' + MODES[S.mode].target + ' 分';
    startPossession(0);
  }
  el.startBtn.addEventListener('click', startGame);

  // ---------------- helpers ----------------
  const opp = (t) => 1 - t;
  const teamCards = (t) => S.teams[t];
  const teamStats = (t) => S.stats[t];
  const handlerCard = () => S.teams[S.offense][S.handler];
  const defenderIdx = (offenseCard) => {
    if (S.mode === '1v1') return 0;
    const role = S.open && S.open.role ? S.open.role : 'guard';
    const roles = S.roles[opp(S.offense)][0];
    return S.teams[opp(S.offense)].indexOf(roles[role]) >= 0 ? S.teams[opp(S.offense)].indexOf(roles[role]) : 0;
  };
  const defenderCard = (offenseCard) => {
    if (S.mode === '1v1') return S.teams[opp(S.offense)][0];
    const roles = S.roles[opp(S.offense)][0];
    if (S.open && S.open.role && roles[S.open.role]) return roles[S.open.role];
    return S.teams[opp(S.offense)][0];
  };
  const addLog = (t) => { S.log.unshift(t); if (S.log.length > 14) S.log.pop(); renderLog(); };
  function renderLog() {
    el.log.innerHTML = S.log.slice(0, 4).map((t) => `<div>${t}</div>`).join('');
  }

  function pushStat(team, card, key, v = 1) {
    const idx = S.teams[team].indexOf(card);
    if (idx >= 0) S.stats[team][idx][key] += v;
  }

  function render() {
    el.pScore.textContent = S.scores[0];
    el.aScore.textContent = S.scores[1];
    el.clock.textContent = S.clock.toFixed(1);
    el.pStam.textContent = Math.round(S.stamina[0]);
    el.aStam.textContent = Math.round(S.stamina[1]);
    el.roundNo.textContent = S.round;
    el.timeoutBtn.disabled = S.timeoutUsed || S.busy || S.over;
    const phases = S.mode === '1v1' ? ['initiate','advantage','finish'] : ['play','advantage','finish'];
    const cur = phases.indexOf(S.phase);
    el.phaseBar.innerHTML = phases.map((p, i) => {
      const cls = i < cur ? 'done' : i === cur ? 'on' : '';
      const labels = S.mode === '1v1' ? { initiate:'发起', advantage:'推进', finish:'终结' } : { play:'战术', advantage:'推进', finish:'终结' };
      return `<div class="${cls}">${i + 1}. ${labels[p]}</div>`;
    }).join('');
    renderCourt();
    renderLog();
  }

  function renderCourt() {
    const c = el.court;
    const ball = `<div class="ball" id="courtBall"></div>`;
    if (S.mode === '1v1') {
      const p = S.teams[0][0], a = S.teams[1][0];
      const pBall = S.offense === 0;
      c.innerHTML = `<div class="board"></div><div class="hoop"></div><div class="paint"></div><div class="ft"></div><div class="arc"></div>
        <div class="slot me${pBall?' ball':''}" style="left:30%;top:58%">${chip(p, '你', false)}</div>
        <div class="slot ai${!pBall?' ball':''}" style="left:70%;top:42%">${chip(a, 'AI', false)}</div>${ball}`;
      const b = $('#courtBall');
      if (b) { b.style.left = pBall?'30%':'70%'; b.style.top = pBall?'52%':'46%'; }
      return;
    }
    const roles = S.roles[0][0], aiRoles = S.roles[1][0];
    const pHandler = S.offense === 0 ? S.teams[0][S.handler] : null;
    const aHandler = S.offense === 1 ? S.teams[1][S.handler] : null;
    const spots = { guard:[50, 30], wing:[20, 50], big:[80, 46] };
    const aiSpots = { guard:[50, 52], wing:[22, 64], big:[78, 62] };
    c.innerHTML = `<div class="board"></div><div class="hoop"></div><div class="paint"></div><div class="ft"></div><div class="arc"></div>
      ${['guard','wing','big'].map((r) => {
        const card = roles[r];
        const open = S.offense===0 && S.open && S.open.role===r;
        const isH = card === pHandler;
        return `<div class="slot me${open?' open':''}${isH?' ball':''}" style="left:${spots[r][0]}%;top:${spots[r][1]}%">${chip(card, r==='guard'?'后卫':r==='wing'?'锋线':'内线', open)}</div>`;
      }).join('')}
      ${['guard','wing','big'].map((r) => {
        const card = aiRoles[r];
        const open = S.offense===1 && S.open && S.open.role===r;
        const isH = card === aHandler;
        return `<div class="slot ai${open?' open':''}${isH?' ball':''}" style="left:${aiSpots[r][0]}%;top:${aiSpots[r][1]}%">${chip(card, r==='guard'?'后卫':r==='wing'?'锋线':'内线', open)}</div>`;
      }).join('')}${ball}`;
    const b = $('#courtBall');
    if (b) {
      const offRoles = S.roles[S.offense][0];
      const h = S.teams[S.offense][S.handler];
      const role = Object.keys(offRoles).find((k) => offRoles[k] === h) || 'guard';
      const pos = (S.offense===0?spots:aiSpots)[role];
      b.style.left = pos[0]+'%';
      b.style.top = (pos[1]+2)+'%';
    }
  }

function chip(card, tag, open) {
    return `<div class="chip">${card.img ? `<img src="${card.img}" alt="${card.name}" onerror="this.style.display='none'">` : `<div style="height:52px;display:flex;align-items:center;justify-content:center;font-size:22px;color:#b9a7ff">?</div>`}
      <b>${card.name}</b><i>${tag}</i></div>${open ? '<div class="tag">空位</div>' : ''}`;
  }

  // ---------------- possession ----------------
  function startPossession(offense) {
    S.offense = offense;
    S.phase = S.mode === '1v1' ? 'initiate' : 'play';
    S.handler = 0;
    if (S.mode === '3v3') S.handler = 0;
    S.edge = 0; S.advState = 'neutral'; S.open = null; S.finishType = '';
    S.lastPasser = null;
    S.clock = 20;
    S.busy = false; S.waiting = false;
    S.playerChoice = null; S.aiChoice = null;
    S.consecutiveResets = 0;
    S.stamina[offense] = Math.min(100, S.stamina[offense] + 2);
    S.round++;
    render();
    addLog(offense === 0 ? `你的球权 · ${S.mode === '1v1' ? '发起' : '战术'}` : 'AI 球权');
    beginDecision();
  }

  function beginDecision() {
    if (S.over) return;
    S.busy = false; S.waiting = false;
    S.playerChoice = null; S.aiChoice = null;
    render();
    if (S.offense === 0) {
      S.aiChoice = aiDefense();
      showActions();
    } else {
      S.aiChoice = aiAction();
      showDefenses();
    }
  }

  function actionButtons() {
    if (S.phase === 'initiate') {
      return Object.entries(INIT_ACTIONS).map(([k, a]) => `<button class="act" data-a="${k}"><b>${a.name}</b><small>${a.desc} · ${statName(a.stat)}</small></button>`).join('');
    }
    if (S.phase === 'play') {
      return Object.entries(PLAY_ACTIONS).map(([k, a]) => `<button class="act" data-a="${k}"><b>${a.name}</b><small>${a.desc}</small></button>`).join('');
    }
    if (S.phase === 'advantage') {
      if (S.mode === '1v1') {
        return Object.entries(ADV_ACTIONS).map(([k, a]) => `<button class="act${k === 'reset' ? ' def' : ''}" data-a="${k}"><b>${a.name}</b><small>${statName(a.stat)}${a.type === 'rim' ? ' · 攻筐' : a.type === 'mid' ? ' · 中距离' : a.type === 'three' ? ' · 三分' : a.type === 'post' ? ' · 低位' : ''}</small></button>`).join('');
      }
      const openName = S.open && S.open.role ? roleName(S.open.role) : '空位';
      return Object.entries(TEAM_ADV_ACTIONS).map(([k, a]) => `<button class="act${k === 'pass' ? ' pass' : k === 'reset' ? ' def' : ''}" data-a="${k}"><b>${a.name}</b><small>${k === 'pass' ? `目标：${openName} · ${S.open ? S.open.text : ''}` : a.desc}</small></button>`).join('');
    }
    if (S.phase === 'finish') {
      return (FINISH_BY_TYPE[S.finishType] || ['layup']).map((k) => {
        const a = FINISH_ACTIONS[k];
        return `<button class="act" data-a="${k}"><b>${a.name}</b><small>${a.type} 分 · ${statName(a.stat)} · 基础 ${Math.round(a.base * 100)}%</small></button>`;
      }).join('');
    }
    return '';
  }
  function defenseButtons() {
    let defs = INIT_DEFS;
    if (S.phase === 'advantage') defs = S.mode === '1v1' ? ADV_DEFS : TEAM_ADV_DEFS;
    if (S.phase === 'finish') defs = FINISH_DEFS;
    if (S.phase === 'play') defs = PLAY_DEFS;
    return Object.entries(defs).map(([k, a]) => `<button class="act def" data-d="${k}"><b>${a.name}</b><small>${a.desc || ''}</small></button>`).join('');
  }
  function showActions() {
    el.actionArea.innerHTML = `<div class="actions">${actionButtons()}</div>`;
    el.actionArea.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => pickPlayer(b.dataset.a)));
  }
  function showDefenses() {
    el.actionArea.innerHTML = `<div class="actions">${defenseButtons()}</div>`;
    el.actionArea.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', () => pickPlayer(b.dataset.d)));
  }
  function pickPlayer(choice) {
    if (S.busy || S.over) return;
    S.busy = true;
    S.stamina[S.offense] = Math.max(0, S.stamina[S.offense] - 4);
    S.stamina[opp(S.offense)] = Math.max(0, S.stamina[opp(S.offense)] - 2);
    render();
    S.playerChoice = choice;
    if (S.offense === 0) S.lastAction = choice;
    else S.lastPlayerDefense = choice;
    el.actionArea.innerHTML = waitingHtml();
    waitAndResolve();
  }
  function waitingHtml() {
    return `<div class="waiting"><div class="spinner"></div><div>对手选择中<span class="dots"></span></div><div class="small">联机时这里会等待对方确认</div></div>`;
  }
  function waitAndResolve() {
    S.waiting = true;
    const delay = rnd(650, 1250) + { easy:200, normal:0, hard:0 }[S.diff];
    setTimeout(() => {
      S.waiting = false;
      resolvePhase();
    }, delay);
  }

  // ---------------- 1v1 resolve ----------------
  function resolvePhase() {
    if (S.mode === '1v1') resolve1v1();
    else resolve3v3();
  }

  function phasePlayerAction() {
    return S.offense === 0 ? S.playerChoice : S.aiChoice;
  }
  function phasePlayerDefense() {
    return S.offense === 0 ? S.aiChoice : S.playerChoice;
  }

  function resolve1v1() {
    const handler = handlerCard();
    const defender = defenderCard(handler);
    const a = phasePlayerAction();
    const d = phasePlayerDefense();
    if (S.phase === 'initiate') {
      const base = INIT_EDGE[a][d] ?? 0;
      const stat = (handler.r[INIT_ACTIONS[a].stat] - 100) * 0.016;
      const def = (defender.r.def - 100) * 0.01;
      let edge = base + stat - def + rnd(-0.35, 0.35);
      let steal = false;
      if (d === 'reach') {
        const sc = clamp(0.08 + (defender.r.steal - 80) * 0.002 - (handler.r.handle - 100) * 0.001 - (a === 'crossover' || a === 'between' ? 0.06 : 0), 0.03, 0.25);
        if (Math.random() < sc) steal = true;
        else edge += 0.25;
      }
      if (steal) {
        S.edge = edge;
        const nextTeam = opp(S.offense);
        transferAfterTurnover(defender);
        showTransition({
          phase:'initiate', you:a, ai:d, outcome:'抢断得手！', desc:`${defender.name} 伸手切球成功，攻防转换。`,
          edge:`球权转换`, next:() => startPossession(nextTeam),
        });
        return;
      }
      edge = clamp(edge, -2.2, 2.2);
      S.edge = edge;
      const st = edge >= 1.2 ? 'open' : edge >= 0.5 ? 'drive' : edge > -0.4 ? 'neutral' : 'stopped';
      S.advState = st;
      const texts = {
        open:['晃开了！', `${handler.name} 完全摆脱防守，面前一片开阔。`],
        drive:['抢到半步', `${handler.name} 占到先机，可以继续推进。`],
        neutral:['没失位', `${defender.name} 稳住重心，双方还在僵持。`],
        stopped:['被堵住了', `${defender.name} 站住位置，${handler.name} 只能重新组织。`],
      };
      showTransition({
        phase:'initiate', you: actionName(a), ai: defName(d), outcome: texts[st][0], desc: texts[st][1],
        edge: edgeLabel(edge), next:() => { S.phase = 'advantage'; beginDecision(); },
      });
      return;
    }

    if (S.phase === 'advantage') {
      const act = ADV_ACTIONS[a];
      if (act.type === 'reset') {
        S.consecutiveResets++;
        S.edge = 0; S.advState = 'neutral';
        showTransition({
          phase:'advantage', you: act.name, ai: defName(d), outcome:'重新组织', desc:'持球人拉回弧顶，重新发起。',
          edge:'回合继续', next:() => { S.phase = 'initiate'; beginDecision(); },
        });
        return;
      }
      const base = ADV_EDGE[a][d] ?? 0;
      const stat = (handler.r[act.stat] - 100) * 0.014;
      const def = (defender.r.def - 100) * 0.008;
      let edge = base + stat - def + S.edge * 0.35 + rnd(-0.25, 0.25);
      if (d === 'steal') {
        const sc = clamp(0.07 + (defender.r.steal - 80) * 0.002 - (handler.r.handle - 100) * 0.001 - (a === 'post' ? 0.03 : 0), 0.03, 0.22);
        if (Math.random() < sc) {
          const nextTeam = opp(S.offense);
          transferAfterTurnover(defender);
          showTransition({
            phase:'advantage', you: act.name, ai: defName(d), outcome:'被掏掉了！', desc:`${defender.name} 伸手断球，攻防转换。`,
            edge:'球权转换', next:() => startPossession(nextTeam),
          });
          return;
        }
      }
      if (d === 'charge' && (a === 'drive' || a === 'post')) {
        const ch = clamp(0.10 + (defender.r.def - 80) * 0.002 + (a === 'drive' ? 0.04 : 0), 0.05, 0.3);
        if (Math.random() < ch) {
          const nextTeam = opp(S.offense);
          transferAfterTurnover(defender, true);
          showTransition({
            phase:'advantage', you: act.name, ai: defName(d), outcome:'进攻犯规！', desc:`${defender.name} 站住位置造成带球撞人。`,
            edge:'球权转换', next:() => startPossession(nextTeam),
          });
          return;
        }
      }
      edge = clamp(edge, -2, 2.5);
      S.edge = edge;
      S.finishType = act.type;
      const st = edge >= 1.1 ? 'open' : edge >= 0.3 ? 'drive' : edge > -0.5 ? 'neutral' : 'stopped';
      S.advState = st;
      const texts = {
        open:['彻底打开！', `${handler.name} 创造出绝佳机会，可以直接终结。`],
        drive:['占到优势', `${handler.name} 已经压到有利位置。`],
        neutral:['机会一般', '防守还在面前，终结会有干扰。'],
        stopped:['被顶住了', '没有完全摆脱，出手难度偏高。'],
      };
      showTransition({
        phase:'advantage', you: act.name, ai: defName(d), outcome: texts[st][0], desc: texts[st][1],
        edge: edgeLabel(edge), next:() => { S.phase = 'finish'; beginDecision(); },
      });
      return;
    }

    if (S.phase === 'finish') {
      const shot = FINISH_ACTIONS[a];
      if (S.offense === 0) {
        openTiming('shot', () => resolveFinishShot(handler, defender, shot, d, a, false, null, sampleTiming(S.aiSkill)));
      } else {
        const aiTiming = sampleTiming(S.aiSkill);
        openTiming('contest', () => resolveFinishShot(handler, defender, shot, d, a, true, aiTiming));
      }
    }
  }

  // ---------------- 3v3 resolve ----------------
  function roleName(r) { return r === 'guard' ? '后卫' : r === 'wing' ? '锋线' : '内线'; }
  function playerByRole(team, role) {
    const roles = S.roles[team][0];
    return roles[role] || S.teams[team][0];
  }
  function resolve3v3() {
    const offenseTeam = S.offense;
    const defenseTeam = opp(offenseTeam);
    const handler = handlerCard();
    const roles = S.roles[offenseTeam][0];
    const defRoles = S.roles[defenseTeam][0];
    const a = phasePlayerAction();
    const d = phasePlayerDefense();
    if (S.phase === 'play') {
      const table = PLAY_TABLE[a] || PLAY_TABLE.pnr;
      const res = table[d] || table.drop;
      S.open = { role:res.role, type:res.type, open:res.open, text:res.text };
      S.finishType = res.type;
      const openCard = playerByRole(offenseTeam, res.role);
      const defCard = playerByRole(defenseTeam, res.role);
      const edge = res.open + (openCard.r[res.type === 'three' ? 'three' : res.type === 'post' ? 'strength' : 'mid'] - 100) * 0.008 - (defCard.r.def - 100) * 0.006;
      S.edge = edge;
      const texts = {
        three:['外线机会！', `${openCard.name} 在 ${res.role === 'big' ? '底角' : '外线'} 得到空位三分。`],
        rim:['篮下空了！', `${openCard.name} 顺下攻筐，防守收缩不及。`],
        mid:['中距离机会', `${openCard.name} 在罚球线附近获得空间。`],
        post:['错位了！', `${openCard.name} 在低位形成错位。`],
      };
      showTransition({
        phase:'play', you: PLAY_ACTIONS[a].name, ai: PLAY_DEFS[d].name, outcome: texts[res.type][0], desc: texts[res.type][1] + ' ' + res.text,
        edge:`空位：${openCard.name} · ${res.open > 1.3 ? '大空位' : '小空位'}`, next:() => { S.phase = 'advantage'; beginDecision(); },
      });
      return;
    }

    if (S.phase === 'advantage') {
      if (a === 'reset') {
        S.consecutiveResets++;
        S.edge = 0; S.open = null; S.finishType = '';
        showTransition({
          phase:'advantage', you: '拉回重打', ai: defName(d), outcome:'重新落位', desc:'球回到弧顶，重新组织一次。',
          edge:'回合继续', next:() => { S.phase = 'play'; beginDecision(); },
        });
        return;
      }
      if (a === 'pass') {
        const passer = handler;
        let openCard = playerByRole(offenseTeam, S.open.role);
        if (!openCard || openCard === passer) {
          const mates = S.teams[offenseTeam].filter((c) => c !== passer);
          openCard = mates.sort((x, y) => (y.r.three + y.r.mid) - (x.r.three + x.r.mid))[0] || null;
        }
        if (!openCard) { S.busy = false; showDecision(); return; }
        S.open = { ...S.open, role: Object.keys(S.roles[offenseTeam][0]).find((k) => S.roles[offenseTeam][0][k] === openCard) || S.open.role };
        const passChance = clamp(0.62 + (passer.r.pass - 100) * 0.004 - (defRoles.guard.r.steal - 80) * 0.002 + (S.open.open - 1) * 0.1, 0.35, 0.94);
        const ok = Math.random() < passChance;
        if (!ok) {
          const interceptor = playerByRole(defenseTeam, S.open.role === 'guard' ? 'wing' : 'guard');
          S.stats[defenseTeam][S.teams[defenseTeam].indexOf(interceptor)].stl++;
          transferAfterTurnover(interceptor);
          showTransition({
            phase:'advantage', you:'传球', ai:'断线', outcome:'传球被断了！', desc:`${interceptor.name} 预判传球路线，直接抢断。`,
            edge:'球权转换', next:() => startPossession(defenseTeam),
          });
          return;
        }
        S.handler = S.teams[offenseTeam].indexOf(openCard);
        S.lastPasser = passer;
        S.finishType = S.open.type;
        S.edge += 0.2;
        showTransition({
          phase:'advantage', you:'传球', ai: defName(d), outcome:'球到了！', desc:`${passer.name} 把球送到 ${openCard.name} 手里，防守正在扑过来。`,
          edge:`终结：${openCard.name} · ${roleName(S.open.role)}`, next:() => { finishFromOpen(openCard, defenseTeam); },
        });
        return;
      }
      if (a === 'drive') {
        S.finishType = 'rim';
        const defender = defRoles.guard;
        S.edge += 0.2 - (defender.r.def - 100) * 0.004;
        showTransition({
          phase:'advantage', you:'持球突破', ai: defName(d), outcome:'杀进去了！', desc:`${handler.name} 一步过掉防守，协防正在收缩。`,
          edge:'终结：攻筐', next:() => { finishFromOpen(handler, defenseTeam); },
        });
        return;
      }
      if (a === 'shoot') {
        const type = S.open.type === 'rim' ? 'mid' : S.open.type;
        S.finishType = type;
        showTransition({
          phase:'advantage', you:'直接出手', ai: defName(d), outcome:'拔起来就投', desc:`${handler.name} 不等协防，直接完成出手。`,
          edge:'终结：' + (type === 'three' ? '三分' : type === 'post' ? '低位' : '中距离'), next:() => { finishFromOpen(handler, defenseTeam); },
        });
        return;
      }
    }
  }

  function finishFromOpen(shooter, defenseTeam) {
    const shooterRole = Object.keys(S.roles[S.offense][0]).find((k) => S.roles[S.offense][0][k] === shooter) || 'guard';
    const def = S.roles[defenseTeam][0][shooterRole] || S.teams[defenseTeam][0];
    S.pendingFinish = { shooter, defender:def, type:S.finishType };
    S.phase = 'finish';
    render();
    const typeName = S.finishType === 'three' ? '三分' : S.finishType === 'post' ? '低位' : S.finishType === 'rim' ? '攻筐' : '中距离';
    showTransition({
      phase:'finish', you:'终结', ai:'防守', outcome:'终结机会', desc:`${shooter.name} 对位 ${def.name}，准备完成出手。`,
      edge:`终结类型：${typeName}`, next:() => {
        if (S.offense === 0) openTiming('shot', () => resolve3v3Shot(false));
        else openTiming('contest', () => resolve3v3Shot(true));
      },
    });
  }

  function resolve3v3Shot(isAI) {
    const { shooter, defender, type } = S.pendingFinish;
    const finishKey = type === 'three' ? 'three' : type === 'post' ? 'hook' : type === 'rim' ? 'layup' : 'pullup2';
    const shot = FINISH_ACTIONS[finishKey];
    if (isAI) resolveFinishShot(shooter, defender, shot, 'contest', finishKey, true, sampleTiming(S.aiSkill));
    else resolveFinishShot(shooter, defender, shot, 'contest', finishKey, false, null, sampleTiming(S.aiSkill));
  }

  // ---------------- finish shot ----------------
  function resolveFinishShot(shooter, defender, shot, def, finishKey, isAI = false, aiTiming = null, aiContest = null) {
    const team = S.offense;
    const stats = teamStats(team);
    const sIdx = S.teams[team].indexOf(shooter);
    const st = stats[sIdx] || stats[0];
    const lines = [];
    const timingQ = isAI ? (aiTiming || sampleTiming(S.aiSkill)) : (S.pendingTiming || 'okay');
    const contestQ = isAI ? (S.playerContestQ || 'okay') : (aiContest || sampleTiming(S.aiSkill));
    const edge = S.edge || 0;
    // 盖帽/造犯规
    if (def === 'block') {
      const blockChance = clamp(0.03 + (defender.r.block - 70) * 0.0018 - (shooter.r.height - 170) * 0.001, 0.02, 0.2);
      if (Math.random() < blockChance) {
        pushStat(opp(team), defender, 'blk');
        S.shotResolved = true;
        addLog(`${defender.name} 封盖！`);
        showResult({
          title:'被盖了！', sub:`${defender.name} 把球扇了出去`,
          lines:[`${shooter.name} 的${shot.name}被 ${defender.name} 封盖`], chance:blockChance,
          outcome:'block', nextOffense: opp(team), points:0, rebound:false,
        });
        return;
      }
    }
    if (def === 'charge' && S.finishType === 'rim') {
      const ch = clamp(0.10 + (defender.r.def - 80) * 0.002, 0.05, 0.28);
      if (Math.random() < ch) {
        addLog(`${defender.name} 造进攻犯规`);
        showResult({
          title:'进攻犯规！', sub:'带球撞人，球权转换',
          lines:[`${shooter.name} 冲筐撞上 ${defender.name}`], chance:ch,
          outcome:'charge', nextOffense: opp(team), points:0, rebound:false,
        });
        return;
      }
    }
    const parts = [];
    parts.push(['基础', shot.base]);
    const attr = (shooter.r[shot.stat] - 100) * 0.0032;
    parts.push([statName(shot.stat) + '属性', attr]);
    const edgeMod = clamp(edge * 0.055, -0.12, 0.16);
    parts.push(['本回合优势', edgeMod]);
    const heightMod = shot.stat === 'inside' ? (shooter.r.height - 170) * 0.0007 : 0;
    if (heightMod) parts.push(['身高', heightMod]);
    const tq = { perfect:.16, good:.07, okay:0, bad:-.14 }[timingQ];
    parts.push(['出手时机 ' + tqName(timingQ), tq]);
    const cq = { perfect:-.12, good:-.06, okay:0, bad:.05 }[contestQ];
    parts.push(['干扰时机 ' + tqName(contestQ), cq]);
    const defMod = -(defender.r.def - 100) * 0.002;
    parts.push(['防守人 ' + defender.name, defMod]);
    let stam = 0;
    if (S.stamina[team] < 30) { stam = -0.03; parts.push(['体力不足', stam]); }
    let chance = parts.reduce((s, p) => s + p[1], 0);
    chance = clamp(chance, 0.04, 0.9);
    // 犯规
    const foulChance = clamp((def === 'block' ? 0.07 : 0.04) + (shot.stat === 'inside' ? 0.05 : 0) + (shooter.r.strength - 100) * 0.001, 0.01, 0.26);
    const fouled = Math.random() < foulChance;
    const made = Math.random() < chance;
    const points = made ? shot.type : 0;
    lines.push(`${shooter.name}：${shot.name} · ${statName(shot.stat)} · 对位 ${defender.name}`);
    lines.push('判定：' + parts.map((p, i) => i === 0 ? `基础 ${Math.round(p[1] * 100)}%` : `${p[0]} ${pct(p[1])}`).join(' · '));
    lines.push('掷骰：' + (made ? '进' : '不进'));
    if (fouled) lines.push(`投篮犯规（${Math.round(foulChance * 100)}%）`);
    if (timingQ === 'perfect') st.perfect++;
    if (made) {
      st.pts += points; st.fgm++; st.fga++;
      if (shot.type === 3) { st.tpm++; st.tpa++; }
      if (fouled) {
        const ft = autoFT(shooter, 1);
        st.fta++; st.ftm += ft.made; st.pts += ft.made;
        S.scores[team] += points + ft.made;
        lines.push(`2+1 加罚：${ft.made ? '命中' : '不中'}（${Math.round(ft.chance * 100)}%）`);
      } else {
        S.scores[team] += points;
      }
      // 助攻：传球后的终结
      if (S.lastPasser && S.teams[team].includes(S.lastPasser) && S.lastPasser !== shooter) {
        const aIdx = S.teams[team].indexOf(S.lastPasser);
        S.stats[team][aIdx].ast++;
        lines.push(`助攻：${S.lastPasser.name}`);
        S.lastPasser = null;
      }
      addLog(`${shooter.name} 命中 ${shot.name} +${points}`);
      S.pendingTiming = null;
      showResult({
        title:`${shooter.name} 打进 +${points}`,
        sub:`${shooter.name} · ${shot.name}`, lines, chance,
        outcome:'made', nextOffense: opp(team), points, rebound:false,
      });
      return;
    }
    st.fga++;
    if (fouled) {
      const count = shot.type === 3 ? 3 : 2;
      const ft = autoFT(shooter, count);
      st.fta += count; st.ftm += ft.made; st.pts += ft.made;
      S.scores[team] += ft.made;
      lines.push(`罚球：${ft.made}/${count}（${Math.round(ft.chance * 100)}%）`);
      addLog(`${shooter.name} 罚球 ${ft.made}/${count}`);
      S.pendingTiming = null;
      showResult({
        title:`${shooter.name} 罚球 ${ft.made}/${count}`,
        sub:'投篮犯规，罚球自动结算', lines, chance,
        outcome:'ft', nextOffense: opp(team), points:ft.made, rebound:false,
      });
      return;
    }
    S.pendingTiming = null;
    // 篮板
    const rebound = resolveRebound(team, shot);
    addLog(`${shooter.name} 打铁，${rebound.card.name} 抢到篮板`);
    showResult({
      title:`${shooter.name} 没进`,
      sub:`${shooter.name} · ${shot.name}`, lines, chance,
      outcome:'miss', nextOffense: rebound.team, points:0, rebound:true,
      reboundText:`${rebound.card.name} 抢到篮板`,
    });
  }

  function autoFT(card, count) {
    const chance = clamp(0.55 + (card.r.ft - 70) * 0.004, 0.45, 0.95);
    let made = 0;
    for (let i = 0; i < count; i++) if (Math.random() < chance) made++;
    return { made, chance };
  }

  function resolveRebound(offenseTeam, shot) {
    if (S.mode === '1v1') {
      return { team: opp(offenseTeam), card: S.teams[opp(offenseTeam)][0] };
    }
    let best = null, bestScore = -1, bestTeam = 0;
    for (let t = 0; t < 2; t++) {
      for (const c of S.teams[t]) {
        const score = c.r.height * 0.06 + c.r.rebound * 0.03 + (t === opp(offenseTeam) ? 0.25 : 0) + Math.random() * 0.5;
        if (score > bestScore) { bestScore = score; best = c; bestTeam = t; }
      }
    }
    if (best) pushStat(bestTeam, best, 'reb');
    return { team: bestTeam, card: best };
  }

  // ---------------- transitions / timing / result ----------------
  function showTransition(t) {
    S.busy = true;
    el.transPhase.textContent = phaseNames[t.phase][0];
    el.transCount.textContent = phaseNames[t.phase][1];
    const playerIsOffense = S.offense === 0;
    el.transYou.textContent = (playerIsOffense ? '你：' : '你防守：') + (playerIsOffense ? t.you : t.ai);
    el.transAi.textContent = (playerIsOffense ? 'AI 防守：' : 'AI：') + (playerIsOffense ? t.ai : t.you);
    el.transOutcome.textContent = t.outcome;
    el.transDesc.textContent = t.desc;
    el.transEdge.textContent = t.edge;
    el.transOverlay.hidden = false;
    const next = t.next;
    const auto = setTimeout(() => { el.transOverlay.hidden = true; if (t.end) { /* nothing */ } else if (next) next(); }, 2100);
    el.transContinue.onclick = () => { clearTimeout(auto); el.transOverlay.hidden = true; if (next) next(); };
  }

  let meter = null;
  function openTiming(kind, done) {
    S.pendingTimingDone = done;
    meter = { kind, pos:0, dir:1, speed:kind === 'shot' ? 1.1 : 1.15, active:true, ignoreUntil:performance.now() + 300, last:0, auto:0 };
    el.meterOverlay.hidden = false;
    el.meterTitle.textContent = kind === 'shot' ? '你的出手' : '你的干扰';
    el.meterHint.textContent = kind === 'shot' ? '光标进绿区按空格/点击停下；越靠中心越准。' : '光标进绿区按空格/点击完成干扰；越靠中心干扰越强。';
    el.meterCursor.style.left = '0%';
    meter.auto = setTimeout(() => stopTiming(true), 6000);
    requestAnimationFrame(meterLoop);
  }
  function meterLoop(t) {
    if (!meter || !meter.active) return;
    if (!meter.last) meter.last = t;
    const dt = Math.min(0.05, (t - meter.last) / 1000); meter.last = t;
    meter.pos += meter.dir * meter.speed * dt;
    if (meter.pos >= 1) { meter.pos = 1; meter.dir = -1; }
    if (meter.pos <= 0) { meter.pos = 0; meter.dir = 1; }
    el.meterCursor.style.left = (meter.pos * 100) + '%';
    requestAnimationFrame(meterLoop);
  }
  function stopTiming(auto) {
    if (!meter || !meter.active) return;
    if (!auto && performance.now() < meter.ignoreUntil) return;
    meter.active = false; clearTimeout(meter.auto);
    const q = auto ? 'bad' : timingQuality(meter.pos);
    meter = null; el.meterOverlay.hidden = true;
    if (S.offense === 0) S.pendingTiming = q; else S.playerContestQ = q;
    if (S.pendingTimingDone) S.pendingTimingDone();
  }
  function timingQuality(pos) {
    const d = Math.abs(pos - 0.5);
    if (d <= 0.035) return 'perfect';
    if (d <= 0.08) return 'good';
    if (d <= 0.14) return 'okay';
    return 'bad';
  }
  function tqName(q) { return { perfect:'完美', good:'好', okay:'一般', bad:'差' }[q] || '一般'; }
  function sampleTiming(skill) {
    const r = Math.random();
    if (r < 0.15 * skill) return 'perfect';
    if (r < 0.15 * skill + 0.45 * skill) return 'good';
    if (r < 0.15 * skill + 0.45 * skill + 0.22) return 'okay';
    return 'bad';
  }
  el.meterStop.addEventListener('click', (e) => { e.stopPropagation(); stopTiming(false); });
  el.meterOverlay.addEventListener('pointerdown', () => stopTiming(false));
  document.addEventListener('keydown', (e) => { if ((e.code === 'Space' || e.key === ' ') && meter && meter.active) { e.preventDefault(); stopTiming(false); } });

  function showResult(res) {
    S.pendingResult = res;
    el.resultTitle.textContent = res.title;
    el.resultSub.textContent = res.sub || '';
    el.resultLines.innerHTML = res.lines.map((t) => `<div class="ln"><span>${t}</span></div>`).join('') +
      (res.chance !== undefined ? `<div class="ln"><span>${res.outcome === 'block' || res.outcome === 'charge' ? '判定概率' : '最终命中'}</span><b>${Math.round(res.chance * 100)}%</b></div>` : '') +
      (res.reboundText ? `<div class="ln"><span>篮板</span><b>${res.reboundText}</b></div>` : '');
    el.resultScore.textContent = `你 ${S.scores[0]} : ${S.scores[1]} AI`;
    el.resultOverlay.hidden = false;
    render();
  }
  el.resultContinue.addEventListener('click', () => {
    el.resultOverlay.hidden = true;
    const res = S.pendingResult; S.pendingResult = null;
    if (!res) return;
    if (checkOver()) { endGame(); return; }
    S.phase = S.mode === '1v1' ? 'initiate' : 'play';
    S.edge = 0; S.open = null; S.finishType = ''; S.lastPasser = null;
    S.busy = false;
    startPossession(res.nextOffense);
  });

  function transferAfterTurnover(newDefender, charge = false) {
    addLog(charge ? `${newDefender.name} 造进攻犯规` : `${newDefender.name} 抢断`);
  }

  function edgeLabel(e) {
    if (e >= 1.2) return `优势 +${e.toFixed(1)} · 大空位`;
    if (e >= 0.5) return `优势 +${e.toFixed(1)} · 半步`;
    if (e > -0.4) return `均势 ${e.toFixed(1)}`;
    return `劣势 ${e.toFixed(1)} · 被限制`;
  }
  function actionName(k) {
    return (INIT_ACTIONS[k] || FINISH_ACTIONS[k] || ADV_ACTIONS[k] || PLAY_ACTIONS[k] || {}).name || k;
  }
  function defName(k) {
    return (INIT_DEFS[k] || ADV_DEFS[k] || FINISH_DEFS[k] || PLAY_DEFS[k] || TEAM_ADV_DEFS[k] || {}).name || k;
  }
  function statName(s) {
    return { inside:'终结', mid:'中投', three:'三分', handle:'控球', speed:'速度', strength:'力量', def:'防守', pass:'传球', rebound:'篮板', steal:'抢断', block:'盖帽' }[s] || s;
  }
  function checkOver() {
    const [a, b] = S.scores;
    const t = MODES[S.mode].target;
    return (a >= t && a - b >= 2) || (b >= t && b - a >= 2);
  }

  // ---------------- AI ----------------
  function pickWeighted(w) {
    const total = Object.values(w).reduce((s, v) => s + v, 0);
    let r = Math.random() * total;
    for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) return k; }
    return Object.keys(w)[0];
  }
  function aiAction() {
    const t = S.offense;
    const handler = handlerCard();
    if (S.phase === 'play') {
      const roles = S.roles[S.offense][0];
      const big = roles.big, wing = roles.wing, guard = roles.guard;
      const w = {
        pnr: 0.22 + (big.r.strength - 90) * 0.003 + (guard.r.handle - 90) * 0.002,
        offscreen: 0.18 + (wing.r.three - 90) * 0.005,
        iso: 0.18 + (guard.r.handle - 90) * 0.004,
        post: 0.14 + (big.r.strength - 90) * 0.004,
        dho: 0.14 + (wing.r.three - 90) * 0.003,
      };
      return pickWeighted(w);
    }
    if (S.phase === 'initiate') {
      const w = {
        jab: 0.18 + (handler.r.mid - 90) * 0.003,
        crossover: 0.2 + (handler.r.handle - 90) * 0.004,
        hesi: 0.16 + (handler.r.handle - 90) * 0.003,
        between: 0.14 + (handler.r.handle - 90) * 0.002,
        backdown: 0.12 + (handler.r.strength - 90) * 0.004,
      };
      return pickWeighted(w);
    }
    if (S.phase === 'advantage') {
      if (S.mode === '1v1') {
        const w = {
          drive: 0.24 + (handler.r.speed - 90) * 0.004 + (S.advState === 'drive' ? 0.15 : 0),
          pullup: 0.2 + (handler.r.mid - 90) * 0.004,
          stepback: 0.15 + (handler.r.three - 90) * 0.005 + (S.advState === 'open' ? 0.1 : 0),
          post: 0.12 + (handler.r.strength - 90) * 0.004,
          reset: S.advState === 'stopped' ? 0.22 : 0.05,
        };
        return pickWeighted(w);
      }
      const open = S.open;
      const w = {
        pass: open && open.role !== 'guard' ? 0.45 + open.open * 0.1 : 0.2,
        drive: 0.2 + (handler.r.speed - 90) * 0.004,
        shoot: 0.22 + (S.finishType === 'three' ? 0.1 : 0),
        reset: 0.05,
      };
      return pickWeighted(w);
    }
    if (S.phase === 'finish') {
      const opts = FINISH_BY_TYPE[S.finishType] || ['layup'];
      const w = {};
      for (const k of opts) {
        const a = FINISH_ACTIONS[k];
        w[k] = 0.2 + (handler.r[a.stat] - 90) * 0.003;
      }
      return pickWeighted(w);
    }
    return 'layup';
  }
  function aiDefense() {
    const d = S.defenseCard || S.teams[opp(S.offense)][0];
    if (S.phase === 'play') {
      const w = { switch:0.22, drop:0.24, hedge:0.2, zone:0.18, trap:0.16 };
      if (S.diff === 'hard') { w.trap += 0.06; w.switch += 0.05; }
      return pickWeighted(w);
    }
    if (S.phase === 'initiate') {
      const w = { press:0.28, sag:0.26, reach:0.22, crowd:0.24 };
      if (S.diff === 'hard' && S.lastAction) {
        if (S.lastAction === 'crossover' || S.lastAction === 'between') w.sag += 0.15;
        if (S.lastAction === 'jab') w.press += 0.12;
      }
      return pickWeighted(w);
    }
    if (S.phase === 'advantage') {
      if (S.mode === '1v1') {
        const w = { contest:0.28, help:0.24, steal:0.24, charge:0.24 };
        return pickWeighted(w);
      }
      const w = { contest:0.3, help:0.25, steal:0.25, switch:0.2 };
      return pickWeighted(w);
    }
    if (S.phase === 'finish') {
      const w = { contest:0.5, block:0.3, charge:0.2 };
      return pickWeighted(w);
    }
    return 'contest';
  }

  // ---------------- end / clock / timeout ----------------
  function endGame() {
    S.over = true; S.screen = 'over';
    el.game.hidden = true; el.over.hidden = false;
    const win = S.scores[0] > S.scores[1];
    el.overTitle.textContent = win ? '你赢了' : 'AI 赢了';
    el.overSub.textContent = `最终比分 ${S.scores[0]} : ${S.scores[1]} · ${MODES[S.mode].label} · ${ { easy:'简单', normal:'普通', hard:'困难' }[S.diff] }`;
    const rows = (label, f) => `<tr><td>${label}</td><td>${f(0)}</td><td>${f(1)}</td></tr>`;
    const sum = (t, k) => S.stats[t].reduce((s, x) => s + x[k], 0);
    el.overTable.innerHTML = `<tr><th></th><th>你</th><th>AI</th></tr>` +
      rows('得分', (t) => S.scores[t]) +
      rows('命中', (t) => sum(t, 'fgm') + '/' + sum(t, 'fga')) +
      rows('三分', (t) => sum(t, 'tpm') + '/' + sum(t, 'tpa')) +
      rows('罚球', (t) => sum(t, 'ftm') + '/' + sum(t, 'fta')) +
      rows('抢断', (t) => sum(t, 'stl')) +
      rows('盖帽', (t) => sum(t, 'blk')) +
      rows('篮板', (t) => sum(t, 'reb')) +
      rows('助攻', (t) => sum(t, 'ast')) +
      rows('完美时机', (t) => sum(t, 'perfect'));
  }
  el.rematchBtn.addEventListener('click', () => {
    el.over.hidden = true; el.game.hidden = false; S.screen = 'game';
    startGame();
  });
  el.changeBtn.addEventListener('click', () => location.reload());
  el.quitBtn.addEventListener('click', () => { if (confirm('退出本场比赛？')) location.reload(); });
  el.timeoutBtn.addEventListener('click', () => {
    if (S.timeoutUsed || S.busy || S.over) return;
    S.timeoutUsed = true;
    S.stamina[0] = Math.min(100, S.stamina[0] + 30);
    S.stamina[1] = Math.min(100, S.stamina[1] + 10);
    addLog('你叫了暂停，体力 +30');
    render();
  });

  let clockLast = 0;
  function clockLoop(t) {
    if (!clockLast) clockLast = t;
    const dt = Math.min(0.1, (t - clockLast) / 1000);
    clockLast = t;
    if (S.screen === 'game' && !S.over && !S.busy && !S.waiting) {
      S.clock = Math.max(0, S.clock - dt);
      el.clock.textContent = S.clock.toFixed(1);
      if (S.clock <= 0) violation();
    }
    requestAnimationFrame(clockLoop);
  }
  function violation() {
    if (S.busy || S.over) return;
    S.busy = true;
    if (S.offense === 0) {
      addLog('你 20 秒违例');
      showResult({
        title:'20 秒违例', sub:'没有在时限内完成进攻', lines:['进攻时限用尽，球权交给 AI'],
        chance:undefined, outcome:'violation', nextOffense:1, points:0, rebound:false,
      });
    } else {
      // AI 仓促出手
      const shooter = handlerCard();
      const defender = S.teams[0][0];
      const shot = FINISH_ACTIONS[S.mode === '1v1' ? 'pullup2' : 'three'];
      S.pendingTiming = 'bad';
      resolveFinishShot(shooter, defender, shot, 'contest', 'pullup2', true, sampleTiming(S.aiSkill));
    }
  }

  // ---------------- init ----------------
  requestAnimationFrame(clockLoop);
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo) {
    S.mode = demo.startsWith('3') ? '3v3' : '1v1';
    S.diff = 'normal';
    S.selected = S.mode === '1v1' ? [0] : [0, 2, 4];
    startGame();
    if (demo.includes('auto')) {
      setInterval(() => {
        if (S.screen !== 'game' || S.over) return;
        if (!el.transOverlay.hidden) { el.transContinue.click(); return; }
        if (!el.resultOverlay.hidden) { el.resultContinue.click(); return; }
        if (meter && meter.active) { meter.pos = 0.5; stopTiming(false); return; }
        if (S.busy) return;
        const btn = el.actionArea.querySelector('[data-a],[data-d]');
        if (btn) btn.click();
      }, 900);
    }
    if (!demo.includes('start')) setTimeout(() => {
      if (S.screen !== 'game' || S.busy) return;
      if (S.offense === 0) {
        const btn = el.actionArea.querySelector('[data-a]');
        if (btn) btn.click();
      }
    }, 500);
  }
})();
