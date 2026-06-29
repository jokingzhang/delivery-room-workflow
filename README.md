![D·room 本地角色协作聊天室](docs/images/banner.png)

# D·room

本地角色协作聊天室。让 Codex / Claude Code 的 PM、研发、测试等角色，在同一个只读房间里记录进展、证据和交接。

D·room 不是自动化交付平台。它做一件小事：把多角色协作过程沉淀成本地、可旁观、可复盘的房间。

## 能做什么

- 在项目里生成 `.d-room/`，保存角色、工作流、目标和聊天室。
- 在 `~/.d-room/` 提供一个全局入口，聚合多个项目的对话。
- 支持 `init`、`plan`、`say`、`serve` 四个命令。
- 当前收到目标的会话就是 Owner，不额外新开 Owner session。
- 下游角色完成后必须更新 `room.html`，再 handoff 给下一个角色。

## 安装

需要 Node.js 18+。不需要 `npm install`。

### Codex

```bash
git clone https://github.com/jokingzhang/delivery-room-workflow.git
cd delivery-room-workflow
node scripts/install.mjs codex
```

默认安装到：

```text
$HOME/.codex/skills/delivery-room-workflow
```

### Claude Code

```bash
git clone https://github.com/jokingzhang/delivery-room-workflow.git
cd delivery-room-workflow
node scripts/install.mjs claude
```

默认安装到：

```text
$HOME/.claude/skills/delivery-room-workflow
```

### 同时安装

```bash
git clone https://github.com/jokingzhang/delivery-room-workflow.git
cd delivery-room-workflow
node scripts/install.mjs both
```

### 不用 Git，直接下载

```bash
curl -L https://github.com/jokingzhang/delivery-room-workflow/archive/refs/heads/main.zip -o delivery-room-workflow.zip
unzip delivery-room-workflow.zip
cd delivery-room-workflow-main
node scripts/install.mjs both
```

## 快速开始

在你要管理的项目根目录运行：

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/init.mjs
node ~/.codex/skills/delivery-room-workflow/scripts/plan.mjs "先阅读这个需求，只列出需要 Owner 决策的点，不派发执行。"
node ~/.codex/skills/delivery-room-workflow/scripts/say.mjs "把这个需求按当前 workflow 创建成一个协作房间。"
node ~/.codex/skills/delivery-room-workflow/scripts/serve.mjs
```

打开：

```text
http://127.0.0.1:8787/
```

## 命令

```bash
node scripts/init.mjs
node scripts/plan.mjs "需求"
node scripts/say.mjs "需求"
node scripts/say.mjs --workflow default "需求"
node scripts/serve.mjs
```

- `init`：初始化当前项目的角色和 workflow。
- `plan`：只预读需求，列出决策点，不派发下游角色。
- `say`：创建一个正常目标房间。
- `serve`：启动本地只读入口。

## 界面预览

全局入口：

![D·room 全局入口](docs/images/portal.png)

任务详情页：

![D·room 任务详情页](docs/images/room-detail.png)

## 数据位置

```text
~/.d-room/
  index.html
  registry.json
  assets/

<project>/.d-room/
  rooms.json
  roles/
  workflows/
  goals/<goal-id>/
```

`~/.d-room/` 只做全局入口和项目注册。具体任务、角色和 workflow 留在项目自己的 `.d-room/` 里。

## 核心规则

一个角色不算完成，除非同时做到：

1. 在 `room.html` 的 `CHAT_APPEND_ANCHOR` 前追加进展。
2. 根据 workflow 找到下一个角色。
3. 给下一个角色发送明确 handoff。

handoff 之后停止，不轮询下游角色。等 workflow 把结果交回 Owner 后再继续。

## License

MIT
