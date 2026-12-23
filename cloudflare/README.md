# Cloudflare 后台保活 · 部署与使用手册

这套东西解决一个很具体的问题：**手机锁屏、切到后台、或者系统把 Love 清掉之后，仍然能收到“对方”主动发来的消息。**

实现方式是 Cloudflare Worker + Web Push：

```text
Cloudflare Cron（每 5 分钟检查一次）
        ↓ 到时间了
从你的「自定义回复」里随机挑一句
        ↓
写入 D1（消息暂存）
        ↓
Web Push 推到手机
        ↓
手机通知栏 → 点开 Love → 消息落进当前聊天
```

它不依赖网页一直活着，也不依赖“静音音频保活”。只要 Worker 还在、手机通知权限还开着，消息就会到。

> **重要：每个用户必须部署自己的一套。**
> Worker 里只有一个 owner 的回复库、时间设置和设备列表。两个人共用一个 Worker，设置会互相覆盖，消息也会串。请自己建 D1、自己部署 Worker、自己生成令牌。

---

## 0. 你需要准备什么

- 一个 Cloudflare 账号（免费注册即可，支持 GitHub 登录）
- 一个 GitHub 账号（你已有）
- 电脑上装有 Node.js 18 或更高版本（`node -v` 能看到版本号）
- 项目已经克隆到本地，例如 `D:\projects\ovo`
- 一台手机。**iPhone 必须把 Love 添加到主屏幕**，普通 Safari 标签页收不到 Web Push
- 大约 20 分钟

全程不需要买服务器、不需要域名、不需要付费。Cloudflare 免费额度足够一个人用：
- Cron 每 5 分钟一次，一天 288 次
- 每次只做一次 D1 查询和少量推送
- 免费版 Workers 的日请求额度远高于这个量

---

## 1. 登录 Cloudflare

### 方式 A：网页登录（推荐，最不容易卡）

1. 打开 <https://dash.cloudflare.com/>
2. 点 **Sign in**，选 **Continue with GitHub**
3. 用你的 GitHub 账号授权
4. 首次进入会提示创建 Account，名字随便填，例如你的邮箱
5. 进入后记下 **Account ID**，在右侧账户信息里，形如 `99b5af996d6b12d9ed52389526ea86aa`

### 方式 B：命令行登录

在项目根目录打开 PowerShell：

```powershell
cd D:\projects\ovo\cloudflare
npx wrangler login
```

浏览器会弹出 Cloudflare 授权页，点 **Allow**。看到 `Successfully logged in` 即可。

验证登录：

```powershell
npx wrangler whoami
```

会输出邮箱、Account Name 和 Account ID。**后面的命令都在 `cloudflare` 目录里执行。**

> 如果浏览器报 `NET::ERR_CERT_AUTHORITY_INVALID`，页面仍然是 Cloudflare 的 GitHub 登录页。先换一个网络（手机热点）再试；这是本机代理/公司 VPN 的根证书问题，不是账号问题。

---

## 2. 创建 D1 数据库

D1 是 Cloudflare 的 SQLite 数据库，用来存设备订阅、设置和待领取的消息。

### 网页方式

1. Cloudflare 控制台左侧 **Workers & Pages** → **D1 SQL Database**
2. **Create database**
3. 名字填 `ovo-push`
4. 创建后进入数据库详情，复制 **Database ID**，形如 `59a7cc12-768f-420f-a435-5ce17f05ae3f`

### 命令行方式

```powershell
cd D:\projects\ovo\cloudflare
npx wrangler d1 create ovo-push
```

输出里会有：

