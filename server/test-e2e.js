'use strict';
/* 最终全链路验收：账号 + 引导 + 云存档 + 真实排行榜 + 账号设置 + 改密码 */
const BASE = 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
function ok(c, l, e) { if (c) { pass++; console.log('OK   ' + l + (e ? '  ' + e : '')); } else { fail++; console.log('FAIL ' + l + (e ? '  ' + e : '')); } }
function jar() { const s = new Map(); return { apply(r) { const sc = r.headers.getSetCookie ? r.headers.getSetCookie() : []; for (const c of sc) { const p = c.split(';')[0]; const i = p.indexOf('='); const k = p.slice(0, i), v = p.slice(i + 1); if (v === '' || /Max-Age=0/i.test(c)) s.delete(k); else s.set(k, v); } }, header() { return [...s.entries()].map(([k, v]) => k + '=' + v).join('; '); } }; }
async function req(p, o = {}, j) { const h = Object.assign({}, o.headers || {}); if (j && j.header()) h.Cookie = j.header(); const r = await fetch(BASE + p, { ...o, headers: h, redirect: 'manual' }); if (j) j.apply(r); return r; }

(async () => {
  const phone = '138' + String(Date.now()).slice(-8);
  const j = jar();

  console.log('=== 1. 注册 → 引导 ===');
  let r = await req('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, password: 'abc123456', nickname: '验收' }) }, j);
  let reg = await r.json();
  ok(reg.ok && reg.redirect === '/onboarding', '注册后指向引导页');
  r = await req('/', {}, j);
  ok(r.status === 302 && r.headers.get('location') === '/onboarding', '未设队名进不了游戏');

  console.log('=== 2. 引导设置队伍名 ===');
  r = await req('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ team: '验收战队', nickname: '验收老兵' }) }, j);
  let prof = await r.json();
  ok(prof.team === '验收战队' && prof.nickname === '验收老兵', '队伍名+昵称已保存');
  r = await req('/', {}, j);
  ok(r.status === 200, '现在能进游戏了');

  console.log('=== 3. 云存档 ===');
  const save = { version: 2, currencies: { check: 500, fund: 1000, honor: 0, crystal: 0 }, cards: { a: { copies: 3 } }, starterIds: ['a', 'b', 'c', 'd'], recruitFree: 10 };
  r = await req('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(save) }, j);
  ok(r.status === 200, '写入存档');
  r = await req('/api/save', {}, j);
  ok((await r.json()).starterIds.length === 4, '存档往返正确');

  console.log('=== 4. 真实排行榜 ===');
  await req('/api/power', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ personal: 88888, team: 666666, roster: 8 }) }, j);
  r = await req('/api/leaderboard?kind=personal', {}, j);
  let lb = await r.json();
  ok(lb.me && lb.me.name === '验收战队', '榜单 me 是自己');
  ok(lb.me.power === 88888, '我的战力正确');
  ok(lb.rows.some(x => x.name === '验收战队'), '自己出现在榜单');

  console.log('=== 5. 账号设置（改资料 + 改密码）===');
  r = await req('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ team: '验收战队二号', nickname: '验收老兵' }) }, j);
  ok(r.status === 200, '改队名成功');
  r = await req('/api/leaderboard?kind=personal', {}, j);
  lb = await r.json();
  ok(lb.me.name === '验收战队二号', '榜单同步新队名');

  r = await req('/auth/password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ oldPassword: 'abc123456', newPassword: 'xyz987654' }) }, j);
  ok(r.status === 200, '改密码成功');
  r = await req('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, password: 'xyz987654' }) });
  ok(r.status === 200, '新密码可登录');
  r = await req('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, password: 'abc123456' }) });
  ok(r.status === 401, '旧密码失效');

  console.log('=== 6. 退出 ===');
  await req('/auth/logout', {}, j);
  r = await req('/api/save', {}, j);
  ok(r.status === 401, '退出后接口 401');

  console.log('\n通过 ' + pass + ' 项 · 失败 ' + fail + ' 项');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('EXC', e); process.exit(1); });
