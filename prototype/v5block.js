function rangePct(card,type){
  if(type==='off') return clamp(5+(card.r.speed-70)*.10,4,14);
  if(type==='def') return clamp(5+(card.r.def-70)*.09+(card.r.speed-70)*.05,4,14);
  return clamp(8+(card.r.handle-80)*.12+(card.r.speed-80)*.08,7,18);
}
function hideRange(){ if(el.rangeRing) el.rangeRing.hidden=true; }
function showRange(team,idx,range){
  const p=unitPos(team,idx); const rect=el.court.getBoundingClientRect();
  const w=rect.width*range/100*2;
  el.rangeRing.style.width=w+'px'; el.rangeRing.style.height=w+'px';
  el.rangeRing.style.left=p.x+'%'; el.rangeRing.style.top=p.y+'%'; el.rangeRing.hidden=false;
}
function shotPlayer(){ return S.mode==='1v1'?S.lineup[0]:(S.lineup[S.handler]||S.lineup[0]); }
function handlerPos(){ return unitPos(0,unitIndexOf(0,shotPlayer())); }
function handlerDist(){ const p=handlerPos(); return Math.hypot(p.x-50,(p.y-9)*1.45); }
function onBallDefender(){
  if(S.mode==='1v1') return S.opp[0];
  const h=shotPlayer(); const roles=assignRoles(S.opp); const own=S.roles;
  const role=Object.keys(own).find(k=>own[k]===h)||'guard';
  return roles[role]||roles.guard;
}
function setupDraggable(kind){
  el.units.querySelectorAll('.unit').forEach(u=>u.classList.remove('draggable'));
  if(S.busy||S.over)return;
  let idx=-1, type=kind, card=null;
  if(kind==='me'&&S.offense===0){ card=S.mode==='1v1'?S.lineup[0]:S.lineup[S.handler]; idx=unitIndexOf(0,card); }
  else if(kind==='def'&&S.offense===1){
    const hCard=S.mode==='1v1'?S.opp[0]:S.opp[S.handler];
    const aroles=assignRoles(S.opp); const role=Object.keys(aroles).find(k=>aroles[k]===hCard)||'guard';
    card=S.roles[role]||S.lineup[0]; idx=unitIndexOf(0,card);
  }
  if(idx<0)return;
  const u=$('#u0-'+idx); if(!u)return;
  u.classList.add('draggable');
  S.dragTarget={team:0,idx,type,card};
  u.addEventListener('pointerdown',startDrag);
}
function startDrag(e){
  if(S.busy||S.over||!S.dragTarget)return;
  e.preventDefault();
  const t=S.dragTarget; const u=$('#u'+t.team+'-'+t.idx); if(!u)return;
  const rect=el.court.getBoundingClientRect();
  const range=rangePct(t.card,t.type);
  S.drag={team:t.team,idx:t.idx,type:t.type,start:unitPos(t.team,t.idx),range,rect,active:true,moved:0};
  showRange(t.team,t.idx,range); u.classList.add('dragging');
  if(u.setPointerCapture) u.setPointerCapture(e.pointerId);
  document.addEventListener('pointermove',dragMove);
  document.addEventListener('pointerup',endDragOnce,{once:true});
}
function dragMove(e){
  if(!S.drag||!S.drag.active)return;
  const r=S.drag.rect; const x=(e.clientX-r.left)/r.width*100; const y=(e.clientY-r.top)/r.height*100;
  let dx=(x-S.drag.start.x)*r.width/100, dy=(y-S.drag.start.y)*r.height/100;
  const len=Math.hypot(dx,dy), max=r.width*S.drag.range/100;
  if(len>max){ dx*=max/len; dy*=max/len; }
  const nx=S.drag.start.x+dx/r.width*100, ny=S.drag.start.y+dy/r.height*100;
  const u=$('#u'+S.drag.team+'-'+S.drag.idx); if(u){u.style.left=nx+'%';u.style.top=ny+'%';}
  if(S.drag.team===S.offense){ setBall(nx,ny-3); }
  S.drag.moved=Math.min(len,max)/r.width*100;
  updateShotCards();
}
function endDragOnce(){ endDrag(); document.removeEventListener('pointermove',dragMove); }
function endDrag(){
  if(!S.drag)return;
  S.drag.active=false;
  const u=$('#u'+S.drag.team+'-'+S.drag.idx); if(u)u.classList.remove('dragging');
  hideRange(); updateShotCards();
  if(S.drag.moved>0.3) floater('移动 '+S.drag.moved.toFixed(0)+'%',S.drag.start.x,S.drag.start.y-12);
  S.drag=null;
}
function offCommands(team){
  if(S.mode!=='3v3')return '';
  const isOff=team===0;
  const handlerIdx=unitIndexOf(0,S.lineup[S.handler]);
  const cmds=[];
  if(isOff){
    const targets=[{k:'cut',n:'空切',x:50,y:34},{k:'corner',n:'底角',x:10,y:52},{k:'pop',n:'外弹',x:50,y:44},{k:'screen',n:'掩护',x:50,y:60}];
    S.lineup.forEach((c,i)=>{
      if(i===handlerIdx)return;
      const range=rangePct(c,'off'); const cur=unitPos(0,i);
      targets.forEach(t=>{
        const dist=Math.hypot(cur.x-t.x,(cur.y-t.y)*1.3);
        const ok=dist<=range*1.3;
        cmds.push(`<button class="cmd ${ok?'':'disabled'}" data-off="${i}:${t.k}" data-x="${t.x}" data-y="${t.y}">${c.name} · ${t.n}<small>${ok?'可执行':'超出无球范围'}</small></button>`);
      });
    });
  } else {
    const targets=[{k:'help',n:'协防',x:50,y:40},{k:'box',n:'卡位',x:50,y:32},{k:'switch',n:'换防',x:70,y:40}];
    S.lineup.forEach((c,i)=>{
      const range=rangePct(c,'def'); const cur=unitPos(0,i);
      targets.forEach(t=>{
        const dist=Math.hypot(cur.x-t.x,(cur.y-t.y)*1.3);
        const ok=dist<=range*1.3;
        cmds.push(`<button class="cmd ${ok?'':'disabled'}" data-off="${i}:${t.k}" data-x="${t.x}" data-y="${t.y}">${c.name} · ${t.n}<small>${ok?'可执行':'超出防守范围'}</small></button>`);
      });
    });
  }
  return `<div class="tac-group">无球指令（不能拖动，只能下指令）</div><div class="cmd-row">${cmds.join('')}</div>`;
}
function bindOff(){ el.tacArea.querySelectorAll('[data-off]').forEach(b=>b.addEventListener('click',()=>{ const [idx,k]=b.dataset.off.split(':'); playerPick('off',{idx:Number(idx),k,x:Number(b.dataset.x),y:Number(b.dataset.y)}); })); }
function updateShotCards(){
  if(S.offense!==0)return;
  el.tacArea.querySelectorAll('[data-shot]').forEach(b=>{
    const k=b.dataset.shot; const s=SHOTS[k]; if(!s)return;
    const pct=Math.round(preShotChance(s)*100); const small=b.querySelector('small'); if(small) small.textContent=`${s.type}分 · ${pct}%`;
  });
}
function shotOptions(){
  const d=handlerDist();
  if(d>37)return ['three'];
  if(d<15)return ['layup','dunk','eurostep','hook'];
  if(d<24)return ['layup','floater','pullup2','hook'];
  return ['pullup2','fadeaway','floater'];
}
function preShotChance(s){
  const c=shotPlayer(); const p=handlerPos(); const d=handlerDist(); const fat=fatigue(c);
  const dmod=d>37?-.05:d<15?.07:d<24?.03:0;
  const def=onBallDefender(); const dp=unitPos(1,unitIndexOf(1,def));
  const sep=Math.hypot(p.x-dp.x,(p.y-dp.y)*1.45);
  const open=sep>13?.06:sep>8?.02:-.03;
  return clamp(s.base+((c.r[s.stat]-100)*.0032)+S.edge*.03-fat*.004+dmod+open,.05,.85);
}
function showTactics(){
  if(S.over)return;
  S.busy=false; S.playerPick=null; S.aiPick=null; hideRange(); el.waiting.hidden=true; el.lower.classList.remove('show');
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
    el.tacHint.textContent='你的进攻 · 拖动持球人，再下决策';
    el.tacRight.textContent='持球移动 '+rangePct(shotPlayer(),'handler').toFixed(0)+'%';
    const shots=shotOptions().map(k=>{const s=SHOTS[k];return tcard(s.name,s.icon,`${s.type}分 · ${Math.round(preShotChance(s)*100)}%`,`${s.type}分`,`data-shot="${k}"`,'shot');}).join('');
    const moves=Object.entries(MOVES).map(([k,a])=>tcard(a.name,a.icon,statName(a.stat),'-'+a.cost,`data-move="${k}"`)).join('');
    el.tacArea.innerHTML=tacGroup('出手',shots)+tacGroup('动作',moves)+offCommands(0);
    bindTac('[data-shot]','shot'); bindTac('[data-move]','move'); bindOff();
    setupDraggable('me');
  } else {
    S.aiPick=aiActionDuel();
    el.tacHint.textContent='AI 进攻 · 拖动防守人，再选防守';
    el.tacRight.textContent='防守移动 '+rangePct(onBallDefender(),'def').toFixed(0)+'%';
    const defs=Object.entries(DEFS).map(([k,a])=>tcard(a.name,a.icon,'风险 '+Math.round(a.risk*100)+'%','',`data-def="${k}"`,'def')).join('');
    el.tacArea.innerHTML=tacGroup('防守',defs)+offCommands(1);
    bindTac('[data-def]','def'); bindOff();
    setupDraggable('def');
  }
}
function tcard(name,icon,meta,cost,attr,cls=''){ return `<button class="tcard ${cls}" ${attr}><span class="cost">${cost||''}</span><span class="ti">${icon}</span><b>${name}</b><small>${meta||''}</small></button>`; }
function tacGroup(label,inner){ return `<div class="tac-group">${label}</div><div class="tac-grid">${inner}</div>`; }
function bindTac(sel,kind){ el.tacArea.querySelectorAll(sel).forEach(b=>b.addEventListener('click',()=>{ const key=b.dataset.play||b.dataset.pdef||b.dataset.shot||b.dataset.move||b.dataset.def; playerPick(kind,key); })); }
function playerPick(kind,key){
  if(S.busy||S.over)return;
  if(kind==='off'){
    const {idx,k,x,y}=key; const c=S.lineup[idx]; const range=rangePct(c,'off'); const cur=unitPos(0,idx);
    const dist=Math.hypot(cur.x-x,(cur.y-y)*1.3); if(dist>range*1.3)return;
    moveUnit(0,idx,{x,y});
    const du=$('#u0-'+idx); if(du){du.insertAdjacentHTML('beforeend',`<span class="act">${{cut:'CUT',corner:'CORNER',pop:'POP',screen:'SCREEN',help:'HELP',box:'BOX',switch:'SWITCH'}[k]||k}</span>`);setTimeout(()=>du.querySelectorAll('.act').forEach(el=>el.remove()),1500);}
    floater({cut:'空切',corner:'底角',pop:'外弹',screen:'掩护',help:'协防',box:'卡位',switch:'换防'}[k]||k,x,y-8);
    updateAll(); showTactics(); return;
  }
  S.busy=true; S.playerPick={kind,key}; S.moves++;
  S.stamina[S.offense]=Math.max(0,S.stamina[S.offense]-(kind==='move'?6:kind==='shot'?4:kind==='pass'?4:3));
  S.stamina[1-S.offense]=Math.max(0,S.stamina[1-S.offense]-2);
  updateAll();
  el.tacArea.innerHTML=''; el.tacHint.textContent='执行中…'; el.tacRight.textContent='';
  el.waiting.hidden=false;
  setTimeout(()=>{ el.waiting.hidden=true; resolvePick(); },rnd(520,900));
}