```text
database_name = "ovo-push"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

把这段 `database_id` 填进 `cloudflare/wrangler.toml`：

```toml
[[d1_databases]]
binding = "DB"
database_name = "ovo-push"
database_id = "你自己的 database_id"
```

> 不要照抄别人仓库里的 database_id。每个人必须用自己的。

---

## 3. 安装依赖

```powershell
cd D:\projects\ovo\cloudflare
npm install
```

`node_modules` 不要提交到 GitHub。仓库根目录的 `.gitignore` 已经忽略它。

---

## 4. 生成 VAPID 密钥

Web Push 需要一对 VAPID 密钥，公钥给浏览器订阅，私钥留在 Worker 里签名。**私钥绝对不能公开。**

项目里已经带了生成脚本：

```powershell
npm run vapid
```

会输出类似：

```json
{
  "publicKey": "BBxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  "privateKey": "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
}
```

把这两个值各自复制出来，下一步用。每次重新生成都会换一对；**换了之后，所有旧设备都要重新连接**。

---

## 5. 写入数据库表

### 正常情况

```powershell
npx wrangler d1 execute ovo-push --remote --file=./schema.sql
```

看到 `success: true` 就成功了。

### 从旧版本升级到 v133

`users` 表新增 `send_chance`（0–100，100 表示每次到点都发）。已经建过表的环境不用重跑整份 schema，只执行这一条：

```powershell
npx wrangler d1 execute ovo-push --remote --command "ALTER TABLE users ADD COLUMN send_chance INTEGER NOT NULL DEFAULT 100"
```

### 如果报 `fetch failed`

这是 Wrangler 上传 SQL 文件时被本机代理/VPN 的证书拦截，不是 SQL 写错。两种解法：

**解法 1：关掉代理/VPN 再重试上面的命令。**

**解法 2：把 SQL 压成一行，直接从命令行传进去（本项目实测可用）：**

```powershell
$sql = Get-Content .\schema.sql -Raw
$sql = ($sql -split "`n" | Where-Object { $_.Trim() -notmatch '^--' }) -join ' '
$sql = $sql -replace '\s+',' '
npx wrangler d1 execute ovo-push --remote --command $sql
```

看到 `Executed 6 commands` 即可。

验证表已建好：

```powershell
npx wrangler d1 execute ovo-push --remote --command "SELECT name FROM sqlite_master WHERE type='table'"
```

应看到 `users`、`devices`、`messages`。

---

## 6. 设置三个 Worker Secret

这三个值只存在 Cloudflare，不写进代码，也不进 GitHub：

| Secret | 用途 |
| --- | --- |
| `VAPID_PUBLIC_KEY` | 给浏览器订阅用的公钥 |
| `VAPID_PRIVATE_KEY` | Worker 签名推送用的私钥 |
| `ACCESS_TOKEN` | App 调 Worker 的访问令牌，自己生成 |

### 生成访问令牌

在 PowerShell 里执行：

```powershell
node -e "console.log('ovo_' + require('crypto').randomBytes(32).toString('hex'))"
```

会得到类似：

```text
ovo_5b626cb41e307de59db745722e62e783288e23a38089a7a8
```

复制保存好。**这个就是 App 里要填的令牌。** 泄漏了就在 Cloudflare 重新设置一次，App 里也跟着换。

### 逐个写入

```powershell
npx wrangler secret put VAPID_PUBLIC_KEY
```

粘贴第 4 步的 `publicKey`，回车。

```powershell
npx wrangler secret put VAPID_PRIVATE_KEY
```

粘贴第 4 步的 `privateKey`，回车。

```powershell
npx wrangler secret put ACCESS_TOKEN
```

粘贴第 6 步生成的 `ovo_...`，回车。

每个都会显示：

```text
Success! Uploaded secret VAPID_PUBLIC_KEY
```

### 非交互写法（可选）

```powershell
'你的publicKey' | npx wrangler secret put VAPID_PUBLIC_KEY
'你的privateKey' | npx wrangler secret put VAPID_PRIVATE_KEY
'ovo_你的令牌' | npx wrangler secret put ACCESS_TOKEN
```

> 第一次执行时如果提示 “There doesn't seem to be a Worker called ovo-push”，选 yes 即可，它会先创建 Worker 再写 secret。

查看已设置的 secret 名称（看不到值）：

```powershell
npx wrangler secret list
```

---

## 7. 部署 Worker

```powershell
npx wrangler deploy
```

成功后会输出一行地址：

```text
https://ovo-push.你的子域.workers.dev
```

这个地址就是你 App 里要填的 **Worker 地址**。同时会看到：

```text
schedule: */5 * * * *
```

说明每 5 分钟检查一次已经生效。

### 验证接口

把地址和令牌存成变量：

```powershell
$base = "https://ovo-push.你的子域.workers.dev"
$token = "ovo_你的令牌"
$h = @{ "x-ovo-token" = $token }
```

查配置：

```powershell
Invoke-RestMethod "$base/api/config" -Headers $h
```

应返回 `ok: true` 和一个 `publicKey`。

查状态：

```powershell
Invoke-RestMethod "$base/api/status" -Headers $h
```

应返回 `ok: true`、`enabled`、`nextAt`、`deviceCount`、`settings`。

也可以直接用浏览器打开根地址，应看到：

```text
OVO Cloud Push is running.
```

---

## 8. 在 Love 里填写并开启

1. 打开 Love
2. 进入 **设置 → 数据管理**
3. 在 **通知与关于** 里找到 **Cloudflare 后台保活**
4. 点进去，填：
   - **Worker 地址**：第 7 步的 `https://....workers.dev`；如果用了下面的 Pages 免费中转，填 `https://你的项目.pages.dev`
   - **访问令牌**：第 6 步的 `ovo_...`
