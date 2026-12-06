'use strict';
/**
 * F GRADE 网页版服务端 v2
 * - 零第三方依赖（Node 内置 http / crypto / sqlite）
 * - SQLite 持久化（WAL），账号与存档都走事务
 * - 手机号 + 密码注册登录，scrypt 加盐哈希
 * - 首次登录强制设置「队伍名 / 昵称」
 * - 云存档读写
 * - 微信网页登录（有企业资质填 AppID 即启用）
 *
 * 启动：node server.js
 */

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { URL, URLSearchParams } = require('node:url');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);

let DatabaseSync;
try { ({ DatabaseSync } = require('node:sqlite')); }
catch (e) {
  console.error('需要 Node.js 22.5+ 内置的 node:sqlite，当前版本：' + process.version);
  process.exit(1);
}

/* ================================================================== 配置 */
const ROOT = __dirname;
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8')); } catch (e) { cfg = {}; }

function bool(v, dflt) {
  if (v === undefined || v === null || v === '') return dflt;
  if (v === true || v === false) return v;
  const s = String(v).toLowerCase();
  return !(s === '0' || s === 'false' || s === 'no' || s === 'off');
}

const CONFIG = {
  port: Number(process.env.PORT || cfg.port || 8080),
  host: process.env.HOST || cfg.host || '0.0.0.0',
  siteDir: path.resolve(ROOT, process.env.SITE_DIR || cfg.siteDir || '../FGradeOffline'),
  dataDir: path.resolve(ROOT, process.env.DATA_DIR || cfg.dataDir || './data'),
  appid: process.env.WECHAT_APPID || (cfg.wechat && cfg.wechat.appid) || '',
  secret: process.env.WECHAT_SECRET || (cfg.wechat && cfg.wechat.secret) || '',
  redirectBase: String(process.env.PUBLIC_BASE || (cfg.wechat && cfg.wechat.redirectBase) || '').replace(/\/+$/, ''),
  allowDevLogin: bool(process.env.ALLOW_DEV_LOGIN !== undefined ? process.env.ALLOW_DEV_LOGIN : cfg.allowDevLogin, false),
  sessionSecret: process.env.SESSION_SECRET || cfg.sessionSecret || '',
  sessionDays: Number(cfg.sessionDays || 30),
  maxSaveBytes: Number(cfg.maxSaveBytes || 2 * 1024 * 1024),
  trustProxy: bool(cfg.trustProxy, true)
};

if (!CONFIG.sessionSecret) {
  CONFIG.sessionSecret = crypto.randomBytes(32).toString('hex');
  console.warn('[warn] config.json 未设置 sessionSecret，已用临时密钥（重启后所有登录失效）');
}

fs.mkdirSync(CONFIG.dataDir, { recursive: true });
const DB_FILE = path.join(CONFIG.dataDir, 'fgrade.db');

