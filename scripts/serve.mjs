#!/usr/bin/env node
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { globalPortalRoot, readGlobalRegistry, syncGlobalPortal } from './portal.mjs';

const projectRoot = process.cwd();
const roomRoot = path.resolve(projectRoot, '.d-room');
const portArg = process.argv.find((arg) => /^\d+$/.test(arg));
const port = Number.parseInt(process.env.PORT || portArg || '8787', 10);

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type });
  res.end(body);
}

function sendJson(res, status, body) {
  send(res, status, JSON.stringify(body), 'application/json; charset=utf-8');
}

function redirect(res, location) {
  res.writeHead(302, {
    Location: location,
    'Cache-Control': 'no-store',
  });
  res.end();
}

function safeResolve(root, relative) {
  const filePath = path.resolve(root, relative || 'index.html');
  if (!filePath.startsWith(`${root}${path.sep}`) && filePath !== root) {
    return null;
  }
  return filePath;
}

function serveFile(root, relative, res) {
  const filePath = safeResolve(root, relative);
  if (!filePath) {
    send(res, 403, 'Forbidden');
    return;
  }
  let target = filePath;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    target = path.join(target, 'index.html');
  }
  if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
    send(res, 404, 'Not Found');
    return;
  }
  const type = contentTypes[path.extname(target).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(target).pipe(res);
}

function workspaceFromPath(urlPath) {
  const match = urlPath.match(/^\/workspaces\/([^/]+)\/?(.*)$/);
  if (!match) return null;
  const workspaceId = decodeURIComponent(match[1]);
  const registry = readGlobalRegistry();
  const workspace = (registry.workspaces || []).find((item) => item.id === workspaceId);
  if (!workspace) return null;
  return {
    workspace,
    relative: decodeURIComponent(match[2] || 'index.html'),
  };
}

function deleteRoom(workspace, roomId, res) {
  const root = path.resolve(workspace.roomRoot);
  const roomsPath = path.join(root, 'rooms.json');
  const rooms = JSON.parse(fs.readFileSync(roomsPath, 'utf8'));
  const index = rooms.findIndex((room) => room.id === roomId || String(room.href || '').startsWith(`goals/${roomId}/`));
  if (index < 0) {
    sendJson(res, 404, { ok: false, error: 'room_not_found' });
    return;
  }
  const [room] = rooms.splice(index, 1);
  const href = String(room.href || `goals/${roomId}/room.html`);
  const goalDir = path.resolve(root, href.split('/room.html')[0]);
  const goalsRoot = path.resolve(root, 'goals');
  if (!goalDir.startsWith(`${goalsRoot}${path.sep}`)) {
    sendJson(res, 400, { ok: false, error: 'invalid_room_path' });
    return;
  }
  fs.rmSync(goalDir, { recursive: true, force: true });
  fs.writeFileSync(roomsPath, `${JSON.stringify(rooms, null, 2)}\n`, 'utf8');
  syncGlobalPortal({ projectRoot: workspace.workspacePath, roomRoot: root });
  sendJson(res, 200, { ok: true, id: room.id || roomId });
}

function isProjectDocPath(relative) {
  return /^docs\/.+\.(md|html|json|txt)$/i.test(relative.replace(/\\/g, '/'));
}

if (fs.existsSync(path.join(roomRoot, 'index.html'))) {
  syncGlobalPortal({ projectRoot, roomRoot });
} else {
  syncGlobalPortal();
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const workspaceRequest = workspaceFromPath(url.pathname);

  if (workspaceRequest) {
    const { workspace, relative } = workspaceRequest;
    if ((req.method === 'GET' || req.method === 'HEAD') && (!relative || relative === 'index.html')) {
      redirect(res, `/#${encodeURIComponent(workspace.id)}`);
      return;
    }
    if ((req.method === 'GET' || req.method === 'HEAD') && relative.startsWith('__project__/')) {
      const projectRelative = relative.slice('__project__/'.length);
      if (!isProjectDocPath(projectRelative)) {
        send(res, 404, 'Not Found');
        return;
      }
      serveFile(path.resolve(workspace.workspacePath), projectRelative, res);
      return;
    }
    if (req.method === 'DELETE' && relative.startsWith('api/rooms/')) {
      deleteRoom(workspace, decodeURIComponent(relative.slice('api/rooms/'.length)), res);
      return;
    }
    serveFile(path.resolve(workspace.roomRoot), relative || 'index.html', res);
    return;
  }

  const requested = decodeURIComponent(url.pathname);
  const relative = requested === '/' ? 'index.html' : requested.replace(/^\/+/, '');
  serveFile(globalPortalRoot(), relative, res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`D·room 全局入口已启动：http://127.0.0.1:${port}/`);
  console.log(`全局目录：${globalPortalRoot()}`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.log(`D·room 全局入口已在运行：http://127.0.0.1:${port}/`);
    process.exit(0);
  }
  console.error(error.message);
  process.exit(1);
});