5. 设置发送节奏：
   - 最短间隔：默认 120 分钟
   - 最长间隔：默认 300 分钟
   - 免打扰：默认 23:00 至 08:00
6. 点 **保存并开启**
7. 系统会弹通知权限，选 **允许**
8. 点 **发送测试**，通知栏应出现一条测试通知
9. 点 **同步回复库**，把「自定义回复」里的句子同步上去

### iPhone 特别注意

- 必须 **Safari 打开 Love → 分享 → 添加到主屏幕**
- 必须 **从主屏幕上的 Love 图标打开**，不能在 Safari 标签页里点
- iOS 16.4 及以上才支持 Web Push
- 系统设置 → 通知 → Love → 允许通知
- 低电量模式、专注模式可能延迟或静音通知，测试时先关掉

### 国内网络 / `workers.dev` 打不开

`*.workers.dev` 在国内网络经常被 DNS 污染或直接阻断，表现为：

- 浏览器打开 `https://ovo-push.xxx.workers.dev` 一直转圈
- PowerShell `curl` 报 `Connection timed out`
- 域名解析到明显不对的 IP（不是 Cloudflare 的 104.x/172.x）

这不是 Worker 没部署成功，而是网络到不了这个域名。四种解法：

0. **不买域名：用 Cloudflare Pages 的免费地址做中转（零成本，推荐先试）**
   - 仓库根目录已经放了 `functions/api/[[path]].js`，它会把 `/api/*` 原样转发给 Worker。
   - 在 Cloudflare 控制台 → Workers & Pages → Create → Pages → Connect to Git，选择本仓库。
   - Framework preset 选 `None`，Build command 留空，Build output directory 填 `/`。
   - 部署完成后会得到 `https://你的项目名.pages.dev`。
   - 打开 `functions/api/[[path]].js`，把第一行 `WORKER_BASE` 改成你自己的 Worker 地址。
   - App 里的 **Worker 地址**填这个 `https://你的项目名.pages.dev`，访问令牌照旧。
   - 这样 App 只访问 `pages.dev`，由 Pages 在云端转给 Worker；不需要买域名，也不需要给 Worker 绑域名。
   - 当前示例部署：`https://ovo-private.pages.dev`，已经连接私有仓库 `xsqqy/ovo-private` 的 `main` 分支；以后 push 会自动重新部署。
   - 注意：Pages 只做 API 中转，Worker 和 D1 仍然是独立的一套，每个用户仍然要部署自己的 Worker。
