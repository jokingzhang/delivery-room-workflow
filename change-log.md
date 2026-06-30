# Change Log

## 2026-06-30 - Detail related project docs

- Added a `相关文档` section on detail pages that collects `docs/*.md/html/json/txt` references from the full `goal.md` and visible chat messages.
- Reused the existing file-preview dialog for related docs, and added a restricted project-doc route under `/workspaces/<id>/__project__/docs/...`.
- Files touched: `SKILL.md`, `assets/delivery-room-template.html`, `scripts/serve.mjs`, `change-log.md`, and the current local `maimai_next_ai` goal room.
- Validation: `node --check` for `serve.mjs`; local HTTP smoke for the related-doc project route and DOM checks on the current goal page.

## 2026-06-29 - Avatar asset pack

- Added ten compressed role avatar assets as `role-06.png` through `role-15.png`.
- Expanded `init.mjs` and `say.mjs` avatar pools so new rooms copy all 15 role avatars and their `avatar-XX.png` aliases.
- Synced the new compressed avatars into existing local `.d-room/avatars` folders for `maimai_next_ai` and `maimai_node`, plus current `maimai_next_ai` goal rooms.
- Files touched: `assets/avatars/role-06.png` through `role-15.png`, `scripts/init.mjs`, `scripts/say.mjs`, `change-log.md`, and local generated `.d-room/**/avatars` image files.
- Validation: `sips` dimension/size checks and `node --check` for the updated scripts.

## 2026-06-29 - Detail malformed message fallback

- Added a detail-page CSS fallback for malformed appended messages that are missing the avatar node and put `article` directly under `.message`.
- Synced the updated detail shell to existing local `maimai_next_ai` room pages without changing chat records.
- Files touched: `assets/delivery-room-template.html`, `change-log.md`, and local generated room HTML files under `/Users/zhangboxuan/dev/maimai_next_ai/.d-room/goals/*/room.html`.
- Validation: template grep checks, existing detail-page HTTP/Playwright DOM check on the malformed QA message; the body now renders at normal content width instead of the avatar column.

## 2026-06-29 - Detail work duration metric

- Added a detail-page `工作时长` card that shows elapsed time from room creation to the latest visible chat message.
- The metric uses goal `meta.json` when available, and falls back to the goal id timestamp plus chat `<time>` elements for older rooms.
- Synced the updated detail shell to existing local `maimai_next_ai` room pages without changing chat records.
- Files touched: `SKILL.md`, `references/usage.md`, `assets/delivery-room-template.html`, `change-log.md`, and local generated room HTML files under `/Users/zhangboxuan/dev/maimai_next_ai/.d-room/goals/*/room.html`.
- Validation: template grep checks, existing detail-page HTTP smoke, and Playwright DOM checks for computed start/end/duration display across all current local room pages.

## 2026-06-30 - Lightweight refresh and role learning rules

- Added lightweight `Refresh / Sync / Learn` role habits so each role rereads current goal/role/workflow files before work, syncs only changed visible state before handoff, and writes role learnings sparingly.
- Updated generated role and session prompts to include the same short rules without adding a hook framework or new scripts.
- Files touched: `SKILL.md`, `scripts/init.mjs`, `scripts/say.mjs`, `change-log.md`.
- Validation: `node --check` for `init.mjs` and `say.mjs`; `DELIVERY_ROOM_WORKFLOW_SELF_CHECK=1` for workflow closure.

## 2026-06-30 - GStack role stance templates

- Added `references/role-templates.md` with lightweight role stance templates adapted from `/Users/zhangboxuan/dev/gstack`.
- Linked the template library from `SKILL.md` and clarified that templates are additive, not replacements for project-specific role files.
- Updated `init.mjs` so newly generated roles get a short `GStack-inspired stance` section based on their role identity first, with responsibility/capability as fallback.
- Files touched: `SKILL.md`, `references/role-templates.md`, `scripts/init.mjs`, `scripts/say.mjs`, `change-log.md`, and existing generated `.d-room` role files in local projects.
- Validation: `node --check` for `init.mjs` and `say.mjs`, `DELIVERY_ROOM_WORKFLOW_SELF_CHECK=1`, temporary `init` smoke for PM/研发/QA role stance generation, temporary `say` smoke for goal Owner stance generation, and grep review of all updated local role files.

## 2026-06-29 - Detail dialog and right rail cleanup

- Fixed file-preview dialogs to use one scroll container by hiding dialog overflow and scrolling only the dialog body.
- Removed hardcoded/no-maintenance right-rail content: acceptance checklist, generic explanation, and empty time rows from the current-slice card.
- Synced the cleaned detail shell to existing local `maimai_next_ai` room pages without changing chat records.
- Files touched: `assets/delivery-room-template.html`, `references/usage.md`, `change-log.md`, and local generated room HTML files under `/Users/zhangboxuan/dev/maimai_next_ai/.d-room/goals/*/room.html`.
- Validation: template grep checks, existing detail-page HTTP smoke, and Playwright dialog screenshot/DOM check for a single dialog scrollbar and trimmed right rail.

## 2026-06-29 - Detail file preview and repo context