/* ================================================================== 数据库 */
const db = new DatabaseSync(DB_FILE);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;

  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    phone         TEXT UNIQUE,
    password_salt TEXT,
    password_hash TEXT,
    nickname      TEXT NOT NULL DEFAULT '',
    team          TEXT NOT NULL DEFAULT '',
    avatar        TEXT NOT NULL DEFAULT '',
    provider      TEXT NOT NULL DEFAULT 'phone',
    wx_openid     TEXT,
    wx_unionid    TEXT,
    created_at    INTEGER NOT NULL,
    last_login    INTEGER NOT NULL,
    login_count   INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS saves (
    user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    data       TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
  CREATE INDEX IF NOT EXISTS idx_users_openid ON users(wx_openid);

  CREATE TABLE IF NOT EXISTS power (
    user_id      TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    team_name    TEXT NOT NULL DEFAULT '',
    nickname    TEXT NOT NULL DEFAULT '',
    personal    INTEGER NOT NULL DEFAULT 0,
    team        INTEGER NOT NULL DEFAULT 0,
    roster      INTEGER NOT NULL DEFAULT 0,
    updated_at  INTEGER NOT NULL
  );
`);

const Q = {
  userById: db.prepare('SELECT * FROM users WHERE id = ?'),
  userByPhone: db.prepare('SELECT * FROM users WHERE phone = ?'),
  userByOpenid: db.prepare('SELECT * FROM users WHERE wx_openid = ?'),
  insertUser: db.prepare('INSERT INTO users (id, phone, password_salt, password_hash, nickname, team, avatar, provider, wx_openid, wx_unionid, created_at, last_login, login_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)'),
  touchLogin: db.prepare('UPDATE users SET last_login = ?, login_count = login_count + 1 WHERE id = ?'),
  updateProfile: db.prepare('UPDATE users SET nickname = ?, team = ? WHERE id = ?'),
  updatePassword: db.prepare('UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?'),
  getSave: db.prepare('SELECT data, updated_at FROM saves WHERE user_id = ?'),
  putSave: db.prepare('INSERT INTO saves (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at'),
  countUsers: db.prepare('SELECT COUNT(*) AS n FROM users'),
  getPower: db.prepare('SELECT * FROM power WHERE user_id = ?'),
  putPower: db.prepare('INSERT INTO power (user_id, team_name, nickname, personal, team, roster, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET team_name = excluded.team_name, nickname = excluded.nickname, personal = excluded.personal, team = excluded.team, roster = excluded.roster, updated_at = excluded.updated_at'),
  rankPersonal: db.prepare('SELECT team_name, nickname, personal AS power FROM power WHERE personal > 0 ORDER BY personal DESC LIMIT ?'),
  rankTeam: db.prepare('SELECT team_name, nickname, team AS power FROM power WHERE team > 0 ORDER BY team DESC LIMIT ?'),
  countPower: db.prepare('SELECT COUNT(*) AS n FROM power'),
  betterPersonal: db.prepare('SELECT COUNT(*) AS n FROM power WHERE personal > ?'),
  betterTeam: db.prepare('SELECT COUNT(*) AS n FROM power WHERE team > ?')
};

/* 一次性迁移旧版 JSON 用户 */
(async function migrateLegacy() {
  const legacy = path.join(CONFIG.dataDir, 'users.json');
  try {
    const raw = JSON.parse(await fsp.readFile(legacy, 'utf8'));
    let n = 0;
    for (const key of Object.keys(raw || {})) {
      const u = raw[key];
      if (!u) continue;
      const uid = u.uid || key;
      if (Q.userById.get(uid)) continue;
      try {
        Q.insertUser.run(uid, u.phone || null, u.salt || null, u.hash || null,
          u.nickname || '', '', u.avatar || '', u.provider || 'phone',
          u.openid || null, u.unionid || null, u.createdAt || Date.now(), u.lastLogin || Date.now());
        n++;
      } catch (e) { /* 冲突跳过 */ }
    }
    if (n) {
      await fsp.rename(legacy, legacy + '.migrated');
      console.log('[migrate] 已从 users.json 迁移 ' + n + ' 个账号');
    }
  } catch (e) { /* 无旧数据 */ }
})();

/* ================================================================== 工具 */
function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store'
  });
  res.end(body);
}
function redirect(res, location, extra) {
  res.writeHead(302, Object.assign({ Location: location, 'Cache-Control': 'no-store' }, extra || {}));
  res.end();
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > limit) { reject(new Error('body too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
async function readJSON(req, limit) {
  const raw = await readBody(req, limit || 64 * 1024);
  try { return JSON.parse(raw || '{}'); } catch (e) { return null; }
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8'
};

async function serveFile(res, fullPath, noStore) {
  try {
    const stat = await fsp.stat(fullPath);
    if (!stat.isFile()) { res.writeHead(404); return res.end('not found'); }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': noStore ? 'no-store' : 'public, max-age=300'
    });
    fs.createReadStream(fullPath).pipe(res);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 not found');
  }
}
async function serveStatic(res, urlPath) {
  let rel = decodeURIComponent(urlPath.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  const full = path.resolve(CONFIG.siteDir, '.' + rel);
  if (full !== CONFIG.siteDir && !full.startsWith(CONFIG.siteDir + path.sep)) {
    res.writeHead(403); return res.end('forbidden');
  }
  return serveFile(res, full, /\.html$/.test(rel));
}
async function servePage(res, name) {
  return serveFile(res, path.join(ROOT, name), true);
}

/* ================================================================== 账号 */
const PHONE_RE = /^1[3-9]\d{9}$/;
const NAME_BAD = /[\u0000-\u001f\u007f<>]/g;

function cleanName(s, max) {
  return String(s || '').replace(NAME_BAD, '').replace(/\s+/g, ' ').trim().slice(0, max || 16);
}

async function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const buf = await scrypt(String(password), salt, 64);
  return { salt: salt, hash: buf.toString('hex') };
}
async function verifyPassword(password, salt, hash) {
  if (!salt || !hash) return false;
  const buf = await scrypt(String(password), salt, 64);
  const got = buf.toString('hex');
  if (got.length !== hash.length) return false;
  return crypto.timingSafeEqual(Buffer.from(got), Buffer.from(hash));
}

const failBucket = new Map();
function isLocked(ip) {
  const rec = failBucket.get(ip);
  if (!rec) return false;
  if (Date.now() > rec.reset) { failBucket.delete(ip); return false; }
  return rec.n >= 10;
}
function bumpFail(ip) {
  const now = Date.now();
  const rec = failBucket.get(ip) || { n: 0, reset: now + 10 * 60 * 1000 };
  if (now > rec.reset) { rec.n = 0; rec.reset = now + 10 * 60 * 1000; }
  rec.n++;
  failBucket.set(ip, rec);
}
function clientIp(req) {
  const xff = CONFIG.trustProxy ? String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() : '';
  return xff || req.socket.remoteAddress || 'unknown';
}

function publicUser(u) {
  return {
    uid: u.id,
    nickname: u.nickname || '玩家',
    team: u.team || '',
    avatar: u.avatar || '',
    provider: u.provider,
    phone: u.phone ? u.phone.slice(0, 3) + '****' + u.phone.slice(-4) : '',
    createdAt: u.created_at,
    needsProfile: !u.team
  };
}

/* ================================================================== 会话 */
function sign(payload) {
  return crypto.createHmac('sha256', CONFIG.sessionSecret).update(payload).digest('base64url');
}
function makeSession(uid) {
  const exp = Date.now() + CONFIG.sessionDays * 86400000;
  const payload = uid + '.' + exp;
  return payload + '.' + sign(payload);
}
function readSession(cookieHeader) {
  if (!cookieHeader) return null;
  const m = /(?:^|;\s*)fgs=([^;]+)/.exec(cookieHeader);
  if (!m) return null;
  const parts = decodeURIComponent(m[1]).split('.');
  if (parts.length !== 3) return null;
  const uid = parts[0], exp = parts[1], mac = parts[2];
  if (Number(exp) < Date.now()) return null;
  const expect = sign(uid + '.' + exp);
  if (mac.length !== expect.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expect))) return null;
  return uid;
}
/* 认证成功后的统一响应：fetch 要 JSON，浏览器直连要 302 */
function respondAuth(res, req, user, redirectTo) {
  const cookie = sessionCookie(makeSession(user.id));
  // fetch 默认 Accept 会是通配符，不能用它判断；JSON 接口必然带 application/json 的 Content-Type
  const ct = String(req.headers['content-type'] || '').toLowerCase();
  const wantsJSON = ct.includes('application/json');
  if (wantsJSON) {
    const body = JSON.stringify({ ok: true, user: publicUser(user), redirect: redirectTo });
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Length': Buffer.byteLength(body),
      'Set-Cookie': cookie,
      'Cache-Control': 'no-store'
    });
    return res.end(body);
  }
  return redirect(res, redirectTo, { 'Set-Cookie': cookie });
}
function sessionCookie(value) {
  return 'fgs=' + encodeURIComponent(value) + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + (CONFIG.sessionDays * 86400);
}
const CLEAR_COOKIE = 'fgs=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0';

/* ================================================================== 微信 */
function wechatReady() { return !!(CONFIG.appid && CONFIG.secret); }
function publicBase(req) {
  if (CONFIG.redirectBase) return CONFIG.redirectBase;
  const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
  const host = req.headers['x-forwarded-host'] || req.headers.host || ('localhost:' + CONFIG.port);
  return proto + '://' + host;
}
function buildAuthorizeUrl(kind, req, state) {
  const redirectUri = encodeURIComponent(publicBase(req) + '/auth/wechat/callback');
  const q = new URLSearchParams({
    appid: CONFIG.appid, redirect_uri: redirectUri, response_type: 'code',
    scope: kind === 'mp' ? 'snsapi_userinfo' : 'snsapi_login', state: state
  });
  const host = kind === 'mp'
    ? 'https://open.weixin.qq.com/connect/oauth2/authorize'
    : 'https://open.weixin.qq.com/connect/qrconnect';
  return host + '?' + q.toString() + '#wechat_redirect';
}
async function exchangeCode(code) {
  const u = 'https://api.weixin.qq.com/sns/oauth2/access_token?' + new URLSearchParams({
    appid: CONFIG.appid, secret: CONFIG.secret, code: code, grant_type: 'authorization_code'
  });
  const r = await fetch(u).then(x => x.json());
  if (r.errcode) throw new Error('微信 token 失败 ' + r.errcode);
  return r;
}
async function fetchUserInfo(token, openid) {
  try {
    const u = 'https://api.weixin.qq.com/sns/userinfo?' + new URLSearchParams({
      access_token: token, openid: openid, lang: 'zh_CN'
    });
    const r = await fetch(u).then(x => x.json());
    return r.errcode ? null : r;
  } catch (e) { return null; }
}

/* ================================================================== 服务 */
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const p = url.pathname;
  const sid = readSession(req.headers.cookie);
  const me = sid ? Q.userById.get(sid) : null;

  try {
    if (p === '/api/health') {
      return sendJSON(res, 200, {
        ok: true, wechat: wechatReady(), devLogin: CONFIG.allowDevLogin,
        users: Q.countUsers.get().n, version: 2, time: Date.now()
      });
    }

    /* ---------------- 注册 ---------------- */
    if (p === '/auth/register' && req.method === 'POST') {
      if (isLocked(clientIp(req))) return sendJSON(res, 429, { error: '操作过于频繁，请稍后再试' });
      const body = await readJSON(req);
      if (!body) return sendJSON(res, 400, { error: '请求格式错误' });

      const phone = String(body.phone || '').trim();
      const password = String(body.password || '');
      const nickname = cleanName(body.nickname, 16);

      if (!PHONE_RE.test(phone)) return sendJSON(res, 400, { error: '请输入正确的 11 位手机号' });
      if (password.length < 6) return sendJSON(res, 400, { error: '密码至少 6 位' });
      if (password.length > 64) return sendJSON(res, 400, { error: '密码过长' });
      if (Q.userByPhone.get(phone)) return sendJSON(res, 409, { error: '该手机号已注册，请直接登录' });

      const hp = await hashPassword(password);
      const uid = 'u_' + crypto.randomBytes(9).toString('hex');
      const now = Date.now();
      try {
        Q.insertUser.run(uid, phone, hp.salt, hp.hash, nickname, '', '', 'phone', null, null, now, now);
      } catch (e) {
        return sendJSON(res, 409, { error: '该手机号已注册，请直接登录' });
      }
      console.log('[register]', uid, phone.slice(0, 3) + '****');
      return respondAuth(res, req, Q.userById.get(uid), '/onboarding');
    }

    /* ---------------- 登录 ---------------- */
    if (p === '/auth/login' && req.method === 'POST') {
      const ip = clientIp(req);
      if (isLocked(ip)) return sendJSON(res, 429, { error: '尝试次数过多，请 10 分钟后再试' });
      const body = await readJSON(req);
      if (!body) return sendJSON(res, 400, { error: '请求格式错误' });

      const phone = String(body.phone || '').trim();
      const password = String(body.password || '');
      if (!PHONE_RE.test(phone)) return sendJSON(res, 400, { error: '请输入正确的 11 位手机号' });

      const u = Q.userByPhone.get(phone);
      if (!u) { bumpFail(ip); return sendJSON(res, 401, { error: '手机号或密码错误' }); }
      const okPwd = await verifyPassword(password, u.password_salt, u.password_hash);
      if (!okPwd) { bumpFail(ip); return sendJSON(res, 401, { error: '手机号或密码错误' }); }

      failBucket.delete(ip);
      Q.touchLogin.run(Date.now(), u.id);
      console.log('[login]', u.id);
      return respondAuth(res, req, Q.userById.get(u.id), u.team ? '/' : '/onboarding');
    }

    /* ---------------- 微信 ---------------- */
    if (p === '/auth/wechat/pc' || p === '/auth/wechat/mp') {
      if (!wechatReady()) return redirect(res, '/login.html?err=' + encodeURIComponent('微信登录尚未配置'));
      const state = crypto.randomBytes(8).toString('hex');
      return redirect(res, buildAuthorizeUrl(p.endsWith('/mp') ? 'mp' : 'pc', req, state), {
        'Set-Cookie': 'wx_state=' + state + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=600'
      });
    }
    if (p === '/auth/wechat/callback') {
      if (!wechatReady()) return redirect(res, '/login.html?err=' + encodeURIComponent('微信登录尚未配置'));
      const code = url.searchParams.get('code');
      const state = url.searchParams.get('state') || '';
      const stm = /(?:^|;\s*)wx_state=([^;]+)/.exec(req.headers.cookie || '');
      const cookieState = stm ? stm[1] : '';
      if (!code) return redirect(res, '/login.html?err=' + encodeURIComponent('微信未返回授权码'));
      if (cookieState && state && state !== cookieState) {
        return redirect(res, '/login.html?err=' + encodeURIComponent('登录校验失败'));
      }
      const tok = await exchangeCode(code);
      const info = await fetchUserInfo(tok.access_token, tok.openid);
      let u = Q.userByOpenid.get(tok.openid);
      if (!u) {
        const uid = 'w_' + crypto.randomBytes(9).toString('hex');
        const now = Date.now();
        const nick = cleanName(info && info.nickname, 16) || '微信玩家';
        const avatar = (info && info.headimgurl) || '';
        Q.insertUser.run(uid, null, null, null, nick, '', avatar, 'wechat',
          tok.openid, tok.unionid || (info && info.unionid) || null, now, now);
        u = Q.userById.get(uid);
      } else {
        Q.touchLogin.run(Date.now(), u.id);
      }
      return redirect(res, u.team ? '/' : '/onboarding', { 'Set-Cookie': sessionCookie(makeSession(u.id)) });
    }

    /* ---------------- 开发者登录 ---------------- */
    if (p === '/auth/dev') {
      if (!CONFIG.allowDevLogin) return sendJSON(res, 403, { error: '开发者登录已关闭' });
      const name = cleanName(url.searchParams.get('name') || '测试玩家', 16) || '测试玩家';
      const phone = 'dev_' + crypto.createHash('sha1').update(name).digest('hex').slice(0, 12);
      let u = Q.userByPhone.get(phone);
      if (!u) {
        const uid = 'd_' + crypto.randomBytes(8).toString('hex');
        const now = Date.now();
        Q.insertUser.run(uid, phone, null, null, name, '', '', 'dev', null, null, now, now);
        u = Q.userById.get(uid);
      }
      return redirect(res, u.team ? '/' : '/onboarding', { 'Set-Cookie': sessionCookie(makeSession(u.id)) });
    }

    if (p === '/auth/logout') return redirect(res, '/login.html', { 'Set-Cookie': CLEAR_COOKIE });

    /* ---------------- 当前用户 ---------------- */
    if (p === '/api/me') {
      if (!me) return sendJSON(res, 401, { error: '未登录' });
      return sendJSON(res, 200, publicUser(me));
    }

    /* ---------------- 改资料 ---------------- */
    if (p === '/api/profile' && req.method === 'POST') {
      if (!me) return sendJSON(res, 401, { error: '未登录' });
      const body = await readJSON(req);
      if (!body) return sendJSON(res, 400, { error: '请求格式错误' });
      const team = cleanName(body.team, 12);
      const nickname = cleanName(body.nickname, 16) || me.nickname || '玩家';
      if (team && team.length < 2) return sendJSON(res, 400, { error: '队伍名至少 2 个字' });
      if (!team && !me.team) return sendJSON(res, 400, { error: '请先填写队伍名' });
      Q.updateProfile.run(nickname, team || me.team, me.id);
      const fresh = Q.userById.get(me.id);
      const pw = Q.getPower.get(me.id);
      if (pw) Q.putPower.run(me.id, fresh.team || fresh.nickname || '我的球队', fresh.nickname || '', pw.personal, pw.team, pw.roster, Date.now());
      return sendJSON(res, 200, publicUser(fresh));
    }

    /* ---------------- 改密码 ---------------- */
    if (p === '/auth/password' && req.method === 'POST') {
      if (!me) return sendJSON(res, 401, { error: '未登录' });
      const body = await readJSON(req);
      if (!body) return sendJSON(res, 400, { error: '请求格式错误' });
      const np = String(body.newPassword || '');
      if (np.length < 6) return sendJSON(res, 400, { error: '新密码至少 6 位' });
      if (!me.password_hash) return sendJSON(res, 400, { error: '该账号不支持密码修改' });
      const okOld = await verifyPassword(String(body.oldPassword || ''), me.password_salt, me.password_hash);
      if (!okOld) return sendJSON(res, 400, { error: '原密码不正确' });
      const hp = await hashPassword(np);
      Q.updatePassword.run(hp.salt, hp.hash, me.id);
      return sendJSON(res, 200, { ok: true });
    }

    /* ---------------- 云存档 ---------------- */
    if (p === '/api/save') {
      if (!me) return sendJSON(res, 401, { error: '未登录' });
      if (req.method === 'GET') {
        const row = Q.getSave.get(me.id);
        if (!row) return sendJSON(res, 404, { error: '没有存档' });
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        return res.end(row.data);
      }
      if (req.method === 'POST') {
        const raw = await readBody(req, CONFIG.maxSaveBytes);
        let obj;
        try { obj = JSON.parse(raw); } catch (e) { return sendJSON(res, 400, { error: '存档不是合法 JSON' }); }
        if (!obj || typeof obj !== 'object' || !obj.currencies || !obj.cards) {
          return sendJSON(res, 400, { error: '存档结构不合法' });
        }
        Q.putSave.run(me.id, JSON.stringify(obj), Date.now());
        return sendJSON(res, 200, { ok: true, at: Date.now() });
      }
      return sendJSON(res, 405, { error: 'method not allowed' });
    }

    /* ---------------- 排行榜 ---------------- */
    if (p === '/api/leaderboard') {
      const kind = url.searchParams.get('kind') === 'team' ? 'team' : 'personal';
      const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 100));
      const rows = kind === 'team' ? Q.rankTeam.all(limit) : Q.rankPersonal.all(limit);
      const pw = me ? Q.getPower.get(me.id) : null;
      let myRank = 0;
      if (pw) {
        const v = kind === 'team' ? pw.team : pw.personal;
        if (v > 0) {
          const n2 = kind === 'team' ? Q.betterTeam.get(v).n : Q.betterPersonal.get(v).n;
          myRank = n2 + 1;
        }
      }
      return sendJSON(res, 200, {
        kind: kind,
        total: Q.countPower.get().n,
        rows: rows.map((r, i) => ({
          rank: i + 1,
          name: r.team_name || r.nickname || '匿名球队',
          nickname: r.nickname || '',
          power: r.power
        })),
        me: pw ? {
          name: pw.team_name || pw.nickname || '我的球队',
          power: kind === 'team' ? pw.team : pw.personal,
          rank: myRank
        } : null
      });
    }

    /* ---------------- 上报战力 ---------------- */
    if (p === '/api/power' && req.method === 'POST') {
      if (!me) return sendJSON(res, 401, { error: '未登录' });
      const body = await readJSON(req);
      if (!body) return sendJSON(res, 400, { error: '请求格式错误' });
      const personal = Math.max(0, Math.min(9999999, Math.round(Number(body.personal) || 0)));
      const team = Math.max(0, Math.min(99999999, Math.round(Number(body.team) || 0)));
      const roster = Math.max(0, Math.min(999, Math.round(Number(body.roster) || 0)));
      const prev = Q.getPower.get(me.id);
      const p2 = prev ? Math.max(prev.personal, personal) : personal;
      const t2 = prev ? Math.max(prev.team, team) : team;
      const r2 = prev ? Math.max(prev.roster, roster) : roster;
      Q.putPower.run(me.id, me.team || me.nickname || '我的球队', me.nickname || '', p2, t2, r2, Date.now());
      return sendJSON(res, 200, { ok: true, personal: p2, team: t2 });
    }

    /* ---------------- 页面 ---------------- */
    if (p === '/login.html' || p === '/login') return servePage(res, 'login.html');
    if (p === '/onboarding') {
      if (!me) return redirect(res, '/login.html');
      return servePage(res, 'onboarding.html');
    }
    if (p === '/' || p === '/index.html') {
      if (!me) return redirect(res, '/login.html');
      if (!me.team) return redirect(res, '/onboarding');
      return serveStatic(res, '/index.html');
    }

    return serveStatic(res, p);
  } catch (err) {
    console.error('[error]', req.method, p, err && err.message);
    if (!res.headersSent) sendJSON(res, 500, { error: '服务器内部错误' });
    else try { res.end(); } catch (e) {}
  }
});

server.listen(CONFIG.port, CONFIG.host, () => {
  console.log('========================================');
  console.log('  F GRADE 网页版 v2');
  console.log('  地址     : http://localhost:' + CONFIG.port + '/');
  console.log('  站点目录 : ' + CONFIG.siteDir);
  console.log('  数据库   : ' + DB_FILE);
  console.log('  账号数   : ' + Q.countUsers.get().n);
  console.log('  微信登录 : ' + (wechatReady() ? '已配置' : '未配置（手机号登录）'));
  console.log('  开发者登录: ' + (CONFIG.allowDevLogin ? '开启' : '关闭'));
  console.log('========================================');
});

process.on('SIGTERM', () => { try { db.close(); } catch (e) {} process.exit(0); });
process.on('SIGINT', () => { try { db.close(); } catch (e) {} process.exit(0); });
