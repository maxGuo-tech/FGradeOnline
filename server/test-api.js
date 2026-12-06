'use strict';
/* 后端 API 自测（Node 原生 fetch） */
const BASE = process.env.BASE || 'http://127.0.0.1:8080';
let pass = 0, fail = 0;
function ok(c, l, e) { if (c) { pass++; console.log('OK   ' + l + (e ? '  ' + e : '')); } else { fail++; console.log('FAIL ' + l + (e ? '  ' + e : '')); } }

function jar() {
  const store = new Map();
  return {
    apply(res) {
      const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
      for (const c of sc) {
        const pair = c.split(';')[0];
        const i = pair.indexOf('=');
        const k = pair.slice(0, i), v = pair.slice(i + 1);
        if (v === '' || /Max-Age=0/i.test(c)) store.delete(k); else store.set(k, v);
      }
    },
    header() { return [...store.entries()].map(([k, v]) => k + '=' + v).join('; '); }
  };
}
async function req(path, opts = {}, j) {
  const headers = Object.assign({}, opts.headers || {});
  if (j && j.header()) headers.Cookie = j.header();
  const res = await fetch(BASE + path, { ...opts, headers, redirect: 'manual' });
  if (j) j.apply(res);
  return res;
}

(async () => {
  const phone = '139' + String(Date.now()).slice(-8);
  const j = jar();

  console.log('=== 1. 注册 ===');
  let r = await req('/auth/register', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ phone, password: 'abc123456', nickname: '巅峰玩家一' })
  }, j);
  ok(r.status === 200, '注册返回 JSON 200', 'got ' + r.status);
  let reg = await r.json();
  ok(reg.ok === true && reg.user && reg.user.uid, '返回用户信息', reg.user && reg.user.uid);
  ok(reg.redirect === '/onboarding', '首次注册指向引导页', reg.redirect);
  ok(reg.user.needsProfile === true, '需要补资料');
  ok(reg.user.phone === phone.slice(0, 3) + '****' + phone.slice(-4), '手机号掩码', reg.user.phone);

  console.log('=== 2. 未设队伍名时进不了游戏 ===');
  r = await req('/', {}, j);
  ok(r.status === 302 && r.headers.get('location') === '/onboarding', '根路径跳引导页', r.headers.get('location'));
  r = await req('/onboarding', {}, j);
  ok(r.status === 200, '引导页可访问');

  console.log('=== 3. 设置队伍名 ===');
  r = await req('/api/profile', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ team: '巅峰火箭队', nickname: '篮球老炮' })
  }, j);
  let prof = await r.json();
  ok(r.status === 200 && prof.team === '巅峰火箭队', '队伍名已保存', prof.team);
  ok(prof.nickname === '篮球老炮', '昵称已保存', prof.nickname);
  ok(prof.needsProfile === false, '资料已完整');

  r = await req('/', {}, j);
  ok(r.status === 200, '现在能进游戏了');

  console.log('=== 4. 队伍名过短被拒 ===');
  r = await req('/api/profile', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ team: 'x' }) }, j);
  ok(r.status === 400, '1 个字被拒', 'got ' + r.status);

  console.log('=== 5. 存档 ===');
  r = await req('/api/save', {}, j);
  ok(r.status === 404, '新号无存档');
  const save = { version: 2, currencies: { check: 500, fund: 1000, honor: 0, crystal: 0 }, cards: { a: { copies: 2 } }, note: '中文存档' };
  r = await req('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(save) }, j);
  ok(r.status === 200, '写入存档');
  r = await req('/api/save', {}, j);
  const got = await r.json();
  ok(got.note === '中文存档', '中文往返正确', got.note);
  r = await req('/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: '{"a":1}' }, j);
  ok(r.status === 400, '非法存档被拒');

  console.log('=== 6. 登录 / 重复注册 ===');
  const j2 = jar();
  r = await req('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ phone, password: 'abc123456' }) }, j2);
  ok(r.status === 200, '登录成功');
  let lg = await r.json();
  ok(lg.redirect === '/', '已有队伍名直接进游戏', lg.redirect);
  r = await req('/api/save', {}, j2);
  ok(r.status === 200, '新会话读到同一份存档');

  r = await req('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ phone, password: 'abc123456' }) });
  ok(r.status === 409, '同号重复注册 409', 'got ' + r.status);
  r = await req('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ phone, password: 'wrongpass' }) });
  ok(r.status === 401, '错误密码 401', 'got ' + r.status);

  console.log('=== 7. 改密码 ===');
  r = await req('/auth/password', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ oldPassword: 'abc123456', newPassword: 'newpass123' }) }, j2);
  ok(r.status === 200, '改密码成功');
  r = await req('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ phone, password: 'newpass123' }) });
  ok(r.status === 200, '新密码可登录');
  r = await req('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ phone, password: 'abc123456' }) });
  ok(r.status === 401, '旧密码已失效');

  console.log('=== 8. 数据隔离 ===');
  const phone2 = '137' + String(Date.now()).slice(-8);
  const j3 = jar();
  await req('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ phone: phone2, password: 'abc123456', nickname: '乙' }) }, j3);
  r = await req('/api/save', {}, j3);
  ok(r.status === 404, 'B 账号看不到 A 的存档');
  r = await req('/api/me', {}, j3);
  let me3 = await r.json();
  ok(me3.team === '', 'B 还没设队伍名');

  console.log('=== 9. 退出 ===');
  r = await req('/auth/logout', {}, j2);
  r = await req('/api/save', {}, j2);
  ok(r.status === 401, '退出后 401');

  console.log('=== 10. 静态与安全 ===');
  r = await req('/app.js'); ok(r.status === 200, 'app.js 可访问');
  r = await req('/data.js'); ok(r.status === 200, 'data.js 可访问');
  r = await req('/../server/config.json'); ok(r.status === 403 || r.status === 404, '路径穿越被拦', 'got ' + r.status);
  r = await req('/login.html'); ok(r.status === 200, '登录页可访问');
  r = await req('/onboarding'); ok(r.status === 302, '未登录访问引导页被拦', 'got ' + r.status);

  console.log('\n通过 ' + pass + ' 项 · 失败 ' + fail + ' 项');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('EXC', e); process.exit(1); });
