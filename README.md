# 每日雅思词汇 · 云端自动推送（GitHub Actions）

电脑关机也能每天自动推送「冬季雪景 3:4 竖版卡片」到两个钉钉群（春3答疑群、🍔私域运营）。
定时、渲染、图片公网托管、加签推送、去重台账全部在 GitHub 云端完成，不依赖本机。

## 工作原理

```
每天北京时间 12:00（UTC 04:00）
  └─ GitHub Actions 触发
       ├─ 读 ledger.md 得最大 Day → Day+1
       ├─ 从 bank.json 取当日 5 词 + 1 写作金句 → 写 words.json
       ├─ cloud-render.js 渲染 card.png（1242×1656，复用 bg.png）
       ├─ 提交 cards/dayN.png 到仓库并 push → 得到 commit SHA
       ├─ 生成公网图片 URL（jsDelivr，锁定 commit）并探测可达
       ├─ 加签后以 markdown 图片推送两个群
       └─ 双群均成功后追加 ledger.md 并 push
```

## 上线步骤（仅需一次）

### 1. 在两个群各建一个自定义机器人

- 群设置 → 机器人 → 添加机器人 → 自定义机器人
- 名称建议「每日雅思词汇」
- **安全设置选「加签」**（推荐；若选「自定义关键词」，填 `每日雅思词汇` 也可，脚本会自动兼容）
- 复制两条 **Webhook 地址** 与两个 **加签 Secret**

### 2. 创建 GitHub 仓库并上传本目录

- 新建仓库（建议 Private，避免词库与 Webhook 配置外泄；注意 Private 仓库的 jsDelivr 无法匿名访问，如需 Private 请改用下方「图片 CDN 备选」）
- 将本目录全部文件（含隐藏目录 `.github/`）推送到仓库 `main` 分支
- 需在仓库 Settings → Actions → General → Workflow permissions 勾选 **Read and write permissions**（脚本需提交图片与台账）

### 3. 配置 Secrets

仓库 Settings → Secrets and variables → Actions → New repository secret，添加 4 项：

| Name | 值 |
|---|---|
| `DING_WEBHOOK_1` | 春3答疑群机器人 Webhook |
| `DING_SECRET_1` | 春3答疑群加签 Secret（关键词模式留空） |
| `DING_WEBHOOK_2` | 🍔私域运营群机器人 Webhook |
| `DING_SECRET_2` | 🍔私域运营群加签 Secret（关键词模式留空） |

### 4. 手动试跑

Actions 标签 → 选择「每日雅思词汇·双群图片推送」→ Run workflow。
确认两群收到 Day 4 卡片、且 `ledger.md` 追加了 Day 4 记录，即上线成功。此后每天 12:00 自动运行。

## 命令行一键部署（推荐，需安装 GitHub CLI `gh`）

若已安装 `gh` 并登录，可用 `setup.sh` 一次完成「建公开仓库 + 上传 + 配 4 个 Secrets」：

1. 安装并登录 `gh`（Windows：`winget install GitHub.cli`；登录：`gh auth login`，按提示用浏览器授权）
2. 复制 `.env.example` 为 `.env`，填入 `REPO_NAME` 与 4 个机器人凭据（`.env` 已被 `.gitignore` 忽略，不会上传）
3. 在 Git Bash 中运行 `bash setup.sh`
4. 运行 `gh workflow run daily-ielts.yml` 手动试跑，`gh run watch` 查看结果

## 图片公网 URL 说明

- 默认使用 jsDelivr 且锁定 commit SHA：`https://cdn.jsdelivr.net/gh/{owner}/{repo}@{sha}/cards/dayN.png`，避免分支缓存延迟、每天文件名独立无冲突。
- **若仓库设为 Private**：jsDelivr 无法匿名读取私有仓库，需二选一：
  1. 仓库设为 Public（词库内容公开，Webhook 与 Secret 仅存于 Secrets，不泄露）；或
  2. 在 workflow 的 `env` 中增加 `IMG_CDN: https://raw.githubusercontent.com/{owner}/{repo}@{sha}/{file}` 并配合其他可用图床。
- 钉钉服务器需能访问图片 URL；脚本内置最长 4 分钟可达性探测，首次回源可能需数十秒。

## 词库维护

- `bank.json` 已预置 **Day 4–Day 43 共 40 天、200 个不重复高频词**（覆盖教育、科技、环境、社会、经济、健康、法治、心理、贸易、能源、文化、治理等学术话题，每日 5 词 + 1 写作金句），与历史 Day 1–3 完全去重，可供约 40 天自动推送。
- 词库耗尽后任务会报错并停止（不会重复推送），按 `bank.json` 现有结构追加新日条目即可；追加前请对照 `ledger.md` 去重。
- 每日条目结构：`day`、`slogan`、`summary`、`writing{topic,en,cn,highlight}`、`words[5]{word,phonetic,pos,meaning,emoji,collocations,example,exampleCn,ielts,syn}`。

## 文件说明

| 文件 | 作用 |
|---|---|
| `.github/workflows/daily-ielts.yml` | 定时与手动触发、安装中文字体与 Chromium |
| `main.js` | 主控：选词、渲染、提交、推送、更新台账 |
| `cloud-render.js` | Linux 适配渲染器（视觉模板与原 `ielts_card/render.js` 一致） |
| `send.js` | 钉钉加签、markdown 图片推送、图片 URL 可达性探测 |
| `bank.json` | 预生成词库 |
| `ledger.md` | 云端去重台账（含 Day 1–3 历史） |
| `bg.png` | 冬季雪景背景（与原目录一致） |

## 故障处理

- 某群推送失败：脚本会报错且**不更新台账**，修复 Webhook/Secret 后在 Actions 手动重跑同一天，不会重复发成功群以外的词。
- 图片 URL 不可达：确认仓库可见性（Public）与 `IMG_CDN` 配置；钉钉对 `cdn.jsdelivr.net` 通常可达。
- 定时延迟：GitHub Actions 空闲仓库的 `schedule` 可能延迟数分钟，属平台特性。
