'use strict';
const BASE='http://127.0.0.1:8080';
let pass=0,fail=0;
function ok(c,l,e){ if(c){pass++;console.log('OK   '+l+(e?'  '+e:''));} else {fail++;console.log('FAIL '+l+(e?'  '+e:''));} }
function jar(){const s=new Map();return{apply(r){const sc=r.headers.getSetCookie?r.headers.getSetCookie():[];for(const c of sc){const p=c.split(';')[0];const i=p.indexOf('=');const k=p.slice(0,i),v=p.slice(i+1);if(v===''||/Max-Age=0/i.test(c))s.delete(k);else s.set(k,v);}},header(){return[...s.entries()].map(([k,v])=>k+'='+v).join('; ');}};}
async function req(p,o={},j){const h=Object.assign({},o.headers||{});if(j&&j.header())h.Cookie=j.header();const r=await fetch(BASE+p,{...o,headers:h,redirect:'manual'});if(j)j.apply(r);return r;}
async function mkUser(phone,team,nick,personal,teamP){
  const j=jar();
  await req('/auth/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone,password:'abc123456',nickname:nick})},j);
  await req('/api/profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({team,nickname:nick})},j);
  await req('/api/power',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({personal,team:teamP,roster:5})},j);
  return j;
}
(async()=>{
  console.log('=== 1. 上报战力 ===');
  const jA = await mkUser('13700000001','甲队','甲玩家',30000,120000);
  const jB = await mkUser('13700000002','乙队','乙玩家',18000,200000);
  const jC = await mkUser('13700000003','丙队','丙玩家',50000,90000);
  let r = await req('/api/power',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({personal:0,team:0,roster:0})},jA);
  ok(r.status===200,'上报成功');

  console.log('=== 2. 个人榜排序 ===');
  r = await req('/api/leaderboard?kind=personal');
  const p = await r.json();
  ok(r.status===200,'个人榜 200');
  ok(p.rows.length===3,'3 支队伍',String(p.rows.length));
  ok(p.rows[0].power===50000 && p.rows[0].name==='丙队','第一是丙队 50000',p.rows[0].name+' '+p.rows[0].power);
  ok(p.rows[1].power===30000 && p.rows[2].power===18000,'降序正确');
  ok(p.rows[0].rank===1 && p.rows[1].rank===2,'rank 字段正确');

  console.log('=== 3. 团队榜排序 ===');
  r = await req('/api/leaderboard?kind=team');
  const t = await r.json();
  ok(t.rows[0].power===200000 && t.rows[0].name==='乙队','团队榜第一是乙队',t.rows[0].name+' '+t.rows[0].power);
  ok(t.rows[1].power===120000,'团队榜第二是甲队',String(t.rows[1].power));

  console.log('=== 4. 我的排名 ===');
  r = await req('/api/leaderboard?kind=personal',{},jA);
  const mine = await r.json();
  ok(mine.me && mine.me.name==='甲队','me 指向自己',mine.me?mine.me.name:'-');
  ok(mine.me.rank===2,'甲队个人榜第 2',String(mine.me.rank));
  r = await req('/api/leaderboard?kind=team',{},jA);
  const mt = await r.json();
  ok(mt.me.rank===2,'甲队团队榜第 2',String(mt.me.rank));

  console.log('=== 5. 未登录也能看榜（但没有 me） ===');
  r = await req('/api/leaderboard?kind=personal');
  const pub = await r.json();
  ok(pub.me===null,'未登录 me 为 null',String(pub.me));

  console.log('=== 6. 防刷：战力只能更高 ===');
  r = await req('/api/power',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({personal:1,team:1,roster:0})},jA);
  const after = await r.json();
  ok(after.personal===30000,'低战力上报被忽略',String(after.personal));
  ok(after.team===120000,'团队战力也保持',String(after.team));

  console.log('=== 7. 改名同步榜单 ===');
  r = await req('/api/profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({team:'甲队改名',nickname:'甲'})},jA);
  ok(r.status===200,'改名成功');
  r = await req('/api/leaderboard?kind=personal');
  const upd = await r.json();
  ok(upd.rows.some(x=>x.name==='甲队改名'),'榜单显示新队名');

  console.log('=== 8. 隔离性 ===');
  const jD = await mkUser('13700000004','丁队','丁',1,1);
  r = await req('/api/leaderboard?kind=personal');
  const all = await r.json();
  ok(all.rows.length===4,'丁队也上榜',String(all.rows.length));

  console.log('\n通过 '+pass+' 项 · 失败 '+fail+' 项');
  process.exit(fail?1:0);
})().catch(e=>{console.error('EXC',e);process.exit(1);});