1. **给 Worker 绑一个自己的域名（长期稳定，但要买域名）**
   - 先把域名添加到 Cloudflare（免费套餐即可）
   - Workers & Pages → 选中 `ovo-push` → Settings → Triggers → Custom Domains
   - 添加例如 `push.你的域名.com`
   - Cloudflare 会自动加 DNS 记录
   - App 里的 Worker 地址改成 `https://push.你的域名.com`
   - 这个域名只要没被污染，国内手机可以直接访问
2. **手机和电脑全程挂代理/VPN**，让 `workers.dev` 可访问
3. **换网络**（例如手机热点、境外网络）测试；确认能打开根地址 `OVO Cloud Push is running.` 后再在 App 里连接

> 如果 App 连不上 Worker，后台保活不会生效；但 Worker 本身仍然在跑。先解决“手机能打开 Worker 根地址”这一件事，再谈推送。

### Android 特别注意

- 建议把 Love 添加到主屏幕（Chrome 菜单 → 安装应用 / 添加到主屏幕）
- 小米、华为、OPPO 等系统可能限制后台，建议把 Love 的电池策略设为“不限制”
- 测试时保持 Chrome 在后台，不要强行停止

### 桌面浏览器

Chrome / Edge 可以直接用。浏览器关闭时收不到；浏览器开着但页面在后台时可以。

---

## 9. 它到底怎么工作

### 第一次连接

1. App 请求 `/api/config` 拿 VAPID 公钥
2. 浏览器 `pushManager.subscribe()` 生成一个推送订阅
3. App 把订阅、设备 ID、时区、发送间隔、免打扰、回复库 POST 给 `/api/register`
4. Worker 写入 `devices` 和 `users`，把 `enabled` 置为 1，算出 `next_at`

### 到点推送

Cloudflare 每 5 分钟触发一次 `scheduled()`：

1. 找 `enabled=1` 且 `next_at <= 现在` 的用户
2. 如果在免打扰时段，把 `next_at` 推到免打扰结束后
3. 否则：
   - 从 `pool_json` 随机选一句
   - 如果回复库是空的，按早晨/中午/下午/晚上/夜间用内置兜底句
   - 写入 `messages`
   - 向该用户所有 `devices` 发 Web Push
4. 把 `next_at` 排到下一次
5. 删除 7 天前的旧消息

### 手机收到推送

`sw.js` 的 `push` 事件会：

1. 解析推送内容
2. 如果 App 正在前台，给页面发 `postMessage`
3. 无论如何都调用 `showNotification()` 弹通知

App 在前台时直接把消息插进聊天；App 不在前台时，消息先留在 D1。你点通知或下次打开 App，`visibilitychange` / 启动逻辑会调用 `/api/inbox` 把未领取的消息补进聊天。

### 数据表

```text
users     一个 owner 的设置、回复库、下次发送时间
devices   所有已订阅设备的 endpoint / p256dh / auth
messages  已生成但还没被 App 领取的消息，7 天后清理
```

Worker 不保存聊天记录，只保存“待领取的主动消息”。

---

## 10. 常用运维命令

查看实时日志（测试推送时很有用）：

```powershell
npx wrangler tail
```

查看用户设置：

```powershell
npx wrangler d1 execute ovo-push --remote --command "SELECT enabled,next_at,partner_name,timezone,min_interval,max_interval,send_chance,quiet_start,quiet_end FROM users"
```

查看设备数：

```powershell
npx wrangler d1 execute ovo-push --remote --command "SELECT COUNT(*) AS n FROM devices"
```

查看待领取消息：

```powershell
npx wrangler d1 execute ovo-push --remote --command "SELECT id,text,created_at,pushed_at,read_at FROM messages ORDER BY id DESC LIMIT 10"
```

手动把下一次发送提前（调试用）：

```powershell
npx wrangler d1 execute ovo-push --remote --command "UPDATE users SET next_at = unixepoch() - 1 WHERE id='owner'"
```

