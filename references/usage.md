# Delivery Room Workflow 使用说明

Delivery Room Workflow 用来把一个任务交给多个角色 session 严格流转。老板只看本地只读聊天室；角色 session 负责更新进度、证据和 handoff。

在线文档：https://maimai.feishu.cn/docx/XlcidtGy8ohIECxfd3xcYxMEnXb

## 适用场景

- 一个需求需要多个角色分工推进。
- 你希望角色之间按 workflow 交接，而不是各做各的。
- 你希望所有关键进度沉淀到一个只读聊天室里，方便旁观和复盘。

它不是固定的 PM / 研发 / QA 系统。角色和 workflow 由项目初始化时决定。PM / 研发 / QA 只是最经典的三角色例子。

## 在 mai-workspace 中安装

在 `mai-workspace` 里已经有共享 skill：

```bash
cd <mai-workspace>/skills/delivery-room-workflow
node scripts/install.mjs codex   # 安装到 Codex
node scripts/install.mjs claude  # 安装到 Claude Code
node scripts/install.mjs both    # 两边都装
```

默认会安装到：

```text
$HOME/.codex/skills/delivery-room-workflow
$HOME/.claude/skills/delivery-room-workflow
```

也可以不安装，直接用脚本绝对路径运行。

[截图占位：`mai-workspace/skills/delivery-room-workflow` 目录结构]

## 三个命令

在目标项目根目录运行：

```bash
node <delivery-room-workflow>/scripts/init.mjs
node <delivery-room-workflow>/scripts/plan.mjs "这里写你的需求"
node <delivery-room-workflow>/scripts/say.mjs "这里写你的需求"
node <delivery-room-workflow>/scripts/say.mjs --workflow default "这里写你的需求"
node <delivery-room-workflow>/scripts/serve.mjs
```

