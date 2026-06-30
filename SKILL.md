---
name: delivery-room-workflow
description: Run a generic role-based delivery workflow with a local read-only "D·room开发聊天室" app, project-generated roles/workflow, goal rooms, and strict session handoff between workflow roles.
---

# Delivery Room Workflow

Use this skill when the user wants several role sessions to push a project forward through a shared read-only chat room.

The skill is business-agnostic: it does not define fixed roles or a fixed workflow. Each project defines its own roles and workflow during `init`.
All projects use a single user-level entrance at `~/.d-room/`; each project stores its own task data in `<project>/.d-room/`.

For user-facing setup, usage, and best-practice guidance, read `references/usage.md`.
Before implementing the next cross-project or role/workflow model revision, read `references/vnext-requirements.md`.
When creating or improving role files, read `references/role-templates.md` and use those templates only as additive role stances.
Online usage doc: https://maimai.feishu.cn/docx/XlcidtGy8ohIECxfd3xcYxMEnXb

## Surface

- Global entrance: `~/.d-room/index.html`, titled `D·room 全局入口`.
- Project page: `.d-room/index.html`, titled `D·room开发聊天室`; through `serve`, `/workspaces/<workspace-id>/index.html` redirects back to the global entrance filter instead of acting as a second inbox.
- Project detail page: `.d-room/goals/<goal-id>/room.html`.
- Common role config: `.d-room/roles/*.md` and `.d-room/roles.json`.
- Workflow index: `.d-room/workflows/index.json`.
- Workflow-scoped config: `.d-room/workflows/<workflow-id>/workflow.md`, `.d-room/workflows/<workflow-id>/roles/*.md`, and `.d-room/workflows/<workflow-id>/roles.json`.
- Room index: `.d-room/rooms.json`.
- Local delete action: list page can delete a room from `rooms.json` and remove its `goals/<goal-id>/` directory through `serve`.
- Cross-project goals are listed in the global `全部项目` view and show all participating repos on the room card.
- Detail pages preview task files in a dialog, show project docs referenced by the goal/chat, show participating repos/read-write access, and display elapsed work time from room creation to the latest visible chat message.

## vNext Model

Use `~/.d-room/` only as the global portal and registry. Keep room details, goals, roles, and workflows in the owning project or local initiative workspace.

Use this mapping:

- `goal`: one concrete user demand.
- `role`: reusable project role or goal-level role.
- `workflow`: reusable flow template that names role slots.
- `goal.roleBindings`: the concrete roles/files used by this goal.

Project Dev/QA roles should live with the project because each project has different build, test, and delivery habits. Workflow files should reference role slots; goal `meta.json` binds those slots to concrete role files and stores `repos`, `roleBindings`, and `roleSnapshots`.

Owner rules:

- Single-project goal: use the project PM/Owner role when available.
- Cross-project goal: create a goal-level PM Owner snapshot in `goals/<goal-id>/roles/owner.md`.
- Do not create a permanent public PM role that silently owns every cross-project task.

Storage choice:

- Single clear delivery project: store the room in `<project>/.d-room/`.
- Code migration with source read-only and target writeable: store the room in the target project.
- Multiple write projects with no natural owner: create a local initiative workspace and register its `.d-room/`; do not store room details directly under `~/.d-room/goals`.

## Commands

Install this skill once, or run it directly from a shared checkout.

```bash
# from the delivery-room-workflow skill directory
node scripts/install.mjs codex
node scripts/install.mjs claude
node scripts/install.mjs both
```

Installer defaults:

- Codex: `${CODEX_SKILLS_DIR}` or `${CODEX_HOME:-$HOME/.codex}/skills`
- Claude Code: `${CLAUDE_SKILLS_DIR}` or `${CLAUDE_HOME:-$HOME/.claude}/skills`

Run task commands from the project root with the installed script path. No environment variable is required.

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/init.mjs
node ~/.codex/skills/delivery-room-workflow/scripts/plan.mjs "用户需求"
node ~/.codex/skills/delivery-room-workflow/scripts/say.mjs "用户需求"
node ~/.codex/skills/delivery-room-workflow/scripts/say.mjs --workflow default "用户需求"
node ~/.codex/skills/delivery-room-workflow/scripts/serve.mjs
```

`serve` starts the global entrance at `http://127.0.0.1:8787/` by default. Project pages are served under `/workspaces/<workspace-id>/...`.
The global entrance is the only conversation inbox; detail pages return to `/` or `/#<workspace-id>`.

## Init

`init` asks the user for:

1. How many roles this project has.
2. Each role's identity, responsibility, and capability boundary.
3. The role-to-role workflow.