然后等下一次 5 分钟 Cron。**测试完记得在 App 里重新保存一次设置，让它重新排期。**

清空测试消息：

```powershell
npx wrangler d1 execute ovo-push --remote --command "DELETE FROM messages"
```

清空测试设备：

```powershell
npx wrangler d1 execute ovo-push --remote --command "DELETE FROM devices"
```

更新 Worker 代码后重新部署：

```powershell
npx wrangler deploy
```

Secret 不需要重设，会保留。

---

## 11. 常见问题

### `unauthorized`

App 里的令牌和 Worker 的 `ACCESS_TOKEN` 不一致。

- 重新执行 `npx wrangler secret put ACCESS_TOKEN`
- 在 App 里重新填同一个令牌
- 点保存并开启

### `invalid_subscription`

浏览器返回的推送 endpoint 不在允许列表里。Worker 只接受：

- `*.push.apple.com`
- `*.googleapis.com` / `fcm.googleapis.com`
- `*.mozilla.com`
- `*.notify.windows.com`

正常 iPhone / Chrome / Edge 都不会触发。若出现，说明浏览器返回了异常 endpoint，换浏览器或换设备。

### 点保存后一直“连接中…”

常见原因：

1. 当前网络连不上浏览器的推送服务（国内网络访问 FCM 可能超时）
2. iPhone 没有添加到主屏幕
3. 浏览器不支持 Web Push

代码里已经加了 18 秒超时，不会无限转圈。换网络、换 iPhone 主屏 PWA 再试。

### `deviceCount` 是 0

说明订阅没有注册成功。看 `npx wrangler tail` 的日志，或在 App 里点“发送测试”，会提示具体错误。

### 测试通知能收到，但定时消息不来

按顺序查：

1. `enabled` 是否为 1
2. `next_at` 是否已经到时间（它是 Unix 秒）
3. 当前是否在免打扰时段
4. `poolCount` 是否为 0（0 也能发，会用兜底句）
5. `wrangler tail` 有没有 `cron push` 日志

### 以前能收，突然收不到

- 系统清理了通知权限：重新打开系统设置
- 订阅过期：App 里断开再重连
- `send-push` 返回 `gone`：Worker 会自动删除失效设备，App 重连会重新注册
- 改过 VAPID：所有旧订阅都会失效，必须每台设备断开重连

### 不想用了

App 里点 **断开**，会注销当前设备并关闭服务端 `enabled`。

彻底删除：

```powershell
npx wrangler delete
npx wrangler d1 delete ovo-push
```

---

## 12. 安全与边界

- `ACCESS_TOKEN`、`VAPID_PRIVATE_KEY` 只放 Cloudflare Secret，**不要写进 `index.html`、JS、README 或 GitHub**
- Worker 地址可以公开，令牌不可以
- 每个用户单独部署，不要把自己的令牌给别人
- Worker 的 CORS 是 `*`，但所有业务接口都要求 `X-Ovo-Token`；没有令牌无法注册、读消息或改设置
- D1 只绑定在 Worker 内部，不对外网开放
- 这套方案只负责“把主动消息推到手机”，不替代原有的页面内通知；两者可以同时开
- 免费额度足够个人使用；如果你要发给很多用户，让他们各自部署，不要共用一套

---

## 13. 一页速查

```powershell
cd D:\projects\ovo\cloudflare
npm install
npx wrangler login
npx wrangler d1 create ovo-push
# 把 database_id 填进 wrangler.toml
npm run vapid
npx wrangler d1 execute ovo-push --remote --file=./schema.sql
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler secret put ACCESS_TOKEN
npx wrangler deploy
```

然后在 Love：

```text
设置 → 数据管理 → 通知与关于 → Cloudflare 后台保活
填 Worker 地址 + 访问令牌
保存并开启 → 允许通知 → 发送测试 → 同步回复库
```

---

*最后更新：2026-12-22*