- Changed detail task-file links, including the top `goal.md` button, to open in the existing dialog preview; Cmd/Ctrl-click still opens normally.
- Removed the unused left-rail `筛选` and `通知设置` actions from generated detail pages.
- Added a `参与项目` detail section that reads `goals/<goal-id>/meta.json` and shows each repo with `read` / `write` access, so cross-project rooms expose their repo boundary in the detail view.
- Synced the updated detail shell to existing local `maimai_next_ai` room pages without changing chat records.
- Files touched: `SKILL.md`, `references/usage.md`, `references/vnext-requirements.md`, `assets/delivery-room-template.html`, `change-log.md`, and local generated room HTML files under `/Users/zhangboxuan/dev/maimai_next_ai/.d-room/goals/*/room.html`.
- Validation: template grep checks, existing detail-page HTTP smoke, Playwright click test for file-preview dialog plus repo-section rendering, and temp cross-project detail smoke for multi-repo `read` / `write` display.

## 2026-06-29 - Cross-project listing and detail progress

- Renamed the global all view to `全部项目`; cross-project rooms stay visible there and get a `跨项目` marker when multiple repos participate.
- Added a detail-page progress block backed by `#goal-progress` `data-progress` and `data-progress-note`.
- Updated Owner instructions so every Owner room update also syncs the detail progress.
- Restyled generated detail pages to match the global portal's D-room operations-console look.
- Kept the detail right rail expanded by default with a new local-state key so the progress bar is visible on first open.
- Synced the new detail shell onto existing local `maimai_next_ai` room pages without changing their chat records.
- Files touched: `SKILL.md`, `references/usage.md`, `references/vnext-requirements.md`, `scripts/portal.mjs`, `scripts/say.mjs`, `assets/delivery-room-template.html`, `change-log.md`, and local generated room HTML files under `/Users/zhangboxuan/dev/maimai_next_ai/.d-room/goals/*/room.html`.
- Validation: `node --check` for `portal.mjs`, `say.mjs`, and `serve.mjs`; regenerated `~/.d-room/index.html`; HTTP smoke for `/` and an existing detail page; temp-home `say` smoke for absolute-path cross-project repo chips; Playwright screenshot check for home/detail with no horizontal overflow and visible detail progress bar.

## 2026-06-29 - vNext workflow model and portal polish

- Updated the skill model around project-owned details, global-only portal, reusable project roles, goal `roleBindings`, repo metadata, and goal-level Owner snapshots.
- `say.mjs` now writes `meta.json`, `role-snapshots.json`, and `roles/owner.md` for new goals, and records participating repos on room cards.
- `serve.mjs` redirects `/workspaces/<id>/index.html` to the global entrance filter so project pages do not become a second inbox.
- `portal.mjs` now renders a more polished global entrance with project filters, metrics, repo chips, room status, and global delete controls.
- Updated `SKILL.md`, `references/usage.md`, `agents/openai.yaml`, and the room template to match the vNext model.
- Files touched: `SKILL.md`, `agents/openai.yaml`, `assets/delivery-room-template.html`, `references/usage.md`, `scripts/portal.mjs`, `scripts/say.mjs`, `scripts/serve.mjs`, `change-log.md`.
- Validation: `node --check` for all scripts, temp-home `init` + `say` smoke, `DELIVERY_ROOM_WORKFLOW_SELF_CHECK=1`, real 8787 HTTP smoke for global/project/room/goal/workflow/role paths, and Playwright desktop/mobile screenshots. `quick_validate.py` was attempted but blocked because the local Python environment lacks `yaml`.

## 2026-06-29 - vNext requirements Chinese draft

- Rewrote `references/vnext-requirements.md` as a Chinese requirements/design draft.
- Kept the same model: global portal only, project/initiative-owned details, goal role bindings, reusable project Dev/QA roles, and goal-level PM Owner for cross-project work.
- Files touched: `references/vnext-requirements.md`, `change-log.md`.
- Validation: reviewed the rewritten document headings and key terms with `rg`.

## 2026-06-29 - vNext requirements document

- Added `references/vnext-requirements.md` to capture the agreed global portal, project-owned detail storage, cross-project initiative, role binding, and PM Owner model.
- Linked the new requirements document from `SKILL.md`.
- Files touched: `SKILL.md`, `references/vnext-requirements.md`, `change-log.md`.
- Validation: reviewed the new document headings and references with `rg`.

## 2026-06-29 - Workspace route decoding

- Fixed `/workspaces/<workspace-id>/...` static routing for browser-encoded Chinese goal paths.
- Files touched: `scripts/serve.mjs`, `change-log.md`.
- Validation: `node --check` for `serve.mjs` and HTTP smoke against encoded project room URLs.

## 2026-06-29 - Global entrance sidebar

- Changed the global entrance UI to a two-pane layout.
- Left sidebar now shows only `全部对话` and project entries.
- Kept workflow navigation inside each project page instead of the global entrance.
- Validation: `node --check` for `portal.mjs`, portal regeneration, and HTTP smoke for global/project pages.

## 2026-06-29 - .d-room global entrance

- Changed the project data directory from `.delivery-room/` to `.d-room/`.
- Added the user-level global entrance under `~/.d-room/`.
- Changed `serve.mjs` to serve one global entrance and route project pages through `/workspaces/<workspace-id>/...`.
- Registered projects from `init.mjs` and goals from `say.mjs` into the global entrance.
- Migrated local `maimai_next_ai` and `maimai_node` D-room directories to `.d-room/`.
- Validation: `node --check` for `init.mjs`, `say.mjs`, `serve.mjs`, and `portal.mjs`.

## 2026-06-29 - Owner session handoff

- Made the goal-receiving session the workflow Owner.
- Kept Owner non-polling; downstream roles hand results back to Owner.
- Limited fresh sessions to non-Owner roles for the same room.
- Validation: `node --check` for `init.mjs` and `say.mjs`.