Then it generates project-local `.d-room/`, registers the project in `~/.d-room/`, copies avatars, writes `.gitignore`, stores common role files, and creates a workflow-scoped directory. The workflow must describe who hands off to whom and under what condition, and must include a Mermaid `flowchart TD` section.

Generated role files should keep the user's role identity, responsibility, and capability boundary as the source of truth. If a role matches a template in `references/role-templates.md`, append a short `GStack-inspired stance` section; do not replace the role's project-specific rules.

`init` must fail before writing files if the workflow cannot close the loop. Use explicit `Role A -> Role B` handoff lines so every role is reachable and every role can eventually route back to the starting role.

Keep shared assets common, but keep workflow-specific roles and workflow documents isolated:

```text
.d-room/
  avatars/
  roles/                  # common compatibility view
  roles.json              # common compatibility view
  workflows/
    index.json            # workflow list
    <workflow-id>/
      workflow.md
      roles.json
      roles/*.md
```

Roles in `.d-room/roles/` are reusable project assets. Workflow-scoped role copies are compatibility snapshots for older flows; new goal metadata should bind to reusable project roles or goal-level Owner snapshots.

## Plan

`plan` creates a plan-mode goal and never asks interactive questions. It uses the first workflow when no `--workflow` is provided.

Use it when the owner wants the first role to read the requirement before execution and surface decision points early.

Plan mode must not dispatch downstream roles, start implementation, or run live QA. The first role updates the room with either:

- `no-decision-needed`: no blocking owner decision, plus the recommended next step.
- `decision-needed`: each required owner decision with options, recommendation, and impact.

## Say

`say` turns a need into a goal under 4000 characters, creates a task room, and updates `rooms.json`. If multiple workflows exist, choose the workflow interactively or pass `--workflow <workflow-id>`.

For each new goal, `say` also writes `goals/<goal-id>/meta.json`, `goals/<goal-id>/role-snapshots.json`, and `goals/<goal-id>/roles/owner.md`. These files record participating repos, repo access (`read`/`write`), role bindings, and the role snapshots used when the goal was created.

The session that receives the user's goal is the workflow owner. Do not create a separate owner session just to start the goal; use `session-prompt.md` as the current owner's operating instructions. Only downstream non-owner roles need fresh room-bound sessions.

Each newly created task room must keep a clean session boundary. The owner stays in the goal-receiving session; downstream role sessions must be fresh sessions bound to this room/goal. Do not continue an old session from another room/goal for follow-up work.

The owner's first workflow reply, and the first reply from any newly opened downstream session, must include:

- Chat room list URL, usually `http://127.0.0.1:8787/`
- Current task detail URL, usually `http://127.0.0.1:8787/workspaces/<workspace-id>/goals/<goal-id>/room.html`

Before starting the local room server, probe `http://127.0.0.1:8787/`. If it is reachable, reuse it and do not run `serve` or ask the owner. If it is not reachable, start `serve` once.

## Refresh and Learning

Keep this lightweight. These are role habits, not a hook framework.

- Refresh before work: at the start of each role turn or after context compaction, reread the current `goal.md`, current role file, Owner role file, and workflow file. Use the room tail only to confirm the latest handoff and open blocker.
- Sync before handoff: when the role changed visible state, update the room append plus only the affected progress/right-rail/index fields before sending the next-role message.
- Learn sparingly: write role-file learnings only when the user explicitly asks to "沉淀到 role.md", the same mistake repeats, or a fail/blocker exposes a durable role responsibility gap. Do not write one-off task facts, paths, secrets, raw evidence, or guesses. Prefer the smallest stable rule, and keep workflow-scoped and compatibility role files aligned when both exist.

## Handoff Contract

This is the core rule. A role is not done until all three are true:

1. The role updated the task room before `CHAT_APPEND_ANCHOR`.
2. The role identified the next role from the room's workflow file, normally `workflows/<workflow-id>/workflow.md`.
3. The role sent a message to that next role's session saying what to do next.

If the next role or session is unknown, the current role must mark the task as blocked in the room and report: `handoff blocked: missing next role/session`. It must not claim complete.

For a new task room, the owner session is the session that received the goal. Hand off back to that owner session when the next role is owner; otherwise use a fresh non-owner session bound to this room/goal. Do not hand off into an older session from another room.

Every handoff message must include:

- Goal and room path.
- Canonical owner session/thread, when known.
- Current workflow step.
- What was completed.
- What the next role must do.
- Next role context: role name, member name, responsibility, capability boundary, and role definition path.
- Evidence or blocker.
- Expected reply format.

After sending the handoff, the current role stops its turn. It must not poll, wait, or repeatedly ask the downstream role for progress.

## Owner Decision Gate

