/* ============================================================
   F GRADE · 云端桥接（Supabase 版）
   网络容错：超时 + 重试 + 本地缓存兜底
   即使 Supabase 连不上，游戏也要能启动（用本地存档）
   ============================================================ */
(function () {
  'use strict';
  var SAVE_KEY = 'fgrade_offline_v1';
  var PROF_KEY = 'fgrade_profile_cache';
  var URL_SET = window.SUPABASE_URL && window.SUPABASE_ANON_KEY &&
    window.SUPABASE_URL.indexOf('YOUR-PROJECT') === -1 &&
    window.SUPABASE_ANON_KEY.indexOf('YOUR-ANON') === -1;
  if (location.protocol === 'file:' || !URL_SET || typeof supabase === 'undefined') {
    window.FGRADE_CLOUD = { enabled: false, ready: Promise.resolve(false) };
    return;
  }
  var sb = null;
  try { sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY); }
  catch (e) { window.FGRADE_CLOUD = { enabled: false, ready: Promise.resolve(false) }; return; }

  var enabled = true, user = null, uid = null, timer = null, powerTimer = null;
  var skipHook = false, lastPower = { personal: 0, team: 0 };

  /* ---------- 工具：超时 / 重试 / 缓存 ---------- */
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function withTimeout(p, ms, label) {
    return Promise.race([
      Promise.resolve(p),
      new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout:' + label)); }, ms); })
    ]);
  }
  async function retry(fn, tries, ms, label) {
    var lastErr = null;
    for (var i = 0; i < tries; i++) {
      try { return await withTimeout(fn(), ms, label); }
      catch (e) { lastErr = e; if (i < tries - 1) await sleep(600); }
    }
    throw lastErr;
  }
  function maskEmail(email) {
    if (!email) return '';
    var at = email.indexOf('@');
    /* 手机号注册的内部账号：13800138000@fgrade.local → 138****8000 */
    if (at > 0 && email.slice(at) === '@fgrade.local') {
      var p = email.slice(0, at);
      return /^\d{11}$/.test(p) ? p.slice(0, 3) + '****' + p.slice(-4) : p;
    }
    if (at <= 1) return email;
    return email.slice(0, 2) + '***' + email.slice(at);
  }
  function cacheProfile(p) {
    try { localStorage.setItem(PROF_KEY, JSON.stringify(p)); } catch (e) {}
  }
  function readCache() {
    try { return JSON.parse(localStorage.getItem(PROF_KEY) || 'null'); } catch (e) { return null; }
  }

  /* ---------- 存档 ---------- */
  async function readSave() {
    if (!uid) return null;
    var r = await retry(function () {
      return sb.from('saves').select('data').eq('user_id', uid).maybeSingle();
    }, 2, 6000, 'readSave');
    if (r.error || !r.data) return null;
    return r.data.data;
  }
  async function writeSave(obj) {
    if (!uid) return;
    await retry(function () {
      return sb.from('saves').upsert({ user_id: uid, data: obj, updated_at: new Date().toISOString() });
    }, 2, 8000, 'writeSave');
  }

  /* ---------- 资料 ---------- */
  async function loadProfile() {
    if (!uid) return null;
    var r = await retry(function () {
      return sb.from('profiles').select('id, nickname, team').eq('id', uid).maybeSingle();
    }, 2, 6000, 'profile');
    if (r.error) throw new Error(r.error.message);
    if (!r.data) return { id: uid, nickname: '', team: '' };
    return r.data;
  }

  /* ---------- 排行榜 ---------- */
  async function loadLeaderboard(kind) {
    var col = kind === 'team' ? 'team' : 'personal';
    var r = await withTimeout(
      sb.from('power').select('user_id, team_name, nickname, personal, team')
        .gt(col, 0).order(col, { ascending: false }).limit(100),
      7000, 'rank'
    );
    if (r.error) return [];
    return r.data.filter(function (x) { return x.user_id !== uid; })
      .map(function (x) {
        return { uid: x.user_id, name: x.team_name || x.nickname || '匿名球队',
                 nickname: x.nickname || '', power: x[col] };
      });
  }
  async function refreshRank() {
    if (!enabled) return;
    try {
      var personal = await loadLeaderboard('personal');
      var team = await loadLeaderboard('team');
      window.FGRADE_RANK = {
        personal: personal, team: team,
        total: Math.max(personal.length, team.length) + 1
      };
      /* 如果此刻正在看排行榜，重新渲染以显示真实数据 */
      try {
        if (document.querySelector('.rank-tabs') && typeof window.FGRADE_RENDER === 'function') window.FGRADE_RENDER();
      } catch (e) {}
    } catch (e) { /* 榜单失败不影响游戏 */ }
  }

  /* ---------- 战力上报（单调递增） ---------- */
  async function reportPower(personal, team, roster) {
    if (!enabled || !uid) return;
    personal = Math.round(personal || 0); team = Math.round(team || 0);
    if (!personal && !team) return;
    if (lastPower.personal === personal && lastPower.team === team) return;
    lastPower = { personal: personal, team: team };
    if (powerTimer) clearTimeout(powerTimer);
    powerTimer = setTimeout(async function () {
      powerTimer = null;
      try {
        var prof = await loadProfile();
        var cur = await withTimeout(
          sb.from('power').select('personal, team').eq('user_id', uid).maybeSingle(), 6000, 'powerGet');
        var prev = (cur && cur.data) || {};
        var p2 = Math.max(prev.personal || 0, personal);
        var t2 = Math.max(prev.team || 0, team);
        await withTimeout(sb.from('power').upsert({
          user_id: uid, team_name: (prof && prof.team) || '我的球队',
          nickname: (prof && prof.nickname) || '', personal: p2, team: t2,
          roster: roster || 0, updated_at: new Date().toISOString()
        }), 8000, 'powerPut');
        refreshRank();
      } catch (e) { /* 静默失败，下次再报 */ }
    }, 2500);
  }

  /* ---------- 启动 ---------- */
  var ready = (async function () {
    /* 1. 取会话（本地读取为主，给足超时） */
    var session = null;
    try {
      var s = await withTimeout(sb.auth.getSession(), 8000, 'session');
      session = s && s.data && s.data.session;
    } catch (e) { console.warn('[cloud] 会话读取失败', e); }

    if (!session) {
      /* 没会话：如果本地有缓存资料，说明可能是网络问题，先别急着踢去登录 */
      var cached = readCache();
      if (cached && cached.uid) {
        user = { email: cached.email || '' };
        uid = cached.uid;
        window.FGRADE_PROFILE = cached;
        var local = null;
        try { local = localStorage.getItem(SAVE_KEY); } catch (e) {}
        if (!local) { location.href = 'login.html'; return false; }
        refreshRank();               /* 不阻塞启动 */
        return true;
      }
      location.href = 'login.html';
      return false;
    }

    user = session.user; uid = user.id;

    /* 2. 取资料（失败则用缓存兜底，绝不误判成新玩家） */
    var prof = null;
    try {
      prof = await loadProfile();
      cacheProfile({ uid: uid, nickname: prof.nickname, team: prof.team, email: maskEmail(user.email || '') });
    } catch (e) {
      console.warn('[cloud] 资料读取失败，用缓存', e);
      var c = readCache();
      if (c && c.uid === uid) {
        prof = { nickname: c.nickname, team: c.team };
      } else {
        prof = { nickname: '', team: '' };
      }
    }

    /* 3. 没队伍名 → 引导页 */
    if (!prof.team) { location.href = 'onboarding.html'; return false; }

    window.FGRADE_PROFILE = {
      uid: uid, nickname: prof.nickname || '', team: prof.team,
      email: maskEmail(user.email || ''), phone: maskEmail(user.email || '')
    };
    cacheProfile(window.FGRADE_PROFILE);

    /* 4. 拉云端存档（失败就用本地） */
    try {
      var data = await readSave();
      if (data && typeof data === 'object' && data.currencies && data.cards) {
        skipHook = true;
        localStorage.setItem(SAVE_KEY, JSON.stringify(data));
        skipHook = false;
      }
    } catch (e) { console.warn('[cloud] 存档读取失败，用本地存档', e); }

    /* 5. 榜单异步刷新，不阻塞启动 */
    refreshRank();
    return true;
  })();

  /* ---------- 写入推送 ---------- */
  function pushNow() {
    if (!enabled || !uid) return;
    var raw;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { return; }
    if (!raw) return;
    var obj;
    try { obj = JSON.parse(raw); } catch (e) { return; }
    writeSave(obj).catch(function () {});
  }
  function schedulePush() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () { timer = null; pushNow(); }, 700);
  }
  var nativeSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    nativeSet.call(this, key, value);
    if (!skipHook && key === SAVE_KEY && enabled) schedulePush();
  };
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden' && enabled) pushNow();
  });

  /* ---------- 对外接口 ---------- */
  window.FGRADE_CLOUD = {
    enabled: true, ready: ready, push: pushNow,
    reportPower: reportPower, refreshRank: refreshRank,
    logout: function () {
      try { localStorage.removeItem(PROF_KEY); } catch (e) {}
      sb.auth.signOut().finally(function () { location.href = 'login.html'; });
    },
    user: function () { return user; },
    profile: function () { return window.FGRADE_PROFILE || null; },
    setProfile: function (team, nickname) {
      return sb.from('profiles').update({ team: team, nickname: nickname, updated_at: new Date().toISOString() })
        .eq('id', uid).then(function (r) {
          if (r.error) return { ok: false, data: { error: r.error.message } };
          window.FGRADE_PROFILE = { uid: uid, nickname: nickname, team: team, email: maskEmail(user && user.email || ''), phone: maskEmail(user && user.email || '') };
          cacheProfile(window.FGRADE_PROFILE);
          refreshRank();
          return { ok: true, data: window.FGRADE_PROFILE };
        });
    },
    changePassword: function (oldPassword, newPassword) {
      return sb.auth.updateUser({ password: newPassword }).then(function (r) {
        if (r.error) return { ok: false, data: { error: r.error.message } };
        return { ok: true, data: {} };
      });
    }
  };
})();
