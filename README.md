![D·room 本地角色协作聊天室](docs/images/banner.png)

# D·room

本地角色协作聊天室。让 Codex / Claude Code 的 PM、研发、测试等角色，在同一个只读房间里记录进展、证据和交接。

D·room 不是自动化交付平台。它做一件小事：把多角色协作过程沉淀成本地、可旁观、可复盘的房间。

## 安装

需要 Node.js 18+。不需要 `npm install`。

### Codex

```bash
git clone https://github.com/jokingzhang/delivery-room-workflow.git
cd delivery-room-workflow
node scripts/install.mjs codex
```

### Claude Code

```bash
git clone https://github.com/jokingzhang/delivery-room-workflow.git
cd delivery-room-workflow
node scripts/install.mjs claude
```

### 同时安装

```bash
git clone https://github.com/jokingzhang/delivery-room-workflow.git
cd delivery-room-workflow
node scripts/install.mjs both
```

不用 Git 也可以直接下载：

```bash
curl -L https://github.com/jokingzhang/delivery-room-workflow/archive/refs/heads/main.zip -o delivery-room-workflow.zip
unzip delivery-room-workflow.zip
cd delivery-room-workflow-main
node scripts/install.mjs both
```

## 使用

一般只有两步，而且都用自然语言调用。

### 1. 初始化项目

在你要管理的项目里，让 Codex / Claude Code 使用这个 skill 初始化角色和 workflow：

```text
使用 $delivery-room-workflow 初始化当前项目。
角色包括 PM、研发、测试。
PM 负责拆解目标、控制范围和 Owner 决策；
研发负责实现和自测；
测试负责验收、证据沉淀和质量把关。
工作流是 PM -> 研发 -> PM -> 测试 -> PM。
```

初始化后，项目里会出现 `.d-room/`，保存角色、workflow 和后续目标房间。

### 2. 执行一个目标

之后直接描述目标，让 skill 创建房间并按 workflow 推进：

```text
使用 $delivery-room-workflow 执行目标：
把当前项目的登录页错误提示改得更清楚，并让测试给出验收结论。
```

如果你只想先看风险和需要决策的点，不想立刻派发执行，可以这样说：

```text
使用 $delivery-room-workflow 的 plan 模式预读这个目标：
把当前项目的登录页错误提示改得更清楚。
先列出需要我决策的点，不要开始实现。
```

## 打开聊天室

启动本地只读入口：

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/serve.mjs
```

打开：

```text
http://127.0.0.1:8787/
```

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