For workflows with a decision/owner role, prefer a star-shaped loop: owner -> executor/verifier -> owner. A fail or blocker should return to the owner for judgment instead of automatically bouncing between executor and verifier.

The owner must write a short Owner Decision before dispatching or re-dispatching work:

- Current evidence and latest user instruction.
- Decision: continue, shrink, pause, ask the user, or close.
- Why this is still worth doing now, or why it should stop/change.
- Next role, allowed adaptation, and what must return to owner.
- Detail-page progress: update `#goal-progress` in `room.html` each time the owner updates the room. Set `data-progress` from 0 to 100 and `data-progress-note` to the reason for that completion estimate.

Task packages and acceptance examples are candidate backlog, not a fixed queue. If evidence changes, the owner may reorder, drop, shrink, or pause items while preserving the user's red lines.

Trigger a fresh owner decision when work fails twice on the same seam, scope drifts, the user corrects direction, live evidence contradicts the plan, or the task degenerates into a local detail that no longer proves the original goal.

## Session Rules

- Follow the project workflow exactly; do not invent a new flow inside a role session.
- Use the role definitions generated by `init`; do not assume fixed roles.
- Every role session must carry its own role context: role name, member name, responsibility, capability boundary, and exact role definition file.
- Start with the first role named by the workflow, or the first role in `roles.json` if the workflow does not name one.
- Treat every task room as a session boundary: the goal-receiving session is the owner; all non-owner role conversations for that room must happen in sessions newly opened for that room, not reused sessions from earlier rooms.
- Keep one write-capable session per checkout unless the user allows parallel writers.
- Do not poll downstream sessions after handoff; wait until the workflow routes a new handoff back.
- If product behavior, scope, data risk, or acceptance criteria are unclear, hand off to the workflow's decision role; if none is defined, ask the owner.
- Do not let executor/verifier roles auto-loop forever. Repeated fail/blocker/scope drift routes back to the decision role for Owner Decision.
- V1 is read-only for the owner: do not add an owner input box.

## Generic Role Handoff Prompt

```text
You are the <role-name> session for <project>.

Shared room: <.d-room/goals/<goal-id>/room.html>
Goal: <.d-room/goals/<goal-id>/goal.md>
Roles: <.d-room/roles>
Workflow: <.d-room/workflows/<workflow-id>/workflow.md>
Repo/checkout: <path>
Current workflow step: <step>
Expected output: <observable result>
Current role context: <role id/name/member/responsibility/capability/role file>

Before starting the local room server, probe `http://127.0.0.1:8787/`. If it is reachable, reuse it and do not run `serve` or ask the owner. If it is not reachable, start `serve` once.

This session belongs only to this room/goal. When you hand off to the owner, send results back to the goal-receiving owner session; when you hand off to a non-owner role, use a fresh next-role session for this same room. Never continue an old room's session.
If this is the owner session, it is the session that received the user's goal; do not create another owner session. Downstream roles hand results back to this owner session and the owner continues only when a handoff returns.

Do only this role's work for this step. Before acting, refresh current `goal.md`, current role file, Owner role file, workflow file, and latest room handoff.

Before reporting done:
1. Append a chat message before CHAT_APPEND_ANCHOR with time, role, status, work done, evidence, blocker/risk, and next step.
2. Read the workflow and identify the next role.
3. Sync any changed progress/right-rail/index state before claiming done.
4. Send a handoff message to the owner session or fresh non-owner next-role session with the room path, completed work, evidence, next role context, and what they must do next.
5. Stop after handoff. Do not poll or wait for downstream progress.

If this role is the workflow owner/decision role, write Owner Decision before dispatching: evidence, decision (continue/shrink/pause/ask/close), reason, next role, allowed adaptation, and return condition.
When the owner updates the room, also update `#goal-progress` in `room.html`: set `data-progress` (0-100) and `data-progress-note`.

If the next role/session is missing, update the room as blocked and report "handoff blocked: missing next role/session".
```

## Change Log

When changing this skill, append a short entry to `change-log.md` with date, summary, files touched, and validation.

## Acceptance Bar

- A workflow step is not complete without a room update and next-role session handoff.
- A role must refresh current goal/role/workflow files before acting.
- A handoff is incomplete when the room or index state that this step changed is stale.
- A pass message must include environment/steps/evidence when the workflow step requires verification.
- A fail/blocker message must include the smallest next action and the role responsible for it.
- A workflow owner must decide before dispatch; repeated fail/blocker/scope drift must not bypass the owner.
- Role learning must be durable and minimal; task-specific facts or secrets must not be written into role files.
- A workflow config is invalid if it cannot route every role back into the workflow loop.
- Final delivery requires the workflow's terminal role to provide owner-facing manual acceptance or closeout steps.
