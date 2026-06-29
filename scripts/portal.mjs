import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const scriptDir = path.dirname(scriptPath);
const skillRoot = path.resolve(scriptDir, '..');
const assetsDir = path.join(skillRoot, 'assets');

export function globalPortalRoot() {
  return path.join(os.homedir(), '.d-room');
}

export function defaultBaseUrl() {
  return (process.env.DELIVERY_ROOM_BASE_URL || `http://127.0.0.1:${process.env.PORT || '8787'}`).replace(/\/+$/, '');
}

export function workspaceIdFor(projectRoot) {
  const resolved = path.resolve(projectRoot);
  const name = path.basename(resolved) || 'workspace';
  const hash = crypto.createHash('sha1').update(resolved).digest('hex').slice(0, 8);
  const slug = name.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-+|-+$/g, '') || 'workspace';
  return `${slug}-${hash}`;
}

export function globalRoomUrls(projectRoot, goalId, baseUrl = defaultBaseUrl()) {
  const workspaceId = workspaceIdFor(projectRoot);
  return {
    workspaceId,
    list: `${baseUrl}/`,
    workspaceList: `${baseUrl}/#${encodeURIComponent(workspaceId)}`,
    detail: `${baseUrl}/workspaces/${encodeURIComponent(workspaceId)}/goals/${encodeURIComponent(goalId)}/room.html`,
  };
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nowStamp() {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date()).reduce((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

export function readGlobalRegistry() {
  return readJson(path.join(globalPortalRoot(), 'registry.json'), { updatedAt: '', workspaces: [] });
}

function workspaceRooms(workspace) {
  const rooms = readJson(path.join(workspace.roomRoot, 'rooms.json'), []);
  return Array.isArray(rooms) ? rooms.map((room) => ({
    ...room,
    workspaceId: workspace.id,
    workspaceName: workspace.workspaceName,
    workspacePath: workspace.workspacePath,
    repos: Array.isArray(room.repos) && room.repos.length ? room.repos : [{
      name: workspace.workspaceName,
      path: workspace.workspacePath,
      access: 'write',
    }],
    detailHref: `/workspaces/${encodeURIComponent(workspace.id)}/${room.href || ''}`,
  })) : [];
}

function repoChips(room) {
  return (room.repos || []).slice(0, 4).map((repo) => {
    const name = repo.name || path.basename(repo.path || '') || 'repo';
    const access = repo.access || 'read';
    return `<span class="repo-chip ${access === 'write' ? 'write' : 'read'}">${escapeHtml(name)} · ${escapeHtml(access)}</span>`;
  }).join('');
}

function statusText(status) {
  const map = {
    plan: 'planning',
    planning: 'planning',
    running: 'running',
    blocked: 'blocked',
    done: 'done',
    closed: 'closed',
  };
  return map[status] || status || 'planning';
}

function renderIndex(registry, baseUrl) {
  const workspaces = Array.isArray(registry.workspaces) ? registry.workspaces : [];
  const sortedWorkspaces = [...workspaces].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const rooms = workspaces.flatMap(workspaceRooms)
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  const activeCount = rooms.filter((room) => !['done', 'closed'].includes(String(room.status || ''))).length;
  const repoCount = new Set(rooms.flatMap((room) => (room.repos || []).map((repo) => repo.path || repo.name))).size;
  const navItems = [
    `<button class="nav-item active" type="button" data-workspace-filter="all" data-title="全部项目" data-count="${rooms.length}">
      <span class="nav-label">全部项目</span>
      <strong>${rooms.length}</strong>
    </button>`,
    ...sortedWorkspaces.map((workspace) => {
      const count = workspaceRooms(workspace).length;
      return `<button class="nav-item" type="button" data-workspace-filter="${escapeHtml(workspace.id)}" data-title="${escapeHtml(workspace.workspaceName)}" data-count="${count}" data-project-url="${baseUrl}/workspaces/${encodeURIComponent(workspace.id)}/index.html">
        <span class="nav-label">${escapeHtml(workspace.workspaceName)}</span>
        <strong>${count}</strong>
      </button>`;
    }),
  ].join('\n');
  const roomCards = rooms.map((room) => `<article class="room-card" data-workspace-id="${escapeHtml(room.workspaceId)}">
      <div class="handoff-mark" aria-hidden="true"></div>
      <div class="room-main">
        <div class="room-kicker">
          <span>${escapeHtml(room.workflowTitle || room.workflowId || '默认工作流')}</span>
          ${(room.repos || []).length > 1 ? '<span>跨项目</span>' : ''}
          <span>${escapeHtml(room.updatedAt || '--:--')}</span>
        </div>
        <a class="room-title" href="${baseUrl}${room.detailHref}">${escapeHtml(room.title || room.id)}</a>
        <p>${escapeHtml(room.summary || '暂无摘要')}</p>
        <div class="repo-list">${repoChips(room)}</div>
        <div class="meta">
          <span>Owner ${escapeHtml(room.owner || '未指定')}</span>
          <span>切片 ${escapeHtml(room.slice || '--')}</span>
        </div>
      </div>
      <div class="card-actions">
        <span class="status ${escapeHtml(statusText(room.status))}">${escapeHtml(statusText(room.status))}</span>
        <a class="ghost" href="${baseUrl}${room.detailHref}">查看</a>
        <button class="delete-room" type="button" data-delete-url="${baseUrl}/workspaces/${encodeURIComponent(room.workspaceId)}/api/rooms/${encodeURIComponent(room.id || '')}" data-room-title="${escapeHtml(room.title || room.id)}">删除</button>
      </div>
    </article>`).join('\n');
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>D·room 全局入口</title>
  <style>
    :root {
      color-scheme: light;
      --paper: #f7f4ee;
      --panel: #fffdfa;
      --ink: #1c2430;
      --muted: #667085;
      --line: #ded8cf;
      --blue: #2557d6;
      --cyan: #0b7f8f;
      --green: #1f7a4d;
      --amber: #a15c00;
      --red: #bd3d2a;
      --shadow: 0 18px 48px rgba(55, 46, 35, 0.12);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: var(--ink);
      background: var(--paper);
    }
    * { box-sizing: border-box; }
    body { min-height: 100vh; margin: 0; background: var(--paper); }
    a { color: inherit; }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 5;
      min-height: 64px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      border-bottom: 1px solid var(--line);
      background: rgba(247, 244, 238, 0.94);
      padding: 0 28px;
      backdrop-filter: blur(14px);
    }
    .brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .brand img { width: 34px; height: 34px; border-radius: 8px; box-shadow: 0 0 0 1px rgba(28, 36, 48, 0.08); }
    .brand-copy { min-width: 0; }
    .brand strong { display: block; font-size: 16px; line-height: 1.1; }
    .brand span { display: block; margin-top: 3px; color: var(--muted); font-size: 12px; }
    .status-strip {
      display: flex;
      align-items: center;
      gap: 10px;
      color: #334155;
      font-size: 12px;
      white-space: nowrap;
    }
    .status-dot { width: 8px; height: 8px; border-radius: 999px; background: #26a269; box-shadow: 0 0 0 4px #dff4e8; }
    .shell { display: flex; min-height: calc(100vh - 65px); }
    aside {
      width: 282px;
      flex: 0 0 282px;
      border-right: 1px solid var(--line);
      padding: 22px 16px;
      background: #f0ebe2;
    }
    main { flex: 1; min-width: 0; padding: 28px; }
    .side-title { margin: 0 0 12px; color: #6f665c; font-size: 12px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; }
    .nav-list { display: flex; flex-direction: column; gap: 8px; }
    .nav-item {
      appearance: none;
      width: 100%;
      min-height: 42px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border: 1px solid transparent;
      border-radius: 7px;
      background: transparent;
      color: #3f3a35;
      padding: 9px 10px;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .nav-item:hover, .nav-item.active { border-color: #cfc6ba; background: var(--panel); color: var(--blue); box-shadow: 0 8px 24px rgba(55, 46, 35, 0.08); }
    .nav-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .nav-item strong { flex: 0 0 auto; min-width: 26px; border-radius: 999px; background: #e7ded2; padding: 2px 7px; color: inherit; font-size: 12px; text-align: center; }
    .brief {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 24px;
      margin-bottom: 20px;
    }
    .brief h1 { margin: 0; font-size: 32px; line-height: 1.12; letter-spacing: 0; }
    .brief p { max-width: 680px; margin: 8px 0 0; color: var(--muted); line-height: 1.6; }
    .metrics { display: flex; gap: 10px; flex: 0 0 auto; }
    .metric { min-width: 94px; border: 1px solid var(--line); border-radius: 8px; background: var(--panel); padding: 10px 12px; box-shadow: 0 10px 28px rgba(55, 46, 35, 0.07); }
    .metric strong { display: block; font-size: 22px; line-height: 1; }
    .metric span { display: block; margin-top: 5px; color: var(--muted); font-size: 12px; }
    .room-list { display: flex; flex-direction: column; gap: 12px; }
    .room-card {
      position: relative;
      display: flex;
      gap: 16px;
      border: 1px solid var(--line);
      border-radius: 8px;
      background: var(--panel);
      padding: 16px 16px 16px 18px;
      box-shadow: 0 10px 30px rgba(55, 46, 35, 0.07);
    }
    .room-card[hidden] { display: none; }
    .handoff-mark { width: 4px; align-self: stretch; border-radius: 999px; background: linear-gradient(#2557d6, #0b7f8f 46%, #1f7a4d); }
    .room-main { min-width: 0; flex: 1; }
    .room-kicker { display: flex; flex-wrap: wrap; gap: 10px; color: #756d63; font-size: 12px; font-weight: 720; }
    .room-title { display: inline-block; margin-top: 6px; color: var(--ink); font-size: 18px; font-weight: 840; line-height: 1.35; text-decoration: none; }
    .room-title:hover, .room-title:focus-visible { color: var(--blue); text-decoration: none; }
    .room-card p { margin: 8px 0 10px; color: #475467; line-height: 1.55; }
    .repo-list, .meta, .card-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .repo-chip, .meta span, .status {
      min-height: 24px;
      display: inline-flex;
      align-items: center;
      border-radius: 999px;
      border: 1px solid #d9d1c6;
      padding: 3px 8px;
      font-size: 12px;
      line-height: 1;
    }
    .repo-chip.write { color: var(--blue); background: #eef2ff; border-color: #ccd8ff; }
    .repo-chip.read { color: var(--cyan); background: #e8f7f8; border-color: #bfe8eb; }
    .meta { margin-top: 9px; color: var(--muted); }
    .card-actions { flex: 0 0 130px; justify-content: flex-end; align-content: flex-start; }
    .status { color: #334155; background: #f3eee6; font-weight: 780; }
    .status.running { color: var(--green); background: #e8f6ed; border-color: #c9ead4; }
    .status.blocked { color: var(--red); background: #fff1ef; border-color: #ffd1cb; }
    .status.done, .status.closed { color: #5b6472; background: #eef0f3; }
    .ghost, .delete-room {
      min-height: 30px;
      border: 1px solid #cfc6ba;
      border-radius: 6px;
      background: #fffaf2;
      padding: 6px 10px;
      color: #344054;
      font: inherit;
      font-size: 12px;
      font-weight: 760;
      text-decoration: none;
      cursor: pointer;
    }
    .ghost:hover, .ghost:focus-visible { border-color: var(--blue); color: var(--blue); text-decoration: none; }
    .delete-room { color: var(--red); }
    .delete-room:hover, .delete-room:focus-visible { border-color: var(--red); background: #fff1ef; }
    .empty { border: 1px dashed #cfc6ba; border-radius: 8px; background: var(--panel); padding: 28px; color: var(--muted); }
    @media (max-width: 760px) {
      .shell { flex-direction: column; }
      aside { width: auto; flex-basis: auto; border-right: 0; border-bottom: 1px solid #e5eaf2; }
      .nav-list { flex-direction: row; overflow-x: auto; padding-bottom: 2px; }
      .nav-item { width: auto; min-width: 136px; }
      main { padding: 18px; }
      .topbar, .brief, .room-card { align-items: flex-start; flex-direction: column; }
      .metrics { width: 100%; flex-wrap: wrap; }
      .metric { flex: 1 1 120px; }
      .card-actions { flex-basis: auto; justify-content: flex-start; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">
      <img src="${baseUrl}/assets/delivery-room-logo.png" alt="D·room">
      <div class="brand-copy">
        <strong>D·room</strong>
        <span>多项目协作入口</span>
      </div>
    </div>
    <div class="status-strip"><span class="status-dot"></span><span>只读运行中 · ${escapeHtml(registry.updatedAt || '--:--')}</span></div>
  </header>
  <div class="shell">
    <aside>
      <p class="side-title">入口</p>
      <nav class="nav-list" aria-label="工作区">${navItems}</nav>
    </aside>
    <main>
      <section class="brief">
        <div>
          <h1 id="view-title">全部项目</h1>
          <p id="view-subtitle">${rooms.length} 个对话 · 覆盖所有项目和 initiative</p>
        </div>
        <div class="metrics" aria-label="全局概览">
          <div class="metric"><strong>${rooms.length}</strong><span>对话</span></div>
          <div class="metric"><strong>${activeCount}</strong><span>进行中</span></div>
          <div class="metric"><strong>${repoCount}</strong><span>参与 repo</span></div>
        </div>
      </section>
      <section class="room-list" id="room-list">${roomCards || '<div class="empty">还没有对话。</div>'}</section>
      <div class="empty" id="filtered-empty" hidden>这个项目还没有对话。</div>
    </main>
  </div>
  <script>
    const buttons = Array.from(document.querySelectorAll('[data-workspace-filter]'));
    const cards = Array.from(document.querySelectorAll('[data-workspace-id]'));
    const title = document.getElementById('view-title');
    const subtitle = document.getElementById('view-subtitle');
    const empty = document.getElementById('filtered-empty');

    function selectWorkspace(id) {
      let visible = 0;
      let activeButton = buttons[0];
      buttons.forEach((button) => {
        const active = button.dataset.workspaceFilter === id;
        button.classList.toggle('active', active);
        if (active) activeButton = button;
      });
      cards.forEach((card) => {
        const show = id === 'all' || card.dataset.workspaceId === id;
        card.hidden = !show;
        if (show) visible += 1;
      });
      title.textContent = activeButton.dataset.title || '全部项目';
      subtitle.textContent = id === 'all'
        ? visible + ' 个对话 · 覆盖所有项目和 initiative'
        : visible + ' 个对话 · 进入项目查看工作流';
      empty.hidden = visible > 0 || cards.length === 0;
      history.replaceState(null, '', id === 'all' ? location.pathname : '#' + encodeURIComponent(id));
    }

    buttons.forEach((button) => {
      button.addEventListener('click', () => selectWorkspace(button.dataset.workspaceFilter || 'all'));
    });
    document.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-delete-url]');
      if (!button) return;
      const title = button.dataset.roomTitle || '这个对话';
      if (!confirm('删除「' + title + '」？\\n\\n会从 rooms.json 移除记录，并清空对应 goals 目录。')) return;
      const response = await fetch(button.dataset.deleteUrl, { method: 'DELETE' });
      if (!response.ok) {
        alert('删除失败：' + response.status);
        return;
      }
      location.reload();
    });
    const initial = decodeURIComponent(location.hash.slice(1) || 'all');
    selectWorkspace(buttons.some((button) => button.dataset.workspaceFilter === initial) ? initial : 'all');
  </script>
</body>
</html>
`;
}

export function syncGlobalPortal({ projectRoot = process.cwd(), roomRoot = path.join(projectRoot, '.d-room'), baseUrl = defaultBaseUrl() } = {}) {
  const root = globalPortalRoot();
  ensureDir(root);
  ensureDir(path.join(root, 'assets'));
  const logoSource = path.join(assetsDir, 'delivery-room-logo.png');
  if (fs.existsSync(logoSource)) {
    fs.copyFileSync(logoSource, path.join(root, 'assets', 'delivery-room-logo.png'));
  }

  const registry = readGlobalRegistry();
  const workspaces = Array.isArray(registry.workspaces) ? registry.workspaces : [];
  if (fs.existsSync(path.join(roomRoot, 'index.html'))) {
    const meta = readJson(path.join(roomRoot, 'meta.json'), {});
    const rooms = readJson(path.join(roomRoot, 'rooms.json'), []);
    const workspace = {
      id: workspaceIdFor(projectRoot),
      workspaceName: meta.workspaceName || path.basename(projectRoot) || projectRoot,
      workspacePath: path.resolve(projectRoot),
      roomRoot: path.resolve(roomRoot),
      title: meta.title || 'D·room开发聊天室',
      href: `/workspaces/${encodeURIComponent(workspaceIdFor(projectRoot))}/index.html`,
      updatedAt: rooms[0]?.updatedAt || meta.initializedAt || nowStamp(),
    };
    const next = workspaces.filter((item) => item.id !== workspace.id);
    next.unshift(workspace);
    registry.workspaces = next;
  } else {
    registry.workspaces = workspaces;
  }

  registry.updatedAt = nowStamp();
  writeJson(path.join(root, 'registry.json'), registry);
  fs.writeFileSync(path.join(root, 'index.html'), renderIndex(registry, baseUrl), 'utf8');
  return {
    root,
    url: `${baseUrl}/`,
    registryPath: path.join(root, 'registry.json'),
    indexPath: path.join(root, 'index.html'),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  const result = syncGlobalPortal();
  console.log(`D·room 全局入口：${result.url}`);
  console.log(`目录：${result.root}`);
}
