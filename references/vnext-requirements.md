# D-room vNext 需求设计草案

这份文档用于沉淀本轮讨论出的新需求，作为后续改造 D-room 脚本和文档前的基线。它是需求/设计草案，还不是完整实现说明。

## 1. 产品方向

D-room 应该像一个本地多项目协作客户端：

- `~/.d-room/` 只做全局入口。
- 项目或 initiative 工作区负责保存自己的房间详情、角色、工作流和目标。
- 全局入口负责聚合和筛选房间，不负责承载所有协作细节。

不要再出现两个相互竞争的任务列表入口。`http://127.0.0.1:8787/` 是用户面对的唯一对话列表。项目页可以展示项目配置、角色、工作流和本地元信息，但不应该继续作为第二个对话 inbox。

## 2. 存储模型

全局根目录：

```text
~/.d-room/
  index.html
  registry.json
  assets/
```

全局根目录职责：

- 渲染唯一全局入口。
- 注册已知项目和 initiative 工作区。
- 聚合所有已注册 room store 的房间卡片。
- 提供 `全部项目`、`maimai_node`、`maimai_react_native` 等筛选入口。

全局根目录不保存普通任务的 `goal.md`、`room.html`、workflow 或 role 明细。

项目 room store：

```text
<project>/.d-room/
  meta.json
  rooms.json
  roles/
  workflows/
  goals/<goal-id>/
```

当某个项目是明确交付方时，使用项目 room store。即使另一个项目是只读参考，也不需要把详情放到全局根目录。

Initiative room store：

```text
<local-initiative-workspace>/.d-room/
  meta.json
  rooms.json
  roles/
  workflows/
  goals/<goal-id>/
```

当多个项目都需要写代码，且没有自然主项目时，创建一个本地 initiative 工作区并注册到全局入口。不要把 initiative 详情直接放到 `~/.d-room/goals`，`~/.d-room` 继续只做 portal。

## 3. 入口和导航

要求：

- `http://127.0.0.1:8787/` 是唯一对话列表。
- 左侧边栏展示 `全部项目` 加项目/initiative 条目；跨项目目标必须出现在 `全部项目` 中。
- 工作流仍然在项目或 initiative 内管理。
- 房间详情页的“返回列表”回到 `/`，最好带筛选 hash，例如 `/#maimai-next-ai-fdca104c`。
- 房间详情页的任务文件用弹窗预览，避免用户为了看 `goal.md`、`workflow.md` 离开当前聊天上下文。
- 跨项目房间详情页必须展示参与 repo 和 read/write 权限。
- `/workspaces/<id>/index.html` 不应继续作为第二个任务 inbox。它可以重定向到 `/#<workspace-id>`，也可以降级为项目配置页。
- 浏览器自动编码后的中文路径必须能正常访问。

## 4. Goal / Role / Workflow 映射

心智模型：

```text
goal = 一次具体用户需求
role = 可复用的项目角色或 goal 角色
workflow = 可复用流程模板，流程里引用角色槽位
goal.roleBindings = 本次 goal 绑定的具体角色文件/角色实例
```

Role 不应该被 workflow 私有化。项目 role 可以被多个 workflow 复用，因为 role 代表的是对项目的熟悉度、开发习惯和测试边界。

Workflow 只引用角色槽位，例如：

```text
owner -> nodeDev -> rnDev -> qa -> owner
```

具体角色由 goal 绑定：

```json
{
  "workflowId": "node-rn-joint",
  "roleBindings": {
    "owner": "goals/<goal-id>/roles/owner.md",
    "nodeDev": "/Users/zhangboxuan/dev/maimai_node/.d-room/roles/node-dev.md",
    "rnDev": "/Users/zhangboxuan/dev/maimai_react_native/.d-room/roles/rn-dev.md",
    "qa": "/Users/zhangboxuan/dev/maimai_react_native/.d-room/roles/qa.md"
  }
}
```

创建 goal 时要把绑定角色快照到 goal 目录。这样后续项目可复用 role 改了，老 room 仍然能解释当时是按什么角色边界执行的。

推荐 goal 文件结构：

```text
goals/<goal-id>/
  goal.md
  meta.json
  room.html
  session-prompt.md
  roles/
    owner.md
  role-snapshots.json
```

## 5. PM Owner 模型

Owner 分两种情况：

1. 单项目 goal：如果项目里有 PM role，就使用项目 PM。
2. 跨项目 goal：为本次 goal 生成一个 goal-level PM Owner 实例。

不要创建一个永久的“公共 PM”，也不要假设它懂所有项目。可以有共享 Owner 模板，但创建任务时要快照成这个 goal 的具体 Owner。

Owner 职责：

