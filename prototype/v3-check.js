
(() => {
'use strict';
const $ = (s) => document.querySelector(s);
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
const rnd = (a,b) => a + Math.random()*(b-a);
const pick = (w) => { const t=Object.values(w).reduce((s,v)=>s+v,0); let r=Math.random()*t; for(const [k,v] of Object.entries(w)){ r-=v; if(r<=0) return k; } return Object.keys(w)[0]; };

const CARDS = [
  {id:'lvh',name:'吕亦寒',pos:'PG',h:170,img:'../卡牌/吕亦寒卡片详情.png',r:{inside:117,mid:109,three:113,handle:114,def:91,steal:74,block:69,strength:84,speed:113,ft:99,pass:104,rebound:99}},
  {id:'yzc',name:'杨宗澈',pos:'PG',h:171,img:'../杨宗澈卡片详情.png',r:{inside:104,mid:125,three:104,handle:118,def:77,steal:93,block:65,strength:70,speed:116,ft:95,pass:105,rebound:83}},
  {id:'xqz',name:'许宇哲',pos:'C',h:182,img:'../卡牌/许宇哲卡片详情.png',r:{inside:105,mid:104,three:89,handle:87,def:115,steal:84,block:115,strength:114,speed:72,ft:92,pass:98,rebound:118}},
  {id:'yzk',name:'杨喆凯',pos:'SF',h:162,img:'../卡牌/杨喆凯卡片详情.png',r:{inside:106,mid:86,three:75,handle:102,def:80,steal:76,block:63,strength:103,speed:87,ft:80,pass:95,rebound:82}},
  {id:'yjl',name:'姚嘉霖',pos:'SG',h:177,img:'../卡牌/姚嘉霖卡片详情.png',r:{inside:114,mid:108,three:103,handle:106,def:99,steal:97,block:80,strength:88,speed:117,ft:90,pass:98,rebound:103}},
  {id:'wzh',name:'王梓豪',pos:'SF',h:173,img:'../卡牌/王梓豪卡片详情.png',r:{inside:91,mid:110,three:96,handle:100,def:85,steal:83,block:70,strength:80,speed:93,ft:88,pass:92,rebound:95}},
];
const OVR = (c) => Math.round((c.r.inside+c.r.mid+c.r.three+c.r.handle+c.r.def+c.r.speed+c.r.pass+c.r.rebound)/8);
const MODES = {'1v1':{target:11,slots:['SOLO'],name:'1V1 斗牛'},'3v3':{target:15,slots:['PG','SF','C'],name:'3V3 半场'}};
const SLOT_POS = {PG:['PG'],SOLO:['PG','SG','SF','C'],SF:['SF','SG'],C:['C']};
const MOVES = {
  crossover:{name:'变向',icon:'◈',stat:'handle',edge:.9,cost:6},
  jab:{name:'试探步',icon:'▸',stat:'mid',edge:.4,cost:4},
  hesi:{name:'犹豫步',icon:'≈',stat:'handle',edge:.5,cost:4},
  backdown:{name:'背身靠打',icon:'▣',stat:'strength',edge:.7,cost:7},
  drive:{name:'加速突破',icon:'➤',stat:'speed',edge:1.0,cost:7},
  pullup:{name:'急停变向',icon:'↯',stat:'mid',edge:.6,cost:5},
  stepback:{name:'后撤步',icon:'↩',stat:'three',edge:.5,cost:5},
  post:{name:'背身要位',icon:'⬢',stat:'strength',edge:.7,cost:6},
  reset:{name:'拉回弧顶',icon:'○',stat:'handle',edge:0,cost:2},
};
const SHOTS = {
  layup:{name:'上篮',icon:'◎',type:2,base:.56,stat:'inside'},
  dunk:{name:'扣篮',icon:'✹',type:2,base:.62,stat:'inside'},
  eurostep:{name:'欧洲步',icon:'◒',type:2,base:.52,stat:'inside'},
  floater:{name:'抛投',icon:'◠',type:2,base:.44,stat:'mid'},
  pullup2:{name:'急停跳投',icon:'✦',type:2,base:.45,stat:'mid'},
  fadeaway:{name:'后仰跳投',icon:'⟋',type:2,base:.40,stat:'mid'},
  three:{name:'三分出手',icon:'✧',type:3,base:.36,stat:'three'},
  hook:{name:'勾手',icon:'⌒',type:2,base:.48,stat:'inside'},
  dropstep:{name:'背身转身',icon:'⟲',type:2,base:.52,stat:'strength'},
};
const DEFS = {
  press:{name:'贴身',icon:'▮',border:-.15,risk:.10}, sag:{name:'放一步',icon:'▯',border:.35,risk:.02}, reach:{name:'伸手',icon:'✋',border:-.1,risk:.14},
  crowd:{name:'堵中路',icon:'▤',border:-.3,risk:.05}, contest:{name:'扑防',icon:'⇧',border:-.1,risk:.06}, help:{name:'收缩',icon:'↙',border:-.2,risk:.03},
  steal:{name:'掏球',icon:'✂',border:-.2,risk:.12}, charge:{name:'造进攻犯规',icon:'⊘',border:-.1,risk:.02}, block:{name:'起跳封盖',icon:'✖',border:-.15,risk:.09},
};
const PLAYS = {pnr:{name:'挡拆',icon:'⛓'},offscreen:{name:'无球掩护',icon:'↯'},iso:{name:'单打',icon:'◈'},post:{name:'低位背身',icon:'⬢'},dho:{name:'手递手',icon:'⇄'}};
const PDEFS = {switch:{name:'换防',icon:'⇄'},drop:{name:'收缩',icon:'▽'},hedge:{name:'上提',icon:'⇧'},zone:{name:'联防',icon:'▦'},trap:{name:'夹击',icon:'✖'}};
const TABLE = {
  pnr:{switch:{role:'big',kind:'rim',open:1.4,txt:'换防大打小'},drop:{role:'big',kind:'rim',open:1.3,txt:'顺下吃饼'},hedge:{role:'guard',kind:'mid',open:.9,txt:'上提中距离'},zone:{role:'guard',kind:'mid',open:.8,txt:'联防中距离'},trap:{role:'wing',kind:'three',open:1.7,txt:'夹击漏弱侧'}},
  offscreen:{switch:{role:'wing',kind:'rim',open:1.2,txt:'换防攻筐'},drop:{role:'wing',kind:'mid',open:1.3,txt:'绕出中距离'},hedge:{role:'wing',kind:'mid',open:1.1,txt:'上提接球'},zone:{role:'big',kind:'three',open:1.4,txt:'漏底角'},trap:{role:'big',kind:'three',open:1.6,txt:'夹击漏底角'}},
  iso:{switch:{role:'guard',kind:'mid',open:1.0,txt:'换防单打'},drop:{role:'guard',kind:'mid',open:1.2,txt:'退一步'},hedge:{role:'guard',kind:'rim',open:1.1,txt:'上提被过'},zone:{role:'guard',kind:'mid',open:.8,txt:'联防中距离'},trap:{role:'wing',kind:'three',open:1.7,txt:'夹击漏弱侧'}},
  post:{switch:{role:'big',kind:'post',open:1.3,txt:'换防小个'},drop:{role:'big',kind:'post',open:1.0,txt:'内线单打'},hedge:{role:'big',kind:'post',open:1.1,txt:'协防要位'},zone:{role:'wing',kind:'three',open:1.4,txt:'联防底角'},trap:{role:'guard',kind:'three',open:1.6,txt:'夹击漏外线'}},
  dho:{switch:{role:'wing',kind:'three',open:1.2,txt:'换防慢半拍'},drop:{role:'wing',kind:'mid',open:1.1,txt:'退防中投'},hedge:{role:'wing',kind:'mid',open:1.0,txt:'上提接球'},zone:{role:'big',kind:'three',open:1.3,txt:'联防底角'},trap:{role:'wing',kind:'three',open:1.6,txt:'夹击漏外线'}},
};
const STATNAME = {inside:'终结',mid:'中投',three:'三分',handle:'控球',speed:'速度',strength:'力量',def:'防守',pass:'传球',rebound:'篮板',steal:'抢断',block:'盖帽',ft:'罚球'};

const S = {
  screen:'home', mode:'3v3', diff:'normal', selected:[], lineup:[], roles:[], opp:[],
  scores:[0,0], clock:20, offense:0, phase:'duel', handler:0, edge:0, state:'neutral', open:null, finishKind:'mid',
  stamina:[100,100], fouls:[0,0], round:0, busy:false, over:false, timeoutUsed:false,
  aiSkill:.62, playerPick:null, aiPick:null, ft:null, _tcb:null,
  stats:[], log:[], lastShot:null,
};
const blankStats = () => ({pts:0,fgm:0,fga:0,tpm:0,tpa:0,ftm:0,fta:0,stl:0,blk:0,reb:0,ast:0});
const newStats = () => [blankStats(),blankStats(),blankStats()];
const el = {};

function initEls(){
  ['home','select','game','over','waiting','timing'].forEach(id=>el[id]=$('#'+id));
  el.selModeLabel=$('#selModeLabel'); el.selPicks=$('#selPicks'); el.selTitle=$('#selTitle'); el.selSub=$('#selSub');
  el.slots=$('#slots'); el.roster=$('#roster'); el.detail=$('#detail'); el.startBtn=$('#startBtn'); el.diffRow=$('#diffRow');
  el.lmOvr=$('#lmOvr'); el.lmFit=$('#lmFit'); el.lmChem=$('#lmChem'); el.vsPreview=$('#vsPreview');
  el.homeMode=$('#homeMode'); el.homeOvr=$('#homeOvr'); el.homeUnits=$('#homeUnits');
  el.pAv=$('#pAv'); el.aAv=$('#aAv'); el.pName=$('#pName'); el.aName=$('#aName'); el.pRole=$('#pRole'); el.aRole=$('#aRole');
  el.pScore=$('#pScore'); el.aScore=$('#aScore'); el.gameClock=$('#gameClock'); el.posText=$('#posText'); el.targetText=$('#targetText');
  el.mmMom=$('#mmMom'); el.mmMomBar=$('#mmMomBar'); el.mmStam=$('#mmStam'); el.mmStamBar=$('#mmStamBar'); el.mmFoul=$('#mmFoul'); el.mmFoulBar=$('#mmFoulBar'); el.mmRound=$('#mmRound'); el.mmRoundBar=$('#mmRoundBar');
  el.units=$('#units'); el.ball=$('#ball'); el.ballShadow=$('#ballShadow'); el.arcPath=$('#arcPath'); el.hoop=$('#hoop'); el.floaters=$('#floaters');
  el.lower=$('#lower'); el.lphase=$('#lphase'); el.lout=$('#lout'); el.ldesc=$('#ldesc'); el.ledge=$('#ledge'); el.lchips=$('#lchips');
  el.mhClock=$('#mhClock'); el.mhClockBar=$('#mhClockBar'); el.mhOpp=$('#mhOpp'); el.mhOppBar=$('#mhOppBar'); el.mhPoss=$('#mhPoss');
  el.logLine=$('#logLine'); el.tacHint=$('#tacHint'); el.tacRight=$('#tacRight'); el.tacArea=$('#tacArea');
  el.timeoutBtn=$('#timeoutBtn'); el.quitBtn=$('#quitBtn');
  el.overTitle=$('#overTitle'); el.overSub=$('#overSub'); el.mvpBox=$('#mvpBox'); el.boxScore=$('#boxScore');
  el.rematch=$('#rematch'); el.toDraft=$('#toDraft');
  el.tTitle=$('#tTitle'); el.tHint=$('#tHint'); el.tCursor=$('#tCursor'); el.tStop=$('#tStop');
}

function show(id){ ['home','select','game','over'].forEach(k=>{el[k].classList.toggle('on',k===id);}); S.screen=id; }
function recommend(){ const s=[...CARDS].sort((a,b)=>OVR(b)-OVR(a)); return S.mode==='1v1'?[s[0]]:s.slice(0,3); }
function renderHome(){
  el.homeMode.textContent=S.mode==='1v1'?'1V1':'3V3';
  const rec=recommend();
  el.homeOvr.textContent=Math.round(rec.reduce((s,c)=>s+OVR(c),0)/rec.length);
  el.homeUnits.innerHTML=rec.map(c=>`<div class="mini">${c.img?`<img src="${c.img}" alt="${c.name}">`:'<div class="ph">?</div>'}<div style="min-width:0"><b>${c.name}</b><i>${c.pos} · OVR ${OVR(c)}</i></div></div>`).join('');
  document.querySelectorAll('.mode-card').forEach(x=>x.classList.toggle('sel',x.dataset.mode===S.mode));
}
document.querySelectorAll('.mode-card').forEach(b=>b.addEventListener('click',()=>{ S.mode=b.dataset.mode; S.selected=[]; renderHome(); }));
$('#toSelect').addEventListener('click',()=>{ S.selected=[]; openSelect(); });
$('#backHome').addEventListener('click',()=>{ show('home'); renderHome(); });

function openSelect(){
  el.selModeLabel.textContent=S.mode==='1v1'?'1V1':'3V3';
  el.selTitle.textContent=S.mode==='1v1'?'选一张单挑牌':'排出你的三张牌';
  el.selSub.textContent=S.mode==='1v1'?'1v1：犯规没有罚球，被犯规方重新发球；进球则算。':'3v3：先选人，系统按控卫/锋线/中锋归位；犯规有罚球，罚球要按时机。';
  el.startBtn.textContent='开始比赛';
  S.lineup=[];
  show('select'); renderSelect();
}
function fitOf(card,slot){ if(!card||!slot)return false; if(slot==='SOLO')return true; return (SLOT_POS[slot]||[]).includes(card.pos); }
function lineupRoles(){
  const cards=[...S.lineup];
  if(!cards.length) return MODES[S.mode].slots.map(slot=>({slot,card:null}));
  if(S.mode==='1v1') return [{slot:'SOLO',card:cards[0]}];
  const guard=cards.reduce((a,b)=>b.r.handle>a.r.handle?b:a);
  const rest=cards.filter(c=>c!==guard);
  const big=rest.reduce((a,b)=>b.r.height>a.r.height?b:a,rest[0]);
  const wing=rest.find(c=>c!==big)||rest[0];
  return [{slot:'PG',card:guard},{slot:'SF',card:wing},{slot:'C',card:big}];
}
function chemistry(){ const roles=lineupRoles(); let fit=0; roles.forEach(r=>{if(fitOf(r.card,r.slot))fit++;}); const ovr=S.lineup.length?Math.round(S.lineup.reduce((s,c)=>s+OVR(c),0)/S.lineup.length):0; return {fit,total:roles.length,ovr,chem:S.lineup.length?Math.round(ovr+fit*3):0}; }
function renderSelect(){
  const max=S.mode==='1v1'?1:3;
  el.selPicks.textContent=`${S.selected.length} / ${max}`;
  const roles=lineupRoles();
  el.slots.innerHTML=MODES[S.mode].slots.map((slot,i)=>{
    const r=roles[i]; const card=r&&S.lineup.includes(r.card)?r.card:null; const fit=card?fitOf(card,slot):false;
    return `<div class="slot ${card?'filled':''}"><span class="pos">${slot}</span><div class="art">${card?(card.img?`<img src="${card.img}" alt="${card.name}">`:'<div class="ph">?</div>'):'<span style="font-size:9px;color:#5d7396">空位</span>'}</div><b>${card?card.name:'—'}</b><span>${card?`OVR ${OVR(card)}`:'等待选人'}</span>${card?`<span class="fit ${fit?'':'bad'}">${fit?'位置契合':'位置不契合'}</span>`:''}${card?`<span class="ovr">${OVR(card)}</span>`:''}</div>`;
  }).join('');
  const ch=chemistry();
  el.lmOvr.textContent=ch.ovr||'—'; el.lmFit.textContent=`${ch.fit}/${ch.total}`; el.lmChem.textContent=ch.chem||'—';
  el.roster.innerHTML=CARDS.map(c=>{
    const on=S.selected.includes(c.id);
    return `<div class="rcard ${on?'sel':''}" data-card="${c.id}"><div class="ra">${c.img?`<img src="${c.img}" alt="${c.name}">`:'<div class="ph">?</div>'}</div><div class="rn"><b>${c.name}</b><i>${OVR(c)}</i></div><div class="rp">${c.pos} · ${c.h}cm</div></div>`;
  }).join('');
  el.roster.querySelectorAll('[data-card]').forEach(b=>b.addEventListener('click',()=>toggleCard(b.dataset.card)));
  el.detail.innerHTML=detailHtml();
  el.startBtn.disabled=S.selected.length!==max;
  renderVs();
}
function detailHtml(){
  const c=CARDS.find(x=>S.selected.includes(x.id))||CARDS[0];
  const roles=lineupRoles(); const slot=roles.find(r=>r.card===c)?.slot; const fit=slot?fitOf(c,slot):null;
  return `<div class="detail-top">${c.img?`<img src="${c.img}" alt="${c.name}">`:'<div class="ph">?</div>'}<div style="min-width:0"><h3>${c.name}</h3><p>${c.pos} · ${c.h}cm · OVR ${OVR(c)} ${slot?`· 位置 ${slot} ${fit?'✓ 契合':'✗ 不契合'}`:''}</p><div class="chem-line">${['inside','mid','three','handle','speed','def','pass','rebound'].map(k=>`<span class="chem">${STATNAME[k]} <b>${c.r[k]}</b></span>`).join('')}</div></div></div>`;
}
function toggleCard(id){
  const max=S.mode==='1v1'?1:3; const idx=S.selected.indexOf(id);
  if(idx>=0)S.selected.splice(idx,1); else if(S.selected.length<max)S.selected.push(id);
  S.lineup=S.selected.map(i=>CARDS.find(c=>c.id===i)).filter(Boolean);
  renderSelect();
}
function makeOpponent(){
  const pool=CARDS.filter(c=>!S.selected.includes(c.id));
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  return pool.slice(0,S.mode==='1v1'?1:3);
}
function renderVs(){ const opp=makeOpponent(); el.vsPreview.innerHTML=`<div class="side"><i>你</i><b>${S.lineup.map(c=>c.name).join(' / ')||'—'}</b></div><div class="v">VS</div><div class="side r"><b>${opp.map(c=>c.name).join(' / ')}</b><i>AI</i></div>`; }
initEls();
  el.diffRow.addEventListener('click',e=>{ const b=e.target.closest('.diff'); if(!b)return; S.diff=b.dataset.diff; el.diffRow.querySelectorAll('.diff').forEach(x=>x.classList.toggle('sel',x===b)); });
el.startBtn.addEventListener('click',()=>startGame());

function startGame(){
  S.lineup=S.selected.map(i=>CARDS.find(c=>c.id===i));
  S.roles=S.mode==='1v1'?[{slot:'SOLO',card:S.lineup[0]}]:assignRoles(S.lineup);
  S.opp=makeOpponent();
  S.aiSkill={easy:.4,normal:.62,hard:.8}[S.diff];
  S.scores=[0,0]; S.stamina=[100,100]; S.fouls=[0,0]; S.round=0; S.over=false; S.timeoutUsed=false;
  S.stats=[newStats(),newStats()]; S.log=[]; S.busy=false; S.playerPick=null; S.aiPick=null; S.ft=null;
  el.over.classList.remove('on'); show('game');
  el.targetText.textContent='先到 '+MODES[S.mode].target+' 分';
  renderTeamBar(); initUnits(); startPossession(0);
}
function assignRoles(cards){
  if(S.mode==='1v1') return {guard:cards[0],wing:cards[0],big:cards[0]};
  const guard=cards.reduce((a,b)=>b.r.handle>a.r.handle?b:a);
  const rest=cards.filter(c=>c!==guard);
  const big=rest.reduce((a,b)=>b.r.height>a.r.height?b:a,rest[0]);
  const wing=rest.find(c=>c!==big)||rest[0];
  return {guard,wing,big};
}
function renderTeamBar(){
  const p=S.lineup[0], a=S.opp[0];
  el.pAv.innerHTML=p.img?`<img src="${p.img}" alt="${p.name}">`:'<div class="ph">?</div>';
  el.aAv.innerHTML=a.img?`<img src="${a.img}" alt="${a.name}">`:'<div class="ph">?</div>';
  el.pName.textContent=S.mode==='1v1'?p.name:'你 · 3人';
  el.aName.textContent=S.mode==='1v1'?a.name:'AI · 3人';
  el.pRole.textContent=S.mode==='1v1'?`${p.pos} · OVR ${OVR(p)}`:'控卫 / 锋线 / 中锋';
  el.aRole.textContent=S.mode==='1v1'?`${a.pos} · OVR ${OVR(a)}`:'AI 阵容';
  el.pScore.textContent=0; el.aScore.textContent=0;
}
function initUnits(){
  el.units.innerHTML='';
  if(S.mode==='1v1'){
    el.units.innerHTML=`<div class="unit me" id="u0-0"></div><div class="unit ai" id="u1-0"></div>`;
    setUnit(0,0,S.lineup[0],{x:50,y:70}); setUnit(1,0,S.opp[0],{x:50,y:52});
  } else {
    const roles=assignRoles(S.lineup), aroles=assignRoles(S.opp);
    const keys=['guard','wing','big'];
    const ppos={guard:{x:50,y:80},wing:{x:14,y:70},big:{x:86,y:70}};
    const apos={guard:{x:50,y:48},wing:{x:24,y:38},big:{x:76,y:38}};
    el.units.innerHTML=keys.map((r,i)=>`<div class="unit me" id="u0-${i}"></div>`).join('')+keys.map((r,i)=>`<div class="unit ai" id="u1-${i}"></div>`).join('');
    keys.forEach((r,i)=>setUnit(0,i,roles[r],ppos[r]));
    keys.forEach((r,i)=>setUnit(1,i,aroles[r],apos[r]));
  }
  setBall(50,66);
}
function setUnit(team,idx,card,pos){
  const u=$('#u'+team+'-'+idx); if(!u)return;
  const role=S.mode==='1v1'?'SOLO':['PG','SF','C'][idx];
  u.innerHTML=`<div class="frame">${card.img?`<img src="${card.img}" alt="${card.name}">`:'<div class="ph">?</div>'}<span class="ovr">${OVR(card)}</span></div><span class="nm">${card.name}</span><span class="rl">${role}</span>`;
  u.style.left=pos.x+'%'; u.style.top=pos.y+'%';
}
function unitPos(team,idx){ const u=$('#u'+team+'-'+idx); if(!u)return {x:50,y:50}; return {x:parseFloat(u.style.left)||50,y:parseFloat(u.style.top)||50}; }
function moveUnit(team,idx,pos,delay=0){ setTimeout(()=>{ const u=$('#u'+team+'-'+idx); if(u){u.style.left=pos.x+'%';u.style.top=pos.y+'%';} },delay); }
function setBall(x,y){ el.ball.style.left=x+'%'; el.ball.style.top=y+'%'; el.ballShadow.style.left=x+'%'; el.ballShadow.style.top=(y+2.2)+'%'; }
function ballTo(from,to,arc,dur,onDone){
  const t0=performance.now();
  return new Promise(res=>{
    function fr(now){
      const t=Math.min(1,(now-t0)/dur); const e=t*t*(3-2*t);
      const x=from.x+(to.x-from.x)*e; const y=from.y+(to.y-from.y)*e - Math.sin(Math.PI*t)*arc;
      el.ball.style.left=x+'%'; el.ball.style.top=y+'%';
      el.ballShadow.style.left=(from.x+(to.x-from.x)*e)+'%'; el.ballShadow.style.top=(from.y+(to.y-from.y)*e+2.2)+'%';
      const sc=1+Math.sin(Math.PI*t)*.65; el.ball.style.transform=`translate(-50%,-50%) scale(${sc})`;
      if(t<1)requestAnimationFrame(fr); else { el.ball.style.transform='translate(-50%,-50%)'; if(onDone)onDone(); res(); }
    }
    requestAnimationFrame(fr);
  });
}
function floater(txt,x,y){ const d=document.createElement('div'); d.className='floater'; d.textContent=txt; d.style.left=x+'%'; d.style.top=y+'%'; el.floaters.appendChild(d); setTimeout(()=>d.remove(),1150); }
function lower({phase,out,desc,chips,edge}){
  el.lphase.textContent=phase||'回合'; el.lout.textContent=out||''; el.ldesc.textContent=desc||''; el.ledge.textContent=edge||'';
  el.lchips.innerHTML=(chips||[]).map((t,i)=>`<span class="${i===1?'ai':''}">${t}</span>`).join('');
  el.lower.classList.add('show'); clearTimeout(lower._t); lower._t=setTimeout(()=>el.lower.classList.remove('show'),1900);
}
function logLine(html){ el.logLine.innerHTML=html; S.log.unshift(html); if(S.log.length>14)S.log.pop(); }

function startPossession(off){
  if(S.over)return;
  if(checkOver()){ endGame(); return; }
  S.offense=off; S.phase=S.mode==='3v3'?'setup':'duel'; S.handler=0; S.edge=0; S.state='neutral'; S.open=null; S.finishKind='mid';
  S.clock=20; S.busy=false; S.playerPick=null; S.aiPick=null; S.round++;
  S.stamina[off]=Math.min(100,S.stamina[off]+2);
  if(S.mode==='1v1'){
    moveUnit(0,0,off===0?{x:50,y:70}:{x:32,y:58},0);
    moveUnit(1,0,off===1?{x:50,y:70}:{x:68,y:42},0);
    setBall(50,67);
  } else {
    const ppos={guard:{x:50,y:80},wing:{x:14,y:70},big:{x:86,y:70}};
    const apos={guard:{x:50,y:48},wing:{x:24,y:38},big:{x:76,y:38}};
    const keys=['guard','wing','big'];
    if(off===0){ keys.forEach((r,i)=>moveUnit(0,i,ppos[r],0)); keys.forEach((r,i)=>moveUnit(1,i,apos[r],0)); }
    else { keys.forEach((r,i)=>moveUnit(1,i,ppos[r],0)); keys.forEach((r,i)=>moveUnit(0,i,apos[r],0)); }
    const og=off===0?ppos.guard:ppos.guard; setBall(og.x,og.y-3);
  }
  updateAll(); logLine(off===0?'你的球权 · 组织进攻':'AI 球权 · 落位'); showTactics();
}
function refreshUnits(){
  el.units.querySelectorAll('.unit').forEach(u=>u.classList.remove('handler','open'));
  if(S.mode==='1v1'){ const u=$('#u'+S.offense+'-0'); if(u)u.classList.add('handler'); return; }
  const card=S.offense===0?S.lineup[S.handler]:S.opp[S.handler];
  const idx=unitIndexOf(S.offense,card); const u=$('#u'+S.offense+'-'+idx); if(u)u.classList.add('handler');
  if(S.open){ const role=S.open.role; const oi=S.offense===0?['guard','wing','big'].indexOf(role):['guard','wing','big'].indexOf(role); const ou=$('#u'+S.offense+'-'+oi); if(ou)ou.classList.add('open'); }
}
function updateAll(){
  el.pScore.textContent=S.scores[0]; el.aScore.textContent=S.scores[1];
  el.gameClock.textContent=S.clock.toFixed(1); el.mhClock.textContent=S.clock.toFixed(1); el.mhClockBar.style.width=clamp(S.clock/20*100,0,100)+'%';
  const st=S.stamina[S.offense];
  el.mmStam.textContent=Math.round(st); el.mmStamBar.style.width=st+'%';
  el.mmFoul.textContent=S.fouls[S.offense]; el.mmFoulBar.style.width=clamp(S.fouls[S.offense]*15,0,100)+'%';
  el.mmRound.textContent=S.round; el.mmRoundBar.style.width=clamp(S.round*5,0,100)+'%';
  const mom=clamp(50+S.edge*18,5,95); el.mmMom.textContent=Math.round(mom); el.mmMomBar.style.width=mom+'%';
  el.mhPoss.textContent=S.offense===0?'你':'AI'; el.posText.textContent=S.offense===0?'你的进攻':'AI 的进攻';
  el.mhOpp.textContent=S.state==='open'?'大空位':S.state==='drive'?'半步':S.state==='stopped'?'被锁死':S.state==='mismatch'?'错位':'均势';
  el.mhOpp.className='mh opp '+(S.state==='open'?'good':S.state==='stopped'?'bad':'');
  el.mhOppBar.style.width=clamp((S.edge+2)/4.2*100,4,100)+'%';
  el.mhOppBar.style.background=S.state==='open'?'var(--green)':S.state==='stopped'?'var(--red)':'var(--gold)';
  el.timeoutBtn.disabled=S.timeoutUsed||S.busy||S.over;
  if(el.units.children.length)refreshUnits();
}
function fatigue(c){ const st=S.stamina[S.offense]; return st<20?14:st<35?9:st<50?5:0; }
function statName(s){ return STATNAME[s]||s; }

function showTactics(){
  if(S.over)return;
  S.busy=false; S.playerPick=null; S.aiPick=null; el.waiting.hidden=true; el.lower.classList.remove('show');
  updateAll();
  if(S.offense===0&&S.mode==='3v3'&&S.phase==='setup'){
    S.aiPick={kind:'pdef',key:pick({switch:.22,drop:.24,hedge:.2,zone:.18,trap:.16})};
    el.tacHint.textContent='你的进攻 · 选择战术'; el.tacRight.textContent='开球';
    el.tacArea.innerHTML=tacGroup('战术开局',Object.entries(PLAYS).map(([k,a])=>tcard(a.name,a.icon,'','战术',`data-play="${k}"`)).join(''));
    bindTac('[data-play]','play'); return;
  }
  if(S.offense===1&&S.mode==='3v3'&&S.phase==='setup'){
    S.aiPick=aiActionSetup();
    el.tacHint.textContent='AI 进攻 · 选择防守'; el.tacRight.textContent='开球';
    el.tacArea.innerHTML=tacGroup('防守布置',Object.entries(PDEFS).map(([k,a])=>tcard(a.name,a.icon,'','防守',`data-pdef="${k}"`,'def')).join(''));
    bindTac('[data-pdef]','pdef'); return;
  }
  if(S.offense===0){
    S.aiPick=aiDefense();
    el.tacHint.textContent=S.mode==='1v1'?'你的进攻 · 连续回合':'你的进攻 · 读防守';
    el.tacRight.textContent='体力 '+Math.round(S.stamina[0]);
    const shots=shotOptions().map(k=>{const s=SHOTS[k];return tcard(s.name,s.icon,`${s.type}分 · ${Math.round(preShotChance(s)*100)}%`,`${s.type}分`,`data-shot="${k}"`,'shot');}).join('');
    if(S.mode==='1v1'){
      const moves=Object.entries(MOVES).map(([k,a])=>tcard(a.name,a.icon,statName(a.stat),'-'+a.cost,`data-move="${k}"`)).join('');
      el.tacArea.innerHTML=tacGroup('出手',shots)+tacGroup('动作 / 继续',moves);
    } else {
      const pass=tcard('传球给空位','⇄','找到队友','-4','data-move="pass"','pass');
      const moves=['drive','pullup','stepback','post','reset'].map(k=>{const a=MOVES[k];return tcard(a.name,a.icon,statName(a.stat),'-'+a.cost,`data-move="${k}"`);}).join('');
      el.tacArea.innerHTML=tacGroup('出手',shots)+tacGroup('组织',pass+moves);
    }
    bindTac('[data-shot]','shot'); bindTac('[data-move]','move');
  } else {
    S.aiPick=aiActionDuel();
    el.tacHint.textContent='AI 进攻 · 选择防守'; el.tacRight.textContent='AI 体力 '+Math.round(S.stamina[1]);
    el.tacArea.innerHTML=tacGroup('防守',Object.entries(DEFS).map(([k,a])=>tcard(a.name,a.icon,'风险 '+Math.round(a.risk*100)+'%','',`data-def="${k}"`,'def')).join(''));
    bindTac('[data-def]','def');
  }
}
function tcard(name,icon,meta,cost,attr,cls=''){ return `<button class="tcard ${cls}" ${attr}><span class="cost">${cost||''}</span><span class="ti">${icon}</span><b>${name}</b><small>${meta||''}</small></button>`; }
function tacGroup(label,inner){ return `<div class="tac-group">${label}</div><div class="tac-grid">${inner}</div>`; }
function bindTac(sel,kind){ el.tacArea.querySelectorAll(sel).forEach(b=>b.addEventListener('click',()=>{ const key=b.dataset.play||b.dataset.pdef||b.dataset.shot||b.dataset.move||b.dataset.def; playerPick(kind,key); })); }
function shotOptions(){
  if(S.mode==='1v1'){
    if(S.state==='open'||S.state==='drive') return ['layup','dunk','eurostep','floater','pullup2','fadeaway','three'];
    if(S.state==='stopped') return ['fadeaway','three','floater'];
    return ['pullup2','fadeaway','three'];
  }
  if(S.finishKind==='three') return ['three'];
  if(S.finishKind==='post') return ['hook','dropstep'];
  if(S.finishKind==='rim') return ['layup','dunk','eurostep'];
  return ['pullup2','fadeaway'];
}
function preShotChance(s){ const c=S.mode==='1v1'?S.lineup[0]:(S.lineup[S.handler]||S.lineup[0]); const fat=fatigue(c); return clamp(s.base+((c.r[s.stat]-100)*.0032)+S.edge*.035-fat*.004,.05,.85); }
function playerPick(kind,key){
  if(S.busy||S.over)return;
  S.busy=true; S.playerPick={kind,key};
  S.stamina[S.offense]=Math.max(0,S.stamina[S.offense]-(kind==='move'?6:kind==='shot'?4:kind==='pass'?4:3));
  S.stamina[1-S.offense]=Math.max(0,S.stamina[1-S.offense]-2);
  updateAll();
  el.tacArea.innerHTML=''; el.tacHint.textContent='执行中…'; el.tacRight.textContent='';
  el.waiting.hidden=false;
  setTimeout(()=>{ el.waiting.hidden=true; resolvePick(); },rnd(560,980));
}
function resolvePick(){ if(S.mode==='1v1')resolve1v1(); else resolve3v3(); }
function playerCard(team,idx){ if(S.mode==='1v1')return team===0?S.lineup[0]:S.opp[0]; const roles=team===0?S.roles:assignRoles(S.opp); return roles[['guard','wing','big'][idx]]||(team===0?S.lineup[0]:S.opp[0]); }
function unitIndexOf(team,card){ if(S.mode==='1v1')return 0; const roles=team===0?S.roles:assignRoles(S.opp); const keys=['guard','wing','big']; for(let i=0;i<3;i++)if(roles[keys[i]]===card)return i; const cards=team===0?S.lineup:S.opp; return Math.max(0,cards.indexOf(card)); }
function stateOf(e){ return e>=1.1?'open':e>=.35?'drive':e>-.45?'neutral':'stopped'; }

function resolve1v1(){
  const off=S.offense, c=playerCard(off,0), d=playerCard(1-off,0);
  const isMine=off===0, pc=S.playerPick, ai=S.aiPick;
  const kind=isMine?pc.kind:(ai.kind||'move'); const key=isMine?pc.key:(ai.key||'crossover'); const defKey=isMine?(ai.key||'press'):pc.key;
  if(kind==='shot'){
    if(isMine) openTiming('shot',(q,opp)=>doShot1('me',key,defKey,q,opp));
    else openTiming('contest',(q,opp)=>doShot1('ai',key,defKey,opp,q));
    return;
  }
  const mv=MOVES[key]||MOVES.crossover; const def=DEFS[defKey]||DEFS.press;
  let edge=mv.edge+(c.r[mv.stat]-100)*.01-(d.r.def-100)*.008+(def.border*.5)+rnd(-.28,.28);
  edge=clamp(edge,-2,2.2); S.edge=clamp(S.edge*.4+edge*.6,-2.2,2.2); S.state=stateOf(S.edge);
  if(defKey==='steal'||defKey==='reach'){
    const sc=clamp(.05+(d.r.steal-80)*.0025,.02,.2);
    if(Math.random()<sc){ animateSteal1(off); return; }
    if(Math.random()<clamp(def.risk+(defKey==='reach'?.05:0),.02,.26)){ fouledCheck1(off); return; }
  }
  if(defKey==='charge'&&(key==='drive'||key==='post')){ if(Math.random()<clamp(.1+(d.r.def-80)*.002,.05,.28)){ animateCharge(off); return; } }
  if((key==='drive'&&Math.random()<.07)||(key==='stepback'&&Math.random()<.05)){ animateOOB(off); return; }
  const mePos=moveSpot1(key), themPos=defSpot1(key);
  const myU=$('#u'+off+'-0');
  if(myU){ myU.style.left=mePos.x+'%'; myU.style.top=mePos.y+'%'; }
  const dU=$('#u'+(1-off)+'-0'); if(dU){ dU.style.left=themPos.x+'%'; dU.style.top=themPos.y+'%'; }
  setBall(mePos.x,mePos.y-3); floater(mv.name,mePos.x,mePos.y-11);
  updateAll();
  logLine(`<b>${c.name}</b> ${mv.name} · ${edgeText(S.edge)}`);
  lower({phase:'进攻',out:edgeText(S.edge),desc:`${c.name}：${mv.name} · ${d.name}：${def.name}`,chips:[`你：${isMine?mv.name:'—'}`,`AI：${isMine?def.name:mv.name}`,`体力 -6`],edge:edgeText(S.edge)});
  setTimeout(()=>{ S.busy=false; showTactics(); },800);
}
function moveSpot1(key){ const map={crossover:{x:42,y:62},jab:{x:50,y:66},hesi:{x:50,y:64},backdown:{x:58,y:60},drive:{x:50,y:36},pullup:{x:50,y:47},stepback:{x:50,y:58},post:{x:58,y:36},reset:{x:50,y:70}}; return map[key]||{x:50,y:62}; }
function defSpot1(key){ const m=moveSpot1(key); return {x:clamp(m.x+(m.x<50?6:-6),10,90),y:clamp(m.y+8,20,85)}; }
function edgeText(e){ if(e>=1.1)return '大空位'; if(e>=.35)return '半步'; if(e>-.45)return '均势'; return '被锁死'; }

function resolve3v3(){
  const off=S.offense, isMine=off===0, pc=S.playerPick, ai=S.aiPick;
  if(S.phase==='setup'){
    const key=isMine?pc.key:(ai.key||'pnr'); const defKey=isMine?(ai.key||'drop'):pc.key;
    const res=(TABLE[key]&&TABLE[key][defKey])||TABLE.pnr.drop;
    S.edge=res.open; S.state=stateOf(res.open); S.open={role:res.role,kind:res.kind,open:res.open}; S.finishKind=res.kind;
    if(off===0)setupPositions(off,key,res);
    updateAll();
    logLine(`<b>${PLAYS[key]?.name||''}</b> × ${PDEFS[defKey]?.name||''} · ${res.txt}`);
    lower({phase:'战术',out:res.txt,desc:`${PLAYS[key]?.name||''} × ${PDEFS[defKey]?.name||''} · 空位：${openName(off)}`,chips:[`空位：${openName(off)}`,`${res.open>1.3?'大空位':'小空位'}`,`${kindLabel(res.kind)}`],edge:openName(off)});
    S.phase='duel'; setTimeout(()=>{ S.busy=false; showTactics(); },900); return;
  }
  const c=isMine?S.lineup[S.handler]:S.opp[S.handler];
  if(pc.kind==='shot'||ai.kind==='shot'){
    if(isMine) openTiming('shot',(q,opp)=>doShot3('me',pc.key,ai.key,q,opp));
    else openTiming('contest',(q,opp)=>doShot3('ai',ai.key,pc.key,opp,q));
    return;
  }
  if(pc.key==='pass'||ai.key==='pass'){ resolvePass3(off); return; }
  const key=isMine?pc.key:ai.key; const mv=MOVES[key]||MOVES.drive;
  const defKey=isMine?(ai.key||'press'):pc.key;
  const own=off===0?S.roles:assignRoles(S.opp); const role=Object.keys(own).find(k=>own[k]===c)||'guard';
  const dRoles=off===0?assignRoles(S.opp):S.roles; const defCard=dRoles[role]||dRoles.guard;
  S.edge=clamp(S.edge+mv.edge*.7+(c.r[mv.stat]-100)*.008-(defCard.r.def-100)*.006+rnd(-.25,.25),-2,2.2);
  S.state=stateOf(S.edge); if(S.open&&S.edge>.6)S.finishKind=S.open.kind;
  const idx=unitIndexOf(off,c); const myU=$('#u'+off+'-'+idx);
  const pos=key==='drive'?{x:50,y:44}:key==='pullup'?{x:50,y:56}:key==='post'?{x:62,y:34}:{x:50,y:70};
  if(myU){ myU.style.left=pos.x+'%'; myU.style.top=pos.y+'%'; }
  setBall(pos.x,pos.y-3); floater(mv.name,pos.x,pos.y-11); updateAll();
  logLine(`<b>${c.name}</b> ${mv.name} · ${edgeText(S.edge)}`);
  lower({phase:'推进',out:mv.name,desc:`${c.name} vs ${defCard.name}`,chips:[`优势：${S.edge.toFixed(1)}`,`${kindLabel(S.finishKind)}`],edge:edgeText(S.edge)});
  setTimeout(()=>{ S.busy=false; showTactics(); },750);
}
function setupPositions(off,key,res){
  if(off!==0)return;
  if(key==='pnr'){ moveUnit(0,2,{x:60,y:64}); moveUnit(0,0,{x:50,y:74}); moveUnit(0,1,{x:10,y:44}); }
  else if(key==='offscreen'){ moveUnit(0,1,{x:26,y:56}); moveUnit(0,2,{x:58,y:64}); }
  else if(key==='iso'){ moveUnit(0,1,{x:10,y:44}); moveUnit(0,2,{x:88,y:44}); moveUnit(0,0,{x:50,y:72}); }
  else if(key==='post'){ moveUnit(0,2,{x:60,y:46}); moveUnit(0,1,{x:10,y:44}); }
  else if(key==='dho'){ moveUnit(0,1,{x:50,y:62}); }
  setBall(50,77);
}
function openName(off){ const role=S.open?.role||'guard'; const roles=off===0?S.roles:assignRoles(S.opp); return roles[role]?.name||''; }
function kindLabel(k){ return k==='three'?'三分':k==='rim'?'攻筐':k==='post'?'低位':'中距离'; }
function resolvePass3(off){
  const isMine=off===0; const passer=isMine?S.lineup[S.handler]:S.opp[S.handler];
  let target=null;
  if(S.open){ const roles=isMine?S.roles:assignRoles(S.opp); target=roles[S.open.role]; }
  if(!target||target===passer){ const mates=(isMine?S.lineup:S.opp).filter(c=>c!==passer); target=mates.sort((a,b)=>(b.r.three+b.r.mid)-(a.r.three+a.r.mid))[0]; }
  if(!target){ S.busy=false; showTactics(); return; }
  const slotIdx=unitIndexOf(off,target); const from=unitPos(off,unitIndexOf(off,passer)); const to=unitPos(off,slotIdx);
  ballTo({x:from.x,y:from.y-3},{x:to.x,y:to.y-3},4,420,()=>{
    S.handler=slotIdx;
    const roles=isMine?S.roles:assignRoles(S.opp);
    S.open={role:Object.keys(roles).find(k=>roles[k]===target)||'wing',kind:S.open?.kind||'mid',open:S.open?.open||1};
    updateAll();
    logLine(`<b>${passer.name}</b> 传给 <b>${target.name}</b>`);
    lower({phase:'推进',out:'球转移了',desc:`${passer.name} → ${target.name}`,chips:[`空位：${target.name}`],edge:'新持球人'});
    setTimeout(()=>{ S.busy=false; showTactics(); },650);
  });
}
function shotChance(shooter,defender,shot,defKey,timingQ,contestQ){
  const fat=fatigue(shooter);
  let p=shot.base+(shooter.r[shot.stat]-100)*.0032+S.edge*.035-(defender.r.def-100)*.0018;
  p+=({perfect:.16,good:.07,okay:0,bad:-.14})[timingQ]||0;
  p+=({perfect:-.12,good:-.06,okay:0,bad:.06})[contestQ]||0;
  if(defKey==='block')p-=.04;
  p-=fat*.004;
  return clamp(p,.04,.9);
}
function doShot1(who,key,defKey,timingQ,contestQ){
  const off=who==='me'?0:1; const shooter=off===0?S.lineup[0]:S.opp[0]; const defender=off===0?S.opp[0]:S.lineup[0];
  const shot=SHOTS[key]||SHOTS.pullup2;
  if(defKey==='block'){ const bc=clamp(.03+(defender.r.block-70)*.0018,.02,.18); if(Math.random()<bc){ animateBlock1(off,shooter,defender); return; } }
  const chance=shotChance(shooter,defender,shot,defKey,timingQ,contestQ); const made=Math.random()<chance;
  const fouled=Math.random()<clamp((defKey==='contest'||defKey==='block'?.08:.03)+(shooter.r.strength-100)*.001,.01,.2);
  shotSeq1(off,shooter,defender,shot,made,fouled,chance);
}
function shotSeq1(off,shooter,defender,shot,made,fouled,chance){
  S.busy=true;
  const sU=$('#u'+off+'-0'); const dU=$('#u'+(1-off)+'-0');
  if(sU)sU.classList.add('shooting'); if(dU)dU.classList.add('jumping');
  const from=unitPos(off,0); const hoop={x:50,y:9};
  el.arcPath.setAttribute('d',`M ${from.x} ${from.y} Q 50 ${Math.min(from.y,28)-16} 50 9`); el.arcPath.style.opacity='1';
  logLine(`<b>${shooter.name}</b> ${shot.name} · ${Math.round(chance*100)}%`);
  lower({phase:'终结',out:'出手',desc:`${shooter.name}：${shot.name}`,chips:[`对位：${defender.name}`,`${Math.round(chance*100)}%`],edge:''});
  ballTo(from,hoop,13,760,()=>{
    if(made){ el.hoop.style.filter='drop-shadow(0 0 12px #2ee08a)'; floater('进！',50,18); } else { el.hoop.style.filter='drop-shadow(0 0 10px #ff5d5d)'; floater('铁！',50,18); }
    setTimeout(()=>{ el.hoop.style.filter=''; el.arcPath.style.opacity='0'; if(sU)sU.classList.remove('shooting'); if(dU)dU.classList.remove('jumping'); resolveShotResult1(off,shooter,shot,made,fouled); },made?450:280);
  });
}
function resolveShotResult1(off,shooter,shot,made,fouled){
  const st=S.stats[off][0];
  if(made){ S.scores[off]+=shot.type; st.pts+=shot.type; st.fgm++; st.fga++;
    if(fouled){ lower({phase:'犯规',out:`进球算 +${shot.type}`,desc:`${shooter.name} 被犯规仍命中；1v1 重新发球`,chips:['无罚球','重新发球'],edge:'1v1 规则'}); logLine(`<b>${shooter.name}</b> +${shot.type} · 重新发球`); setTimeout(()=>startPossession(off),1100); }
    else { lower({phase:'得分',out:`${shooter.name} +${shot.type}`,desc:'换发球',chips:[`比分 ${S.scores[0]} : ${S.scores[1]}`],edge:'得分'}); setTimeout(()=>startPossession(1-off),1000); }
  } else { st.fga++;
    if(fouled){ lower({phase:'犯规',out:'犯规 · 重新发球',desc:`${shooter.name} 被犯规，1v1 无罚球`,chips:['无罚球','重新发球'],edge:'1v1 规则'}); setTimeout(()=>startPossession(off),1000); }
    else { const reb=Math.random()<.35?off:1-off; logLine(`<b>${shooter.name}</b> 打铁 · ${reb===0?'你':'AI'} 保护篮板`); lower({phase:'篮板',out:`${reb===0?'你':'AI'} 篮板`,desc:'球权转换',chips:[`比分 ${S.scores[0]} : ${S.scores[1]}`],edge:'防守篮板'}); setTimeout(()=>startPossession(reb),950); }
  }
}
function animateBlock1(off,shooter,defender){ S.busy=true; S.stats[1-off][0].blk++; lower({phase:'防守',out:`${defender.name} 盖帽！`,desc:'球权转换',chips:['盖帽'],edge:'防守成功'}); logLine(`<b>${defender.name}</b> 盖掉 ${shooter.name}`); setTimeout(()=>startPossession(1-off),1000); }
function animateSteal1(off){ S.busy=true; const d=off===0?S.opp[0]:S.lineup[0]; S.stats[1-off][0].stl++; lower({phase:'防守',out:`${d.name} 抢断！`,desc:'球权转换',chips:['抢断'],edge:'转换'}); logLine(`<b>${d.name}</b> 把球断掉`); setTimeout(()=>startPossession(1-off),1000); }
function animateCharge(off){ S.busy=true; const d=off===0?S.opp[0]:S.lineup[0]; lower({phase:'进攻犯规',out:'带球撞人',desc:`${d.name} 站住位置`,chips:['球权转换'],edge:'失误'}); logLine(`<b>${d.name}</b> 造成进攻犯规`); setTimeout(()=>startPossession(1-off),1000); }
function animateOOB(off){ S.busy=true; lower({phase:'出界',out:'球出界',desc:'底线逼太紧，球权转换',chips:['失误'],edge:'出界'}); logLine('球出边线，球权转换'); setTimeout(()=>startPossession(1-off),950); }
function fouledCheck1(off){ S.busy=true; const shooter=off===0?S.lineup[0]:S.opp[0]; lower({phase:'犯规',out:'犯规 · 重新发球',desc:`${shooter.name} 方重新发球（1v1 无罚球）`,chips:['无罚球','重新发球'],edge:'check ball'}); logLine(`<b>${shooter.name}</b> 被犯规，重新发球`); setTimeout(()=>startPossession(off),1000); }

function doShot3(who,key,defKey,timingQ,contestQ){
  const off=who==='me'?0:1; const team=off;
  const shooter=team===0?S.lineup[S.handler]:S.opp[S.handler];
  const dRoles=team===0?assignRoles(S.opp):S.roles;
  let defender=S.open?dRoles[S.open.role]:null; if(!defender)defender=dRoles.guard;
  S.open=null; if(el.units.children.length)refreshUnits();
  const shotKey=S.finishKind==='three'?'three':S.finishKind==='post'?'hook':S.finishKind==='rim'?'layup':'pullup2';
  const shot=SHOTS[shotKey]||SHOTS.pullup2;
  if(defKey==='block'){ const bc=clamp(.03+(defender.r.block-70)*.0018,.02,.18); if(Math.random()<bc){ animateBlock3(off,shooter,defender); return; } }
  const chance=shotChance(shooter,defender,shot,defKey,timingQ,contestQ); const made=Math.random()<chance;
  const fouled=Math.random()<clamp(.05+(shooter.r.strength-100)*.001+(S.fouls[1-team]>=5?.04:0),.01,.24);
  shotSeq3(off,shooter,defender,shot,made,fouled,chance);
}
function shotSeq3(off,shooter,defender,shot,made,fouled,chance){
  S.busy=true;
  const sIdx=unitIndexOf(off,shooter); const sU=$('#u'+off+'-'+sIdx);
  const dIdx=unitIndexOf(1-off,defender); const dU=$('#u'+(1-off)+'-'+dIdx);
  if(sU)sU.classList.add('shooting'); if(dU)dU.classList.add('jumping');
  const crash=[{x:42,y:30},{x:58,y:30},{x:50,y:24}];
  for(let i=0;i<3;i++)if(i!==sIdx)moveUnit(off,i,crash[i],0);
  const box=[{x:37,y:34},{x:63,y:34},{x:50,y:30}];
  for(let i=0;i<3;i++)if(i!==dIdx)moveUnit(1-off,i,box[i],0);
  const from=unitPos(off,sIdx); const hoop={x:50,y:9};
  el.arcPath.setAttribute('d',`M ${from.x} ${from.y} Q 50 ${Math.min(from.y,28)-16} 50 9`); el.arcPath.style.opacity='1';
  logLine(`<b>${shooter.name}</b> ${shot.name} · ${Math.round(chance*100)}%`);
  lower({phase:'终结',out:'出手',desc:`${shooter.name}：${shot.name} · ${defender.name} 扑防`,chips:[`${Math.round(chance*100)}%`,`${kindLabel(S.finishKind)}`],edge:''});
  ballTo(from,hoop,13,760,()=>{
    if(made){ el.hoop.style.filter='drop-shadow(0 0 12px #2ee08a)'; floater('进！',50,18); } else { el.hoop.style.filter='drop-shadow(0 0 10px #ff5d5d)'; floater('铁！',50,18); }
    setTimeout(()=>{ el.hoop.style.filter=''; el.arcPath.style.opacity='0'; if(sU)sU.classList.remove('shooting'); if(dU)dU.classList.remove('jumping'); resolveShotResult3(off,shooter,defender,shot,made,fouled); },made?430:270);
  });
}
function resolveShotResult3(off,shooter,defender,shot,made,fouled){
  const team=off; const si=unitIndexOf(team,shooter); const sst=S.stats[team][si];
  if(made){
    S.scores[team]+=shot.type; if(sst){sst.pts+=shot.type;sst.fgm++;sst.fga++;}
    if(fouled){ logLine(`<b>${shooter.name}</b> 2+1！`); startFreeThrows(shooter,team,1,true); }
    else { lower({phase:'得分',out:`${shooter.name} +${shot.type}`,desc:'交换球权',chips:[`比分 ${S.scores[0]} : ${S.scores[1]}`],edge:'得分'}); setTimeout(()=>startPossession(1-team),950); }
  } else {
    if(sst)sst.fga++;
    if(fouled){ startFreeThrows(shooter,team,shot.type===3?3:2,false); return; }
    rebound3(team);
  }
}
function rebound3(missTeam){
  const all=[];
  for(let t=0;t<2;t++){ const cards=t===0?S.lineup:S.opp; cards.forEach(c=>{ all.push({team:t,card:c,idx:unitIndexOf(t,c)}); }); }
  let best=null,bs=-1;
  all.forEach(o=>{ let sc=o.card.r.height*.06+o.card.r.rebound*.03+(o.team===1-missTeam?.3:0)+Math.random()*.5; if(sc>bs){bs=sc;best=o;} });
  if(!best)best={team:1-missTeam,card:S.opp[0],idx:0};
  const st=S.stats[best.team][best.idx]; if(st)st.reb++;
  const pos=unitPos(best.team,best.idx); const from={x:50,y:20};
  lower({phase:'篮板',out:`${best.card.name} 篮板`,desc:`${best.team===0?'你':'AI'} 保护篮板`,chips:['篮板'],edge:''});
  logLine(`<b>${best.card.name}</b> 抢下篮板`);
  ballTo(from,{x:pos.x,y:pos.y-3},3,420,()=>{
    if(best.team===missTeam&&Math.random()<.45)putback3(missTeam,best);
    else setTimeout(()=>startPossession(best.team),650);
  });
}
function putback3(team,reb){
  const card=reb.card, idx=reb.idx; const made=Math.random()<clamp(.45+(card.r.inside-100)*.003,.2,.75);
  if(made){ S.scores[team]+=2; const st=S.stats[team][idx]; if(st){st.pts+=2;st.fgm++;st.fga++;} }
  floater(made?'补篮进！':'补篮不中',unitPos(team,idx).x,unitPos(team,idx).y-12);
  logLine(`<b>${card.name}</b> ${made?'补篮命中 +2':'补篮不中'}`);
  lower({phase:'二次进攻',out:made?'补篮命中 +2':'补篮不中',desc:`${card.name} 冲下前场篮板`,chips:[made?'+2':'0'],edge:''});
  setTimeout(()=>startPossession(made?1-team:team),900);
}
function animateBlock3(off,shooter,defender){ S.busy=true; const dIdx=unitIndexOf(1-off,defender); const st=S.stats[1-off][dIdx]; if(st)st.blk++; lower({phase:'防守',out:`${defender.name} 盖帽！`,desc:'球权转换',chips:['盖帽'],edge:'防守成功'}); logLine(`<b>${defender.name}</b> 盖掉 ${shooter.name}`); setTimeout(()=>startPossession(1-off),950); }

function startFreeThrows(shooter,team,total,andOne){ S.ft={shooter,team,total,left:total,made:0,andOne}; S.busy=true; S.fouls[1-team]++; logLine(`<b>${shooter.name}</b> 获得 ${total} 次罚球`); lower({phase:'罚球',out:'罚球',desc:`${shooter.name} · ${total} 罚`,chips:[`罚球 ${shooter.r.ft}`],edge:andOne?'2+1':'犯规'}); setTimeout(()=>nextFT(),650); }
function nextFT(){
  const ft=S.ft; if(!ft||ft.left<=0){ endFT(); return; }
  const done=(q)=>{
    const chance=clamp(.5+(ft.shooter.r.ft-70)*.004+({perfect:.22,good:.08,okay:0,bad:-.22})[q]||0,.15,.98);
    const made=Math.random()<chance; const st=S.stats[ft.team][unitIndexOf(ft.team,ft.shooter)];
    if(st){st.fta++; if(made){st.ftm++;st.pts++;}} if(made){S.scores[ft.team]++;ft.made++;}
    logLine(`<b>${ft.shooter.name}</b> 罚球 ${made?'命中':'不中'}`);
    lower({phase:'罚球',out:made?'罚球命中':'罚球不中',desc:`${ft.shooter.name} · ${ft.made}/${ft.total}`,chips:[`${Math.round(chance*100)}%`],edge:''});
    ft.left--; setTimeout(()=>{ if(ft.left>0)nextFT(); else endFT(); },750);
  };
  if(ft.team===1){ setTimeout(()=>done(autoTiming(S.aiSkill)),450); }
  else openTiming('ft',(q)=>done(q));
}
function endFT(){ const ft=S.ft; S.ft=null; if(!ft){ S.busy=false; startPossession(1-S.offense); return; } const next=ft.made===ft.total?1-ft.team:ft.team; setTimeout(()=>startPossession(next),550); }

let tm=null;
function openTiming(kind,cb){
  S._tcb=cb; tm={pos:0,dir:1,speed:kind==='ft'?.95:1.05,active:true,ignoreUntil:performance.now()+280,last:0,auto:0};
  el.timing.hidden=false;
  el.tTitle.textContent=kind==='ft'?'罚球出手':kind==='contest'?'干扰出手':'你的出手';
  el.tHint.textContent=kind==='ft'?'光标进绿区点击/空格；罚球数值影响命中。':'光标进绿区点击/空格停下，越靠中心越准。';
  el.tCursor.style.left='0%'; tm.auto=setTimeout(()=>stopTiming(true),6000); requestAnimationFrame(tmLoop);
}
function tmLoop(t){ if(!tm||!tm.active)return; if(!tm.last)tm.last=t; const dt=Math.min(.05,(t-tm.last)/1000); tm.last=t; tm.pos+=tm.dir*tm.speed*dt; if(tm.pos>=1){tm.pos=1;tm.dir=-1;} if(tm.pos<=0){tm.pos=0;tm.dir=1;} el.tCursor.style.left=(tm.pos*100)+'%'; requestAnimationFrame(tmLoop); }
function stopTiming(auto){ if(!tm||!tm.active)return; if(!auto&&performance.now()<tm.ignoreUntil)return; tm.active=false; clearTimeout(tm.auto); const q=auto?'okay':quality(tm.pos); const cb=S._tcb; tm=null; el.timing.hidden=true; cb(q,autoTiming(S.aiSkill)); }
function quality(pos){ const d=Math.abs(pos-.5); if(d<=.035)return 'perfect'; if(d<=.08)return 'good'; if(d<=.14)return 'okay'; return 'bad'; }
function autoTiming(skill){ const r=Math.random(); if(r<.15*skill)return 'perfect'; if(r<.15*skill+.45*skill)return 'good'; if(r<.15*skill+.45*skill+.25)return 'okay'; return 'bad'; }
el.tStop.addEventListener('click',e=>{e.stopPropagation();stopTiming(false);});
el.timing.addEventListener('pointerdown',()=>stopTiming(false));
document.addEventListener('keydown',e=>{ if((e.code==='Space'||e.key===' ')&&tm&&tm.active){e.preventDefault();stopTiming(false);} });

function aiActionSetup(){ const roles=assignRoles(S.opp); return {kind:'play',key:pick({pnr:.24+(roles.big.r.strength-90)*.003,offscreen:.18+(roles.wing.r.three-90)*.005,iso:.18+(roles.guard.r.handle-90)*.004,post:.14+(roles.big.r.strength-90)*.004,dho:.14+(roles.wing.r.three-90)*.003})}; }
function aiActionDuel(){
  if(S.mode==='1v1'){ if(S.state==='open'&&Math.random()<.45)return {kind:'shot',key:'shoot'}; return {kind:'move',key:pick({crossover:.24,drive:.24,jab:.14,pullup:.14,stepback:.12,post:.08,reset:.04})}; }
  if(S.state==='open'&&Math.random()<.5)return {kind:'shot',key:'shoot'};
  if(S.open&&S.open.open>1.2&&Math.random()<.4)return {kind:'move',key:'pass'};
  return {kind:'move',key:pick({drive:.26,pullup:.2,stepback:.16,post:.14,pass:.18,reset:.06})};
}
function aiDefense(){ if(S.mode==='3v3'&&S.phase==='setup')return {kind:'pdef',key:pick({switch:.22,drop:.24,hedge:.2,zone:.18,trap:.16})}; return {kind:'def',key:pick({press:.24,sag:.22,reach:.14,crowd:.14,contest:.1,help:.06,steal:.05,charge:.03,block:.02})}; }

let lastT=0;
function clockLoop(t){
  if(!lastT)lastT=t; const dt=Math.min(.1,(t-lastT)/1000); lastT=t;
  if(S.screen==='game'&&!S.over&&!S.busy&&el.timing.hidden){
    S.clock=Math.max(0,S.clock-dt); el.gameClock.textContent=S.clock.toFixed(1); el.mhClock.textContent=S.clock.toFixed(1); el.mhClockBar.style.width=clamp(S.clock/20*100,0,100)+'%';
    if(S.clock<=0&&!S.busy)violation();
  }
  requestAnimationFrame(clockLoop);
}
function violation(){ if(S.busy||S.over)return; S.busy=true; lower({phase:'违例',out:'20 秒违例',desc:'进攻时间用尽，交换球权',chips:['失误'],edge:''}); logLine('20 秒进攻违例'); setTimeout(()=>startPossession(1-S.offense),900); }

function checkOver(){ const [a,b]=S.scores,t=MODES[S.mode].target; return (a>=t&&a-b>=2)||(b>=t&&b-a>=2); }
function endGame(){
  S.over=true; S.busy=true; const win=S.scores[0]>S.scores[1];
  el.overTitle.textContent=win?'你赢了':'AI 赢了';
  el.overSub.textContent=`${S.scores[0]} : ${S.scores[1]} · ${MODES[S.mode].name} · ${ {easy:'简单',normal:'普通',hard:'困难'}[S.diff] }`;
  const all=[];
  for(let t=0;t<2;t++){ const cards=t===0?S.lineup:S.opp; cards.forEach((c,i)=>{ const idx=unitIndexOf(t,c); all.push({t,c,st:S.stats[t][idx]||blankStats()}); }); }
  all.sort((x,y)=>(y.st.pts*1.2+y.st.reb+y.st.ast*.7+y.st.stl+y.st.blk*1.5)-(x.st.pts*1.2+x.st.reb+x.st.ast*.7+x.st.stl+x.st.blk*1.5));
  const mvp=all[0];
  el.mvpBox.innerHTML=mvp?`${mvp.c.img?`<img src="${mvp.c.img}" alt="${mvp.c.name}">`:'<div style="width:34px;height:42px;display:flex;align-items:center;justify-content:center">?</div>'}<div><b>MVP · ${mvp.c.name}</b><br><span>${mvp.st.pts} 分 · ${mvp.st.reb} 板 · ${mvp.st.stl} 断 · ${mvp.st.blk} 帽</span></div>`:'';
  el.boxScore.innerHTML=`<tr><th></th><th>你</th><th>AI</th></tr>`+
    [['pts','得分'],['fgm','命中'],['tpm','三分'],['ftm','罚球'],['reb','篮板'],['ast','助攻'],['stl','抢断'],['blk','盖帽']].map(([k,n])=>{
      const sum=t=>S.stats[t].reduce((s,x)=>s+(x[k]||0),0);
      return `<tr><td>${n}</td><td>${sum(0)}</td><td>${sum(1)}</td></tr>`;
    }).join('');
  setTimeout(()=>{ el.over.classList.add('on'); show('over'); },1200);
}
el.rematch.addEventListener('click',()=>startGame());
el.toDraft.addEventListener('click',()=>{ show('home'); renderHome(); });
el.timeoutBtn.addEventListener('click',()=>{ if(S.timeoutUsed||S.busy||S.over)return; S.timeoutUsed=true; S.stamina[0]=Math.min(100,S.stamina[0]+30); logLine('暂停 · 体力 +30'); updateAll(); });
el.quitBtn.addEventListener('click',()=>{ if(confirm('退出比赛？'))location.reload(); });

renderHome();
const demo=new URLSearchParams(location.search).get('demo');
if(demo){
  S.mode=demo.includes('1v1')||demo.startsWith('1')?'1v1':'3v3';
  S.selected=S.mode==='1v1'?['lvh']:['lvh','yjl','xqz'];
  S.lineup=S.selected.map(id=>CARDS.find(c=>c.id===id));
  if(demo.includes('home')){ renderHome(); }
  else if(demo.includes('select')){ S.selected=[]; S.lineup=[]; openSelect(); }
  else {
    if(demo.includes('select'))openSelect(); else startGame();
    if(demo.includes('auto')){
      setTimeout(()=>{ const iv=setInterval(()=>{ if(S.screen!=='game'||S.over){clearInterval(iv);return;} if(tm&&tm.active){ tm.pos=.5; stopTiming(false); return; } if(!el.timing.hidden)return; if(S.busy)return; const b=el.tacArea.querySelector('button'); if(b)b.click(); },1200); },500);
    }
  }
}
})();
