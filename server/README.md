# F GRADE 网页版 · 部署说明

零依赖 Node 服务：账号（手机号+密码）、会话、云存档、静态托管。
数据库用 Node 24 内置的 `node:sqlite`（真 SQLite，WAL 模式，事务安全）。

## 一、本地启动

```bash
cd server
node server.js
```

打开 http://localhost:8080 → 注册 → 起队伍名 → 进游戏

Windows 可直接双击 `server\启动服务.bat`。

## 二、关于 GitHub —— 重要

**GitHub Pages 只能托管静态文件，跑不了这个后端。** 账号、存档、数据库都需要一个持续运行的 Node 进程。

GitHub 真正能帮上忙的是这两样：

| 用途 | 怎么做 |
|---|---|
| **放代码 + 自动测试** | 把仓库推到 GitHub，`.github/workflows/ci.yml` 会自动跑语法检查和接口自测 |
| **白嫖一台服务器** | 用 **GitHub Actions 定时跑**不现实（会休眠）；但可以用 Actions 拉起服务做临时演示 |

### 想真正长期跑，推荐这几家（都支持 Docker / 一键部署）

| 平台 | 免费额度 | 说明 |
|---|---|---|
| **Railway** | $5/月额度 | 最省事，`railway.json` 已配好，导入仓库即部署 |
| **Render** | 免费版会休眠 | 建 Web Service，构建命令 `cd server && npm install`，启动 `cd server && node server.js` |
| **Fly.io** | 免费小额 | 需要挂 Volume 持久化 `/data` |
| **阿里云/腾讯云轻量服务器** | 需备案 | 国内访问最快 |

> ⚠️ **数据必须挂持久化卷**，否则重新部署会丢账号和存档。
> Docker 已在 `server/Dockerfile` 里声明 `VOLUME ["/data"]`，Railway/Render 记得在后台挂盘并把 `DATA_DIR` 指过去。

## 三、环境变量

| 变量 | 说明 |
|---|---|
| `PORT` | 端口，平台会给，默认 8080 |
| `DATA_DIR` | 数据目录，默认 `./data`，生产请指向卷 |
| `PUBLIC_BASE` | 站点对外地址，如 `https://game.example.com` |
| `SESSION_SECRET` | 会话签名密钥，**生产必设**，不设则重启后所有人掉线 |
| `WECHAT_APPID` / `WECHAT_SECRET` | 微信登录（可选，见文末） |
| `ALLOW_DEV_LOGIN` | 开发者免密登录，**生产必须 0/false** |

`config.json` 里的同名项也可以，但**环境变量优先**，适合平台后台配置。

## 四、数据与备份

数据库文件：`server/data/fgrade.db`（另有 `-wal` / `-shm`）

```bash
# 备份（连 -wal 一起，否则可能丢最后几秒）
tar czf fgrade-$(date +%Y%m%d-%H%M).tar.gz server/data/

# 恢复：停服 → 解压覆盖 → 起服
```

建议配一条每日 cron + 对象存储（或用平台的快照功能）。

## 五、首次上线检查单

- [ ] `config.json` / 环境变量设好 `SESSION_SECRET`
- [ ] `ALLOW_DEV_LOGIN` 关闭
- [ ] 挂持久化卷，`DATA_DIR` 指向它
- [ ] 配 HTTPS（Railway/Render 自带；自建用 Nginx/Caddy 反代）
- [ ] `PUBLIC_BASE` 设为正式域名
- [ ] 跑一次 `node test-api.js` 全绿
- [ ] 备份脚本跑通一次
- [ ] 手机上打开试一遍（安全区、底部导航）

## 六、接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/health` | 健康检查（含账号数、微信是否配置）|
| POST | `/auth/register` | `{phone, password, nickname?}` → 返回 `{ok,user,redirect}` |
| POST | `/auth/login` | `{phone, password}` → 返回 `{ok,user,redirect}` |
| POST | `/auth/password` | 改密码 `{oldPassword,newPassword}` |
| GET | `/auth/logout` | 退出 |
| GET | `/api/me` | 当前用户（手机号掩码、队伍名）|
| POST | `/api/profile` | 设置队伍名/昵称 `{team,nickname}` |
| GET | `/api/save` | 拉存档（无则 404）|
| POST | `/api/save` | 写存档 |
| GET | `/auth/wechat/pc` \| `/auth/wechat/mp` | 微信登录（需配置 AppID）|

浏览器直接访问 `/auth/register` 这类接口会返回 302 跳转；
`fetch` / XHR 调用返回 JSON，两者都带会话 Cookie。

## 七、云存档工作方式

1. 打开首页 → `cloud.js` 先 `GET /api/me`（拿队伍名）+ `GET /api/save`（拿进度）
2. 有云端存档就写进 `localStorage`
3. 再动态加载 `data.js` + `app.js`，所以游戏启动读到的就是云端进度
4. 游戏内 `saveState()` → 拦截 `localStorage.setItem` → 700ms 防抖 `POST /api/save`
5. 切后台 / 关页面用 `sendBeacon` 再补推一次
6. **离线直接双击 index.html 自动降级为纯本地存档**，行为与从前完全一致

## 八、微信登录（拿到企业资质后启用）

1. 微信开放平台 → 开发者资质认证（企业主体，300 元/年）
2. 创建「网站应用」→ 填 **已 ICP 备案**的域名 → 提交审核
3. 审核通过拿到 AppID / AppSecret
4. 开放平台「授权回调域」填**纯域名**（`game.example.com`，不带协议和路径）
5. 设置环境变量 `WECHAT_APPID` / `WECHAT_SECRET` / `PUBLIC_BASE`
6. 重启服务，`/api/health` 里 `wechat` 变 `true` 即生效

公众号网页授权（微信内打开 H5）用同一套 AppID 即可，路径是 `/auth/wechat/mp`。

## 九、自测

```bash
cd server
node server.js &
sleep 3
node test-api.js      # 32 项
```

## 十、真实战力排行榜（已接入）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/leaderboard?kind=personal\|team&limit=100` | 公开榜单，未登录也能看（`me` 为 null）|
| POST | `/api/power` | 上报本队战力 `{personal, team, roster}` |

- 战力在游戏内每次渲染后自动上报（2.5 秒防抖）
- **单调递增**：服务端只接受比上次更高的值，防止改本地存档刷榜
- 队伍名在排行榜用账号资料，改名会同步到榜单表
- 客户端离线时自动退回本地模拟对手，不会白屏

## 十一、账号设置

游戏内点顶栏左侧「昵称 / 队伍名 / ⚙」按钮：

- 修改队伍名 / 昵称（立即同步到排行榜）
- 修改密码
- 退出登录

首次注册会被强制引导到 `/onboarding` 起队名，不设队名进不了游戏。

## 十二、测试

```bash
cd server
node server.js &
sleep 3
node test-api.js      # 32 项：账号 / 会话 / 存档 / 安全
node test-rank.js     # 17 项：真实排行榜 / 排序 / 防刷 / 改名同步
```