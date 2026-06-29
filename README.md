# Delivery Room Workflow

A local role-based delivery workflow skill for Codex and Claude Code.

It creates a file-backed D-room portal where one goal can move through reusable project roles, strict handoffs, owner decisions, and read-only progress pages. It is designed for local multi-agent coordination, not for hosting a shared web service.

## What It Does

- Creates project-local `.d-room/` stores for roles, workflows, goals, and room pages.
- Keeps one user-level global entrance at `~/.d-room/`.
- Supports `init`, `plan`, `say`, and `serve` commands.
- Treats the goal-receiving session as the Owner.
- Uses fresh room-bound sessions only for downstream non-Owner roles.
- Requires every role to update `room.html` and hand off explicitly before claiming done.

## Requirements

- Node.js 18 or newer.
- No npm install step. Scripts use Node.js built-in modules only.

## Install For Codex

```bash
git clone https://github.com/<your-org>/delivery-room-workflow.git
cd delivery-room-workflow
node scripts/install.mjs codex
```

Default target:

```text
$HOME/.codex/skills/delivery-room-workflow
```

Custom target:

```bash
CODEX_SKILLS_DIR=/path/to/codex/skills node scripts/install.mjs codex
```

## Install For Claude Code

```bash
git clone https://github.com/<your-org>/delivery-room-workflow.git
cd delivery-room-workflow
node scripts/install.mjs claude
```

Default target:

```text
$HOME/.claude/skills/delivery-room-workflow
```

Custom target:

```bash
CLAUDE_SKILLS_DIR=/path/to/claude/skills node scripts/install.mjs claude
```

## Install For Both

```bash
node scripts/install.mjs both
```

## Quick Start

From the project you want to manage:

```bash
node ~/.codex/skills/delivery-room-workflow/scripts/init.mjs
node ~/.codex/skills/delivery-room-workflow/scripts/plan.mjs "Read this requirement and list owner decisions before execution."
node ~/.codex/skills/delivery-room-workflow/scripts/say.mjs "Implement this requirement through the configured workflow."
node ~/.codex/skills/delivery-room-workflow/scripts/serve.mjs
```

Open:

```text
http://127.0.0.1:8787/
```

## Commands

```bash
node scripts/init.mjs
node scripts/plan.mjs "requirement"
node scripts/say.mjs "requirement"
node scripts/say.mjs --workflow default "requirement"
node scripts/serve.mjs
```

`init` creates project roles and workflows.  
`plan` creates a plan-mode goal without downstream execution.  
`say` creates a normal goal room.  
`serve` opens the local read-only portal.

## Data Model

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

The global directory is only the entrance and registry. Project details stay in each project or initiative workspace.

## Handoff Rule

A role is done only after it:

1. updates the room before `CHAT_APPEND_ANCHOR`,
2. identifies the next role from the workflow,
3. sends that role an explicit handoff.

After handoff, stop and wait for the workflow to route back.

## License

MIT
