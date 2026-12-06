# F GRADE · 巅峰对决（网页版）

篮球卡牌养成游戏。纯前端，通过 **Supabase** 提供账号 / 云存档 / 排行榜，可托管在 **GitHub Pages（免费网址）**。

## 目录

| 目录 | 内容 |
|---|---|
| `FGradeOffline/` | 游戏前端（可离线双击 index.html 直接玩）|
| `supabase/` | 数据库结构 + 上线说明 |
| `server/` | 自建 Node 后端（可选方案，用 Supabase 时不需要）|
| `prototype/` | 球员编辑器等开发工具（不打进发布包）|
| `.github/workflows/` | 自动部署 Pages + CI 测试 |

## 快速开始

### 离线单机（最快）

双击 `FGradeOffline/index.html`。

### 联网版（账号 + 云存档 + 排行榜）

见 [`supabase/README.md`](supabase/README.md)，三步：

1. Supabase 建表（运行 `supabase/schema.sql`）
2. 填 `FGradeOffline/supabase-config.js`
3. 推 GitHub → 开 Pages → 拿到网址

## 玩法

招募抽卡、突破 9 阶、能力点、36 项数值、转会市场、6 大活动中心、每日任务、通行证、敲锣、回忆球员、战力排行榜（个人/团队）。

## 两种部署方案对比

| 方案 | 网址 | 账号/存档 | 适合 |
|---|---|---|---|
| **GitHub Pages + Supabase**（当前）| `xxx.github.io/仓库` | Supabase 免费库 | 免费、零运维、够小团队玩 |
| 自建 Node（`server/`）| 自备域名 | 自建 SQLite | 想要完全掌控、要接微信支付等 |

## 技术要点

- 前端：原生 HTML/CSS/JS，无构建步骤
- 云存档：Supabase `saves` 表，启动拉取覆盖 + 防抖推送 + 离线自动降级
- 账号：邮箱+密码（Supabase Auth），首次登录强制起队名
- 排行榜：`power` 表，战力单调递增防刷，RLS 隔离
- 测试：`server/test-api.js` 等针对自建后端；Supabase 版靠 RLS 保障

## 测试

```bash
# 语法检查
node --check FGradeOffline/app.js
node --check FGradeOffline/cloud.js

# 自建后端的接口测试（若用 server/ 方案）
cd server && node test-api.js && node test-rank.js && node test-e2e.js
```