- 维护 goal 边界和红线。
- 选择并绑定参与项目和角色。
- 控制跨 repo 写入顺序。
- 收集各项目 Dev/QA 的证据。
- 派发或重派前写 Owner Decision。
- 每次更新详情页时同步任务进度，维护 `room.html` 里的 `#goal-progress`。
- 判断继续、缩小、暂停、问用户或关闭。

项目 Dev 和 QA 继续跟项目走，因为每个项目的开发流程、构建流程和测试流程都不一样。

## 6. Session 规则

保持已经确认的 session 规则：

- 收到用户目标的当前 session 就是 Owner session。
- 不要为了启动 goal 再新建一个 Owner session。
- Owner 不轮询下游角色。
- 下游角色干完后把信息 handoff 回来。
- 只有非 Owner 角色需要为同一个 room 新开干净 session。
- 一个角色不算完成，除非它更新 `room.html`、按 workflow 找到下一个角色，并发送 handoff。

## 7. Plan 模式

Plan 模式是需求预读：

- 不问交互式问题。
- 不派发下游角色。
- 不开始实现。
- 不运行真实 QA。
- 只写 `no-decision-needed` 或 `decision-needed`，并给出选项、推荐项和影响。

这个模式用来让 Owner 提前暴露决策点，避免刚开始就烧下游 session 和 token。

## 8. 示例

### 8.1 单项目

任务：修复 `maimai_node` 的一个业务行为。

```text
store:
  /Users/zhangboxuan/dev/maimai_node/.d-room/

repos:
  maimai_node: write

workflow:
  owner -> nodeDev -> nodeQa -> owner

roleBindings:
  owner: maimai_node.roles/pm
  nodeDev: maimai_node.roles/node-dev
  nodeQa: maimai_node.roles/qa
```

这个场景下，PM 可以沉淀在项目里，因为需求、实现、验收都在同一个项目内闭环。

### 8.2 多项目：maimai_node + maimai_react_native

任务：后端 API 和 RN 客户端都需要改。

如果某个项目明显负责最终交付，就把 room 存在该项目。如果两个项目是平等交付方，就创建本地 initiative 工作区，并注册到全局入口。

```text
store:
  <local-initiative-workspace>/.d-room/

repos:
  maimai_node: write
  maimai_react_native: write

workflow:
  owner -> nodeDev -> rnDev -> nodeQa -> rnQa -> owner

roleBindings:
  owner: goals/<goal-id>/roles/owner.md
  nodeDev: maimai_node.roles/node-dev
  rnDev: maimai_react_native.roles/rn-dev
  nodeQa: maimai_node.roles/qa
  rnQa: maimai_react_native.roles/qa
```

Owner 是本次 goal 的 PM Owner 实例。不要默认让 `maimai_node` 的 PM 或 `maimai_react_native` 的 PM 变成跨项目总负责人。

### 8.3 代码逻辑迁移：RN -> RN-OH

任务：`/Users/zhangboxuan/dev/maimai_react_native_oh` 迁移 `/Users/zhangboxuan/dev/maimai_react_native` 的 RN 打包 patch 逻辑。

```text
store:
  /Users/zhangboxuan/dev/maimai_react_native_oh/.d-room/

repos:
  maimai_react_native: read
  maimai_react_native_oh: write

workflow:
  owner -> sourceRnDev -> ohDev -> ohQa -> owner

roleBindings:
  owner: goals/<goal-id>/roles/owner.md
  sourceRnDev: maimai_react_native.roles/rn-dev
  ohDev: maimai_react_native_oh.roles/rn-oh-dev
  ohQa: maimai_react_native_oh.roles/qa
```

源 RN 开发负责解释源项目逻辑和迁移风险，只读源项目。RN-OH 开发负责迁移实现。QA 跟 RN-OH 项目走，因为最终交付在 RN-OH。

## 9. 后续最小实现顺序

建议按这个顺序推进：

1. 详情页“返回列表”统一回全局入口。
2. 停止把项目 index 页展示成第二个任务 inbox。
3. 给 goal `meta.json` 增加 `repos`、`roleBindings`、`roleSnapshots`。
4. 为跨项目 room 增加 goal-level Owner 模板和快照。
5. 支持 initiative 工作区注册，但不要把详情直接存到 `~/.d-room/goals`。
6. 全局入口卡片展示所有参与 repo，而不是只展示存储 workspace。
7. 更新 `init`、`say`、`plan` 和 handoff prompt，让它们理解角色槽位和 goal 绑定。

## 10. 暂不做

除非后续有明确证据，否则先不做：

- 中央数据库。
- 把所有 goal 详情迁移到 `~/.d-room/goals`。
- 一个永久公共 PM 角色负责所有跨项目任务。
- 复杂权限系统或多用户登录。
- 跨 repo 自动并行写代码。