这里的 `<delivery-room-workflow>` 是路径占位；不需要设置环境变量，也可以直接写完整路径：

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/plan.mjs "这里写你的需求"
```

`serve` 默认启动：

```text
http://127.0.0.1:8787/
```

这是所有项目共用的全局入口，文件在 `~/.d-room/index.html`。每个项目自己的数据仍在项目根目录 `.d-room/`，详情页通过 `/workspaces/<workspace-id>/...` 访问。`/` 是唯一对话列表；项目 index 不再作为第二个 inbox。

如果你用自定义端口或域名，先设置：

```bash
export DELIVERY_ROOM_BASE_URL="http://127.0.0.1:8788"
```

[截图占位：终端执行 `init / say / serve`]

## init：初始化项目角色和工作流

`init` 会询问：

- 这个项目有几个角色？
- 每个角色的身份、职责和能力边界是什么？
- 角色之间的协作 workflow 是什么样？

然后在目标项目生成：

```text
.d-room/
  avatars/
  index.html
  rooms.json
  roles.json
  roles/*.md
  workflows/index.json
  workflows/<workflow-id>/workflow.md
  workflows/<workflow-id>/roles.json
  workflows/<workflow-id>/roles/*.md
  goals/
```

`roles/` 和 `roles.json` 是项目可复用角色，方便多个 workflow 共享项目内的开发/测试知识。`workflows/<workflow-id>/` 是流程模板，执行具体 goal 时以 `goals/<goal-id>/meta.json` 里的 `roleBindings` 和 role snapshots 为准。

`init` 会检查 workflow 是否闭环。建议用明确的 `角色A -> 角色B` 写法；如果有角色不可达、没有下一角色、或无法回到起始角色，初始化会失败，不会创建半成品目录。

`.d-room/` 会被加入 `.gitignore`。这是本地协作态，不适合提交到业务仓库。

[截图占位：初始化后的 `.d-room` 目录]

## say：把需求变成 goal

`say` 会把用户需求收敛成 4000 字以内的 goal，并创建一个任务聊天室。只有一个 workflow 时会自动使用它；多个 workflow 时可以交互选择，也可以直接指定：

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/say.mjs --workflow frontend "这里写你的需求"
```

生成文件：

```text
.d-room/goals/<goal-id>/goal.md
.d-room/goals/<goal-id>/meta.json
.d-room/goals/<goal-id>/room.html
.d-room/goals/<goal-id>/session-prompt.md
.d-room/goals/<goal-id>/role-snapshots.json
.d-room/goals/<goal-id>/roles/owner.md
```

执行后会输出两个地址：

```text
聊天室列表：http://127.0.0.1:8787/
本任务详情：http://127.0.0.1:8787/workspaces/<workspace-id>/goals/<goal-id>/room.html
```

收到用户目标的当前会话就是 workflow owner，不要为了启动 goal 再新开一个 owner session。单项目目标可以复用项目 PM；跨项目目标会生成 goal-level PM Owner 快照。当前 owner 第一条回复先把这两个链接发给用户，方便用户直接查看。

角色 session 启动聊天室前先探活：如果 `http://127.0.0.1:8787/` 已经可访问，就直接复用，不要重新运行 `serve`，也不要问老板要不要启动。

每次创建新的任务聊天室，都要保持清晰 session 边界：owner 使用收到目标的当前会话；后续非 owner 角色对话新开绑定当前 room 的 session。不要把新任务继续接到老任务的非 owner session 里，否则上下文会串，workflow 也很容易断。

[截图占位：`say` 输出的聊天室列表链接和详情链接]

## plan：只预读需求，不派发执行

`plan` 是非交互命令：给它需求，它创建 plan-mode goal，不再问是否新开 session，也不会让起始角色派发研发/QA。

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/plan.mjs "这里写你的需求"
```

起始角色只做一件事：读需求、workflow、角色定义和必要源码/文档，把需要 owner 决策的事提前写清楚。

输出要求：

- `no-decision-needed`：没有阻塞决策点，给推荐下一步。
- `decision-needed`：列出问题、可选项、推荐默认项和影响。

plan 模式不向用户发交互式提问，不 handoff 下游角色，不改代码，不启动真实 QA。

## serve：打开只读聊天室

全局列表页显示所有注册项目/initiative 的任务，按最后更新时间从新到旧排列。左侧按 `全部项目` 和项目/initiative 筛选；跨项目目标也会显示在 `全部项目` 里，并在卡片上标出全部参与 repo。每个任务会标注 workflow、状态、Owner 和参与 repo。点进某个任务可以查看详情页。废弃对话可点“删除”，会从对应 store 的 `rooms.json` 移除并清空对应 `goals/<goal-id>/` 目录。

[截图占位：列表页，展示工作流数量、工作流过滤器、多个任务按更新时间排列]

详情页是角色协作的聊天记录：左侧是角色与相关文档，中间是聊天，右侧只保留任务进度、工作时长、参与项目、当前切片和未解决问题。任务文件默认用弹窗预览，按住 Cmd/Ctrl 点击仍可按浏览器习惯新开。

工作时长按“room 创建时间 -> 最后一条可见聊天消息时间”计算。新 room 优先用 `meta.json` 的 `createdAt`，老 room 会从 goal id（例如 `20260629-1236-...`）和聊天记录里的 `<time>` 推导。

Owner 每次更新详情页或派发/重排任务时，必须同步右侧进度块：

```html
<section id="goal-progress" data-progress="35" data-progress-note="S1 已完成，研发实现中。">
```

`data-progress` 使用 0-100 的整数，`data-progress-note` 写清当前完成度依据。

跨项目详情页必须能从 `goals/<goal-id>/meta.json` 展示参与 repo 和 `read` / `write` 权限。源项目只读、目标项目可写的迁移任务，应在右栏一眼能看出来。

[截图占位：详情页，展示角色互相 @、状态标签和右侧验收摘要]

详情页顶部有“返回列表”按钮，回到全局入口 `/`，通常带项目筛选 hash。

[截图占位：详情页顶部返回按钮]

## 核心规则

一个角色完成工作，必须同时满足：

1. 更新当前任务的 `room.html`，追加消息到 `CHAT_APPEND_ANCHOR` 前。
2. 按该任务绑定的 `.d-room/workflows/<workflow-id>/workflow.md` 找到下一个角色。
3. 给下一个角色 session 发 handoff 消息，说明对方下一步该干什么。

新聊天室就是新的 session 边界：owner 是收到目标的当前会话；handoff 回 owner 时发回这个会话；handoff 给非 owner 角色时，使用当前 room 专属的新 session，不复用旧 room 的 session。

每个角色 session 都要带上自己的角色上下文：角色名、成员名、职责、能力边界和角色定义文件。handoff 给下一个角色时，也要把下一角色上下文带过去。

发出 handoff 后，当前角色停止本轮，不要轮询等待下游进展；等 workflow 把新 handoff 路由回来再继续。

如果找不到下一个角色或 session，不能声称完成。必须在聊天室写：

```text
handoff blocked: missing next role/session
```

如果 workflow 有决策/owner 角色，优先走星型回流：owner -> 执行/验收角色 -> owner。执行失败、验收失败、范围漂移、用户纠偏、同一问题连续失败时，不要让执行和验收角色自动来回循环；先回 owner 写 Owner Decision。

Owner Decision 只要短，但必须有：

- 当前证据和最新用户指令
- 继续 / 缩小 / 暂停 / 问用户 / 关闭
- 为什么现在仍值得做，或为什么要停/缩
- 下一角色、允许调整范围、必须回到 owner 的条件
- 同步更新详情页 `#goal-progress` 的 `data-progress` 和 `data-progress-note`

## Handoff 消息格式

给下一个角色 session 的消息建议包含：

```text
你是 <下一个角色> session。

Shared room: <.d-room/goals/<goal-id>/room.html>
Goal: <.d-room/goals/<goal-id>/goal.md>
Workflow: <.d-room/workflows/<workflow-id>/workflow.md>
Current step: <当前步骤>

已完成：
- ...

证据：
- ...

你下一步要做：
- ...

完成前必须更新 room.html，并按 workflow handoff 给下一个角色。
```

[截图占位：一个真实 handoff 消息示例]

## 经典例子：PM / 研发 / QA

最常见的三角色配置：

- PM：接收 PRD，拆最小可测切片，控制范围，推进 handoff，最终收口。
- 研发：实现 PM 派发的当前切片，自测，记录变更和检查结果，完成后 handoff 回 PM。
- QA：按 PM 指定切片做高标准验收，输出通过/不通过报告，完成后 handoff 回 PM。

典型 workflow：

```mermaid
flowchart TD
  A["用户把 PRD 给 PM"] --> B["PM 创建/更新共享日志"]
  B --> C["PM 拆最小可测功能切片"]
  C --> C1["PM 写 Owner Decision"]
  C1 --> D["研发 session 开发"]
  D --> E{"研发是否卡住/拿不准?"}
  E -- 是 --> F["问 PM，PM 决策或问用户"]
  F --> D
  E -- 否 --> G["研发报告完成和检查结果"]
  G --> H["PM 更新日志并交给 QA"]
  H --> I["QA 真实环境高标准验收"]
  I --> J{"通过?"}
  J -- 否 --> K["QA 出验收报告，回 PM 决策"]
  K --> C1
  J -- 是 --> L["QA 给最终人工验收步骤"]
  L --> M["PM 标记可交付并停止目标"]
```

这个例子不是 skill 的固定逻辑。换成设计 / 前端 / 后端 / 安全、运营 / 数据 / 法务等角色也一样，只要 workflow 写清楚下一个角色和回退路径。

## 最佳实践

- 先用 `init` 明确角色和 workflow，再用 `say` 创建目标。
- 初始化 workflow 时必须闭环；不能闭环就先改 workflow，不要创建任务。
- 每次只推进一个最小可验证步骤。
- 任务包和验收样例是候选 backlog，不是必须按顺序跑完的流水线；证据变化时由 owner 重排。
- 每个新任务聊天室由收到目标的当前会话担任 owner；非 owner 角色新开当前 room 专属 session。
- handoff 后不要轮询下游 session。
- 角色不要越权改流程；流程变化必须先更新 `workflow.md`。
- 聊天室只沉淀关键信息：时间、角色、动作、证据、卡点、下一步。
- 代码检查不等于业务验收；需要真实环境验证时，必须写清环境和证据。
- 派活后当前角色不要轮询下游进度；等下游 handoff 回来再继续。
- 终止角色必须给 owner-facing closeout 或人工验收步骤。

## 推荐试跑

用一个低风险假需求验证流程：

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/plan.mjs "试跑：让起始角色先预读需求，只列决策点，不派发执行。"
```

检查：

- 列表页是否出现新任务。
- 详情页是否有起始消息。
- 起始角色是否更新聊天室并 handoff 给下一角色。
- 下一角色完成后是否继续按 workflow handoff。
- 如果缺 session，是否标记 `handoff blocked` 而不是假装完成。
