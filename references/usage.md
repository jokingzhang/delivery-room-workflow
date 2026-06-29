# Delivery Room Workflow Usage

Delivery Room Workflow turns a multi-role task into a local, read-only D-room portal. The user watches one room; role sessions append concise progress, evidence, blockers, and handoffs.

The skill is not tied to a fixed PM / developer / QA model. Each project defines reusable roles and workflow templates during `init`.

## Install

From this repository:

```bash
node scripts/install.mjs codex
node scripts/install.mjs claude
node scripts/install.mjs both
```

Default install locations:

```text
$HOME/.codex/skills/delivery-room-workflow
$HOME/.claude/skills/delivery-room-workflow
```

Optional overrides:

```bash
CODEX_HOME=/path/to/codex node scripts/install.mjs codex
CODEX_SKILLS_DIR=/path/to/skills node scripts/install.mjs codex
CLAUDE_HOME=/path/to/claude node scripts/install.mjs claude
CLAUDE_SKILLS_DIR=/path/to/skills node scripts/install.mjs claude
```

## Commands

Run commands from the project you want to manage:

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/init.mjs
node ~/.codex/skills/delivery-room-workflow/scripts/plan.mjs "your requirement"
node ~/.codex/skills/delivery-room-workflow/scripts/say.mjs "your requirement"
node ~/.codex/skills/delivery-room-workflow/scripts/say.mjs --workflow default "your requirement"
node ~/.codex/skills/delivery-room-workflow/scripts/serve.mjs
```

`serve` opens the global portal at:

```text
http://127.0.0.1:8787/
```

All projects share the global entrance at `~/.d-room/`. Each project stores its own room data in `<project>/.d-room/`.

## Init

`init` asks for:

- roles in this project
- each role's identity, responsibility, and capability boundary
- the workflow that connects those roles

It creates:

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

The workflow must close the loop. Use explicit `Role A -> Role B` handoff lines so every role is reachable and can route back to the owner or terminal step.

## Plan

`plan` creates a plan-mode goal without dispatching downstream roles. Use it to pre-read a requirement and surface owner decisions early.

The first role writes one of:

- `no-decision-needed`: no blocking decision, plus the recommended next step
- `decision-needed`: decisions, options, recommendation, and impact

Plan mode does not start implementation, live QA, or downstream role sessions.

## Say

`say` turns a requirement into a goal under 4000 characters, creates a room, and updates `rooms.json`.

Generated files:

```text
.d-room/goals/<goal-id>/goal.md
.d-room/goals/<goal-id>/meta.json
.d-room/goals/<goal-id>/room.html
.d-room/goals/<goal-id>/session-prompt.md
.d-room/goals/<goal-id>/role-snapshots.json
.d-room/goals/<goal-id>/roles/owner.md
```

The session that receives the user's goal is the workflow owner. Do not create another owner session just to start the goal. Non-owner roles should use fresh room-bound sessions.

## Serve

`serve` renders one global portal and project detail pages:

- global portal: `http://127.0.0.1:8787/`
- project route: `/workspaces/<workspace-id>/...`
- detail page: `/workspaces/<workspace-id>/goals/<goal-id>/room.html`

The portal is local and file-backed. It is intended as a coordination surface, not a hosted multi-user service.

## Handoff Contract

A role is not done until all three are true:

1. Append a message to `room.html` before `CHAT_APPEND_ANCHOR`.
2. Read the workflow and identify the next role.
3. Send the next role a handoff message with room path, completed work, evidence, blocker, and expected output.

If the next role or session is missing, append:

```text
handoff blocked: missing next role/session
```

After handoff, stop. Do not poll downstream sessions.

## Recommended Trial

Run a low-risk dry run:

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/plan.mjs "Dry run: read this requirement, list decisions, and do not dispatch implementation."
node ~/.codex/skills/delivery-room-workflow/scripts/serve.mjs
```

Then open `http://127.0.0.1:8787/` and verify the plan-mode room appears.
