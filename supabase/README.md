# Supabase 版 · 上线步骤

游戏是纯静态页（`FGradeOffline/`），账号 / 存档 / 排行榜存 Supabase，可托管在 **GitHub Pages**。

> 当前已完成：建表 + RLS + 授权、SDK 已本地化（不依赖国外 CDN）、配置已填。
> 下面主要是「推到 GitHub 拿网址」和「清理测试数据」。

---

## 一、部署到 GitHub Pages（拿到公开网址）

### 1. 建仓库并推送

```bash
cd D:\F年级职篮巅峰
git init
git add .
git commit -m "F GRADE 网页版"
git branch -M main
git remote add origin https://github.com/你的用户名/你的仓库.git
git push -u origin main
```

> `.gitignore` 已排除 `server/data/`、`node_modules/`，不会把数据库或密钥推上去。

### 2. 开启 Pages

1. 仓库 → Settings → Pages
2. Source 选 **GitHub Actions**
3. 等 1-2 分钟，Actions 跑完会给网址：

```
https://你的用户名.github.io/仓库名/
```

`.github/workflows/deploy.yml` 会自动把 `FGradeOffline/` 作为站点根目录发布。

---

## 二、清理测试数据（上线前必做）

测试时产生了若干假队伍（"测试战队"、"浏览器战队"），会出现在排行榜上。
Supabase 后台 → SQL Editor → 执行：

```sql
delete from public.power;
delete from public.profiles;
delete from public.saves;
```

> 测试账号还留在 Authentication → Users 里，可以一并删掉，也可以放着不管（没有存档，不影响使用）。

---

## 三、关键配置备忘

| 项 | 位置 | 状态 |
|---|---|---|
| Project URL | `FGradeOffline/supabase-config.js` | 已填 |
| anon public key | `FGradeOffline/supabase-config.js` | 已填 |
| 表结构 + RLS | 后台执行过 `supabase/schema.sql` | 已完成 |
| 表授权 | 已执行 grant 语句 | 已完成 |
| Confirm email | Authentication → Sign In / Providers | 已关闭 |
| Supabase SDK | `FGradeOffline/supabase.min.js`（本地） | 不依赖 CDN |

---

## 四、为什么 SDK 要本地化

原写法从 jsdelivr CDN 加载 Supabase SDK，但**实测国内访问 jsdelivr 会失败**（连接被重置），导致游戏白屏。

现已改为：把 `supabase.min.js` 放进 `FGradeOffline/`，页面直接引用本地文件。**不依赖任何国外 CDN，国内也能加载。**

---

## 五、网络稳定性说明（重要）

**Supabase 服务器在境外（Cloudflare），国内访问时好时坏**（测试中出现过连接超时）。

已做的容错：

- 所有云端请求都有**超时 + 重试**
- 启动时如果 Supabase 连不上，**用本地缓存资料 + 本地存档继续游戏**，不会白屏卡死
- 排行榜加载失败只是显示空榜，不影响打游戏

如果上线后玩家普遍反馈卡顿/连不上，建议换国内方案（表结构可原样迁移）：

- 腾讯云 CloudBase
- LeanCloud 国内版
- 自建 Node 后端（项目里的 `server/` 就是，需要一台国内服务器）

---

## 六、玩家侧使用流程

1. 打开网址 → 注册（邮箱 + 密码）
2. 起队伍名 → 进游戏
3. 存档自动同步云端，换设备登录同一邮箱继续
4. 游戏内点顶栏左侧「昵称 / 队名 / 齿轮」→ 可改队伍名、昵称、密码、退出

---

## 七、本地测试（可选）

需要 HTTP 服务器（Supabase 在 `file://` 下不工作）：

```bash
cd FGradeOffline
python -m http.server 8080
```

访问 http://localhost:8080/login.html

> 直接双击 `index.html` 是纯离线单机模式，不连 Supabase，也能玩。