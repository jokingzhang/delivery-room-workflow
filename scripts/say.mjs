#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import { globalRoomUrls, syncGlobalPortal } from './portal.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const skillRoot = path.resolve(scriptDir, '..');
const assetsDir = path.join(skillRoot, 'assets');
const logoName = 'delivery-room-logo.png';
const sourceAvatarNames = ['pm-xiaoyu.png', 'dev-ajie.png', 'qa-xiaohui.png', 'role-04.png', 'role-05.png', 'role-06.png', 'role-07.png', 'role-08.png', 'role-09.png', 'role-10.png', 'role-11.png', 'role-12.png', 'role-13.png', 'role-14.png', 'role-15.png'];
const avatarNames = sourceAvatarNames.map((_, index) => `avatar-${String(index + 1).padStart(2, '0')}.png`);

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyAvatars(dest) {
  ensureDir(dest);
  sourceAvatarNames.forEach((source, index) => {
    fs.copyFileSync(path.join(assetsDir, 'avatars', source), path.join(dest, source));
    fs.copyFileSync(path.join(assetsDir, 'avatars', source), path.join(dest, avatarNames[index]));
  });
}

function copyAppAssets(roomRoot) {
  const dest = path.join(roomRoot, 'assets');
  ensureDir(dest);
  fs.copyFileSync(path.join(assetsDir, logoName), path.join(dest, logoName));
}

function readJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) {
    return fallback;
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function parseArgs(argv) {
  const needParts = [];
  let workflowId = '';
  let mode = 'run';
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--plan') {
      mode = 'plan';
      continue;
    }
    if (arg === '--mode') {
      mode = argv[index + 1] || mode;
      index += 1;
      continue;
    }
    if (arg.startsWith('--mode=')) {
      mode = arg.slice('--mode='.length) || mode;
      continue;
    }
    if (arg === '--workflow') {
      workflowId = argv[index + 1] || '';
      index += 1;
      continue;
    }
    if (arg.startsWith('--workflow=')) {
      workflowId = arg.slice('--workflow='.length);
      continue;
    }
    needParts.push(arg);
  }
  return {
    need: needParts.join(' ').trim(),
    workflowId: workflowId.trim(),
    mode: mode === 'plan' ? 'plan' : 'run',
  };
}

function loadWorkflows(roomRoot) {
  const workflows = readJson(path.join(roomRoot, 'workflows', 'index.json'), []);
  if (Array.isArray(workflows) && workflows.length) {
    return workflows;
  }
  return [{
    id: 'default',
    title: '默认工作流',
    path: 'workflows/workflow.md',
    rolesPath: 'roles.json',
  }];
}

async function chooseWorkflow(workflows, requestedId, rl, options = {}) {
  if (requestedId) {
    const matched = workflows.find((workflow) => workflow.id === requestedId);
    if (!matched) {
      console.error(`未找到 workflow：${requestedId}`);
      console.error(`可用 workflow：${workflows.map((workflow) => workflow.id).join(', ') || '无'}`);
      process.exit(1);
    }
    return matched;
  }
  if (options.noPrompt || workflows.length <= 1 || !input.isTTY) {
    return workflows[0];
  }
  const optionText = workflows
    .map((workflow, index) => `${index + 1}. ${workflow.title || workflow.id} (${workflow.id})`)
    .join('\n');
  const answer = (await rl.question(`选择工作流：\n${optionText}\n输入序号或 ID（默认 1）：`)).trim();
  return workflows.find((workflow, index) => answer === workflow.id || answer === String(index + 1)) || workflows[0];
}

function createQuestioner() {
  if (!input.isTTY) {
    const answers = fs.readFileSync(0, 'utf8').split(/\r?\n/);
    let index = 0;
    return {
      async question(prompt) {
        output.write(prompt);
        const answer = answers[index] ?? '';
        index += 1;
        return answer;
      },
      close() {},
    };
  }
  return readline.createInterface({ input, output });
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function slugify(value, fallback) {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return slug || fallback;
}

function dateParts() {
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hour12: false,
  }).formatToParts(new Date()).reduce((acc, part) => {
    acc[part.type] = part.value;
    return acc;
  }, {});
  return parts;
}

function nowStamp() {
  const parts = dateParts();
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

function compactDateLabel() {
  const parts = dateParts();
  return `今天 ${Number(parts.month)}月${Number(parts.day)}日（${parts.weekday}）`;
}

function fileStamp() {
  const parts = dateParts();
  return `${parts.year}${parts.month}${parts.day}-${parts.hour}${parts.minute}`;
}

function baseUrl() {
  return (process.env.DELIVERY_ROOM_BASE_URL || `http://127.0.0.1:${process.env.PORT || '8787'}`).replace(/\/+$/, '');
}

function titleFromNeed(need) {
  const firstLine = need.split(/\r?\n/).find((line) => line.trim()) || need;
  return firstLine
    .replace(/^#+\s*/, '')
    .replace(/[。.!?？：:，,].*$/, '')
    .trim()
    .slice(0, 40) || '新需求';
}

function workflowSummaryFromFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return '按项目定义的角色 workflow 推进；每个角色完成后必须 handoff 给下一个角色 session。';
  }
  const lines = fs.readFileSync(filePath, 'utf8').split('\n');
  const summaryLines = lines.slice(0, 24);
  if (lines.length > summaryLines.length) {
    summaryLines.push('', '[workflow 摘要已截断，完整内容见项目工作流文件]');
  }
  const fenceCount = summaryLines.filter((line) => line.trim().startsWith('```')).length;
  if (fenceCount % 2 === 1) {
    summaryLines.push('```');
  }
  return summaryLines.join('\n');
}

function roleContext(role) {
  return `- 角色 ID：${role.id || 'unknown'}
- 角色身份：${role.title || '角色'}
- 成员名：${role.name || '成员'}
- 职责：${role.responsibility || '按 workflow 执行当前步骤'}
- 能力边界：${role.capability || '只做本角色当前步骤，不越权替其他角色决策'}
- 头像：${role.avatar || 'avatar-01.png'}`;
}

function uniq(values) {
  return [...new Set(values)];
}

function absolutePathsFromText(text) {
  const matches = text.match(/\/Users\/[^\s，。；;,'"）)]+/g) || [];
  return uniq(matches.map((item) => item.replace(/[，。；;,.]+$/, '')))
    .filter((item) => fs.existsSync(item))
    .map((item) => fs.statSync(item).isDirectory() ? path.resolve(item) : path.dirname(path.resolve(item)));
}

function isSamePath(a, b) {
  return path.resolve(a) === path.resolve(b);
}

function accessForExternalRepo(need, projectRoot, repoPath, mentionedPaths) {
  if (!isSamePath(projectRoot, repoPath) && !mentionedPaths.some((item) => isSamePath(item, projectRoot)) && mentionedPaths.length > 1) {
    return 'write';
  }
  return /都有提交|都需要改|都要改|同时改|一起改|协作/.test(need) ? 'write' : 'read';
}

function detectRepos(need, projectRoot) {
  const mentionedPaths = absolutePathsFromText(need);
  const repos = [{
    name: path.basename(projectRoot) || projectRoot,
    path: path.resolve(projectRoot),
    access: 'write',
  }];
  for (const repoPath of mentionedPaths) {
    if (repos.some((repo) => isSamePath(repo.path, repoPath))) continue;
    repos.push({
      name: path.basename(repoPath) || repoPath,
      path: repoPath,
      access: accessForExternalRepo(need, projectRoot, repoPath, mentionedPaths),
    });
  }
  return repos;
}

function repoLines(repos) {
  return repos.map((repo) => `- ${repo.name}：${repo.access}（${repo.path}）`).join('\n');
}

function roleSlot(role, index) {
  return index === 0 ? 'owner' : (role.id || `role-${index + 1}`);
}

function projectRolePath(roomRoot, role) {
  return path.join(roomRoot, 'roles', `${role.id}.md`);
}

function ownerMarkdown(title, firstRole, repos, workflow) {
  const workflowTitle = workflow.title || workflow.id || '默认工作流';
  return `# Goal Owner - ${title}

- 来源角色：${firstRole.title} ${firstRole.name}
- 工作流：${workflowTitle}
- Owner 类型：goal-level snapshot

## 参与 repo

${repoLines(repos)}

## 职责

- 维护 goal 边界和红线。
- 选择并绑定参与项目和角色。
- 控制跨 repo 写入顺序。
- 收集各项目 Dev/QA 的证据。
- 派发或重派前写 Owner Decision。
- 判断继续、缩小、暂停、问用户或关闭。

## 约束

- 收到用户目标的当前 session 就是 Owner session。
- 不新开 Owner session。
- 不轮询下游角色；等下游 handoff 回来再继续。
- 项目细节交给各项目 Dev/QA，Owner 只收口目标和证据。
- 每次 Owner 继续工作前，先重读 goal.md、Owner role.md 和 workflow.md，不靠旧上下文记忆派发。
- 只有明确要求、重复错误或耐久职责缺口，才把最小规则沉淀到 role.md；不要写单次事实、路径、敏感信息或猜测。

## GStack-inspired stance

- 模版：Owner / CEO-Founder
- 做法：先重构问题再派发任务，明确继续/缩小/暂停/问用户/关闭、验收口径、非目标和下次回流条件。
- 保留：这是从 gstack 迁移来的角色姿态增强，不覆盖本角色已有职责、能力边界、红线和 handoff gate。
`;
}

function roleSnapshot(roomRoot, role, slot, bindingPath) {
  const sourcePath = projectRolePath(roomRoot, role);
  return {
    slot,
    role,
    sourcePath,
    bindingPath,
    content: fs.existsSync(sourcePath) ? fs.readFileSync(sourcePath, 'utf8') : '',
  };
}

function buildRoleBindings({ roomRoot, goalId, roles, repos, workflow }) {
  const crossProject = repos.filter((repo) => repo.access === 'write').length > 1 || repos.length > 1;
  const bindings = {};
  const snapshots = [];
  roles.forEach((role, index) => {
    const slot = roleSlot(role, index);
    const bindingPath = slot === 'owner' && crossProject
      ? `goals/${goalId}/roles/owner.md`
      : `roles/${role.id}.md`;
    bindings[slot] = {
      roleId: role.id,
      title: role.title,
      name: role.name,
      path: bindingPath,
      repoPath: repos[0]?.path || '',
      access: slot === 'owner' ? 'owner' : 'write',
    };
    snapshots.push(roleSnapshot(roomRoot, role, slot, bindingPath));
  });
  return { bindings, snapshots, crossProject };
}

function roleBindingLines(bindings) {
  return Object.entries(bindings)
    .map(([slot, binding]) => `- ${slot} -> ${binding.title} ${binding.name || ''}（${binding.path}）`)
    .join('\n');
}

function makeGoal(title, need, workflowSummary, firstRoleTitle, workflow, workflowPath, rolesPath, mode = 'run', repos = [], roleBindings = {}) {
  const workflowTitle = workflow.title || workflow.id || '默认工作流';
  const workflowId = workflow.id || 'default';
  const planSection = mode === 'plan' ? `
## Plan 模式

- 本 goal 只做需求预读和决策点暴露，不派发研发/QA，不改代码，不启动真实 QA。
- 起始角色先看需求、项目工作流、角色定义和必要源码/文档；如果有需要 owner 决策的事，提前列出来。
- 决策点要写清：问题、可选项、推荐默认项、影响；没有决策点时写“无阻塞决策点”并给建议下一步。
- 不向用户发交互式提问；只在 room 和回复里输出 decision-needed 或 no-decision-needed，然后停止。
` : '';
  const handoffGoal = mode === 'plan' ? `- plan 模式只做起始角色预读；完成 room 更新后停止，不 handoff，不开下游 session。` : `- 每个角色完成后，必须更新聊天室，并给 workflow 指定的下一个角色 session 发 handoff 消息。
- 收到用户目标的当前会话就是 Owner，不要另开 Owner session。
- handoff 回 Owner 时发回当前 Owner 会话；handoff 给非 Owner 角色时，使用绑定当前 room 的新 session，不能复用其他 room/goal 的旧 session。
- 发出 handoff 后，当前角色停止本轮；不要轮询等待下游 session。
- 下游完成后把信息 handoff 回 Owner；Owner 等 handoff 回来再继续。
- handoff 消息必须携带下一角色上下文：角色名、成员名、职责、能力边界、角色定义文件路径。`;
  const firstSlice = mode === 'plan' ? `- PLAN：由起始角色预读需求、必要源码/文档、角色定义和 workflow。
- PLAN 只输出 no-decision-needed 或 decision-needed，不派发执行。` : `- S1：由起始角色把需求收敛成最小可流转步骤，明确当前步骤、下一个角色、交付物和回退路径。
- S1 必须包含 Owner Decision：当前证据、选择继续/缩小/暂停/问用户/关闭、理由和下一步。
- S1 只有在 workflow 的下一角色和 handoff 方式明确后才算完成。`;
  const acceptance = mode === 'plan' ? `- 聊天记录包含时间、角色、预读结论、证据、决策点和建议下一步。
- 必须明确写 no-decision-needed 或 decision-needed。
- 不 handoff、不新开下游 session、不改代码、不启动真实 QA、不向用户发交互式问题。` : `- 聊天记录包含时间、角色、动作、证据、卡点、下一步。
- Owner/决策角色每次派发前都写 Owner Decision；连续失败、范围漂移、用户纠偏或任务退化成局部细节时必须先回 Owner 重排。
- 每个步骤完成后，必须有下一角色 handoff 消息。
- Owner 使用收到目标的当前会话；handoff 回 Owner 时发回当前 Owner，handoff 给非 Owner 角色时才新开当前 room 的 session。
- 下游角色完成后必须把结果 handoff 回 Owner；Owner 不轮询。
- 每个角色 session 都必须带着自己的角色上下文执行，不只拿通用 goal。
- 如果下一角色或 session 缺失，必须记录 blocked：handoff blocked: missing next role/session。
- 终止步骤必须给出 owner-facing closeout 或人工验收步骤。`;
  const goal = `# Goal: ${title}

## 用户原始需求

${need.trim()}
${planSection}

## 交付目标

- 起始角色：${firstRoleTitle}
- 使用工作流：${workflowTitle}（${workflowId}）
- 按项目专属 workflow 推进，不假设固定角色。
- 参与 repo：
${repoLines(repos)}
- 本次 roleBindings：
${roleBindingLines(roleBindings)}
- 每个角色只做自己当前步骤的工作。
- 起始角色默认承担 workflow owner/决策角色：派发前先判断继续、缩小、暂停、问用户或关闭，并写清理由。
- 任务包/验收样例是候选 backlog，不是必须照单跑完的固定流水线；证据变化时允许调整顺序、缩范围或停止。
- Refresh：每次角色开始前先重读 goal.md、当前角色 role.md、Owner role.md 和 workflow.md。
- Sync：handoff 前只同步本轮改变过的 room、进度、右栏或 rooms.json。
- Learn：只沉淀明确要求、重复错误或耐久职责缺口；不把单次事实、路径、敏感信息或猜测写进 role.md。
${handoffGoal}
- Owner 每次更新 room 时必须同步详情页进度：调整 \`#goal-progress\` 的 \`data-progress\`（0-100）和 \`data-progress-note\`。
- 所有关键事实沉淀到本 goal 的只读聊天室，老板通过列表页进入即可查看。

## 项目专属工作流

${workflowSummary}

## 第一切片建议

${firstSlice}

## 验收标准

${acceptance}

## 执行方式

- 共享聊天室：.d-room/goals/<goal-id>/room.html
- 项目角色：.d-room/${rolesPath}
- 项目工作流：.d-room/${workflowPath}
`;
  return goal.length <= 4000 ? goal : `${goal.slice(0, 3960)}\n\n[goal 已按 4000 字以内截断]\n`;
}

function buildRoleItems(roles, roleDocsDir) {
  return roles.map((role) => {
    const kind = '';
    const avatarClass = kind ? ` ${kind}` : '';
    const nameClass = kind ? ` ${kind}` : '';
    const rolePath = `${roleDocsDir}/${role.id}.md`;
    return `          <button class="role-item" type="button" data-role-path="${escapeHtml(rolePath)}" data-role-title="${escapeHtml(role.title)}">
            <img class="avatar${avatarClass}" src="./avatars/${escapeHtml(role.avatar)}" alt="${escapeHtml(role.title)}">
            <div class="role-copy">
              <p class="role-name${nameClass}"><strong>${escapeHtml(role.title)}</strong></p>
              <p class="role-desc">${escapeHtml(role.name)}<br><span class="role-online">● 在线</span></p>
              <span class="role-tag${nameClass}">${escapeHtml(role.capability || role.responsibility || '项目协作')}</span>
            </div>
          </button>`;
  }).join('\n');
}

function replaceFirstRoleList(html, roles, roleDocsDir) {
  const headingPattern = /<span>角色（\d+）<\/span>/;
  let next = html.replace(headingPattern, `<span>角色（${roles.length}）</span>`);
  const marker = '        <div class="role-list">\n';
  const start = next.indexOf(marker);
  if (start === -1) {
    return next;
  }
  const sectionEnd = next.indexOf('        </div>\n      </section>', start);
  if (sectionEnd === -1) {
    return next;
  }
  const blockEnd = sectionEnd + '        </div>'.length;
  return `${next.slice(0, start)}${marker}${buildRoleItems(roles, roleDocsDir)}\n${next.slice(blockEnd)}`;
}

function buildRoomHtml({ title, goalId, goal, roles, updatedAt, workflow, urls, mode = 'run' }) {
  let html = fs.readFileSync(path.join(assetsDir, 'delivery-room-template.html'), 'utf8');
  const starter = roles[0];
  const workflowTitle = workflow.title || workflow.id || '默认工作流';
  const workflowPath = workflow.path || 'workflows/workflow.md';
  const rolesPath = workflow.rolesPath || 'roles.json';
  const roleDocsDir = rolesPath.endsWith('/roles.json') ? `../../${rolesPath.slice(0, -'/roles.json'.length)}/roles` : '../../roles';
  const mentions = roles
    .filter((role) => role.id !== starter.id)
    .slice(0, 4)
    .map((role) => `<span class="mention">@${escapeHtml(role.title)}</span>`)
    .join(' ');
  const safeTitle = escapeHtml(title);
  const safeGoalSummary = escapeHtml(goal.split('\n').slice(0, 16).join('\n')).replace(/\n/g, '<br>');

  const isPlan = mode === 'plan';
  const sliceTitle = isPlan ? 'PLAN 需求预读' : 'S1 需求澄清';
  const sliceGoal = isPlan
    ? '先读需求和必要上下文，列出需要 owner 决策的事项；不派发执行。'
    : '写 Owner Decision，把需求收敛成 workflow 可执行的下一步，并完成下一角色 handoff。';
  const kickoffText = isPlan
    ? `<p>${mentions} 已创建 plan-mode goal，先进入 PLAN：${escapeHtml(starter.title)} 只做需求预读、风险/决策点暴露，不派发执行。</p>\n            <p><span class="highlight">${safeGoalSummary}</span></p>`
    : `<p>${mentions} 已创建 goal，先进入 S1：${escapeHtml(starter.title)} 先写 Owner Decision，再按 workflow 明确当前步骤、下一个角色和 handoff 要求。</p>\n            <p><span class="highlight">${safeGoalSummary}</span></p>`;

  html = html
    .replace('Delivery Room Template', `${safeTitle} - D·room开发聊天室`)
    .replace('href="/" aria-label="返回全局对话入口"', `href="${escapeHtml(urls.workspaceList || urls.list || '/')}" aria-label="返回全局对话入口"`)
    .replace('href="../../index.html"', `href="${escapeHtml(urls.workspaceList || urls.list || '/')}"`)
    .replace('proj-XXXX-需求标题', escapeHtml(goalId))
    .replace('S1 待填写', sliceTitle)
    .replace('默认工作流', escapeHtml(workflowTitle))
    .replace('../../workflows/default/workflow.md', `../../${escapeHtml(workflowPath)}`)
    .replace('../../workflows/default/roles.json', `../../${escapeHtml(rolesPath)}`)
    .replace('YYYY-MM-DD HH:mm', updatedAt)
    .replace('今天 5月17日（周五）', compactDateLabel())
    .replace('<img class="avatar" src="./avatars/pm-xiaoyu.png" alt="角色">', `<img class="avatar" src="./avatars/${escapeHtml(starter.avatar)}" alt="${escapeHtml(starter.title)}">`)
    .replace('<span class="speaker pm">角色1</span>', `<span class="speaker pm">${escapeHtml(starter.title)}</span>`)
    .replace('<strong>姓名待填</strong>', `<strong>${escapeHtml(starter.name)}</strong>`)
    .replace('<time datetime="YYYY-MM-DDTHH:mm:ss+08:00">HH:mm</time>', `<time>${updatedAt.slice(11)}</time>`)
    .replace(
      '<p><span class="mention">@下一角色</span> 这里写第一条 workflow 步骤、范围边界、交付物和 handoff 要求。</p>\n            <p><span class="highlight">后续 session 追加消息时，复制本文件底部的 message template，并插入到 CHAT_APPEND_ANCHOR 前。</span></p>',
      kickoffText,
    )
    .replace('切片标题待填', sliceTitle)
    .replace('这里写当前切片的一句话目标。', sliceGoal)
    .replace('负责人：</dt><dd>待填写', `负责人：</dt><dd>${escapeHtml(starter.title)} ${escapeHtml(starter.name)}`)
    .replace('下一角色：</dt><dd>待填写', `下一角色：</dt><dd>${escapeHtml((roles[1] || starter).title)} ${escapeHtml((roles[1] || starter).name)}`);

  return replaceFirstRoleList(html, roles, roleDocsDir);
}

function sessionPrompt(goalId, title, roomRoot, firstRole, urls, workflow, workflowPath, rolesPath, repos, roleBindings, mode = 'run') {
  const workflowTitle = workflow.title || workflow.id || '默认工作流';
  const workflowId = workflow.id || 'default';
  const firstRoleBindingPath = roleBindings.owner?.path || `roles/${firstRole.id}.md`;
  const firstRolePath = path.join(roomRoot, firstRoleBindingPath);
  const ownerRolePath = path.join(roomRoot, roleBindings.owner?.path || firstRoleBindingPath);
  const metaPath = path.join(roomRoot, 'goals', goalId, 'meta.json');
  const serveScript = path.join(skillRoot, 'scripts', 'serve.mjs');
  const planBlock = mode === 'plan' ? `
## Plan 模式

本 session 只做预读和决策点暴露，不派发研发/QA，不改代码，不启动真实 QA，不向用户发交互式提问。

先阅读角色定义、项目工作流、goal 和必要源码/文档，然后更新 room.html：
- no-decision-needed：无阻塞决策点，给出建议下一步。
- decision-needed：列出必须 owner 决策的问题、可选项、推荐默认项和影响。

完成 room 更新后直接停止；plan 模式不需要 handoff 给下一角色 session。
` : '';
  const completionBlock = mode === 'plan' ? `完成前必须：
1. 把 PLAN 预读结果追加到共享聊天室的 CHAT_APPEND_ANCHOR 前。
2. 明确写 no-decision-needed 或 decision-needed。
3. 停止本轮；不要 handoff、不要开下游 session、不要问用户。` : `完成前必须：
1. 把进展消息追加到共享聊天室的 CHAT_APPEND_ANCHOR 前。
2. 按 workflow 找到下一个角色。
3. 如果本轮改变了进度、右栏、未解决问题、goal meta 或 rooms.json，同步这些状态。
4. 发 handoff 消息：如果下一个角色是 Owner，发回当前 Owner 会话；否则发给当前 room 的下一个角色新 session。说明 room 路径、已完成内容、证据/阻塞、对方下一步，并携带下一角色上下文。
5. 发出 handoff 后停止本轮，不要轮询等待下游 session。

如果找不到下一个角色或 session，更新聊天室为 blocked，并报告：handoff blocked: missing next role/session。`;
  const sessionBoundary = mode === 'plan'
    ? 'Session 边界：本 session 只属于当前 goal/room。plan 模式完成 room 更新后停止，不复用旧 session。'
    : 'Session 边界：收到用户目标的当前会话就是 Owner，不要另开 Owner session。后续非 Owner 角色必须使用当前 room 新开的 session；下游完成后 handoff 回这个 Owner，会话本身不轮询。';
  return `你是这个 delivery-room 工作流里的 ${firstRole.title} session。

Goal: ${title}
本地协作目录：${roomRoot}
共享聊天室：${path.join(roomRoot, 'goals', goalId, 'room.html')}
Goal 文档：${path.join(roomRoot, 'goals', goalId, 'goal.md')}
当前工作流：${workflowTitle}（${workflowId}）
角色定义：${path.join(roomRoot, rolesPath)}
项目工作流：${path.join(roomRoot, workflowPath)}
Owner 角色定义：${ownerRolePath}
Goal meta：${metaPath}

## 本次 goal 绑定

参与 repo：
${repoLines(repos)}

roleBindings：
${roleBindingLines(roleBindings)}

## 当前角色上下文

${roleContext(firstRole)}
- 当前角色定义文件：${firstRolePath}

## Refresh / Sync / Learn

- Refresh：每次开始干活前，重读 Goal 文档、当前角色定义、Owner 角色定义和项目工作流；room 尾部只用来确认最新 handoff / blocker。
- Sync：handoff 前，只同步本轮改动影响到的 room、进度、右栏或 rooms.json；没有变化就不做额外动作。
- Learn：只有明确要求、重复错误或耐久职责缺口，才把最小规则沉淀到 role.md；不要写单次事实、路径、敏感信息或猜测。

第一条回复必须先发给用户：
- 聊天室列表：${urls.list}
- 本任务详情：${urls.detail}

启动聊天室前先探活，不要先问用户：
\`curl -fsS ${urls.list}/ >/dev/null || node "${serveScript}"\`
如果 ${urls.list}/ 已经可访问，直接复用，不要重新启动服务。

先按 Refresh 规则重读必要文件。只做 ${firstRole.title} 在当前 workflow 步骤中的工作。
${planBlock}

如果 ${firstRole.title} 是 workflow owner/决策角色，派发任何任务前必须先写 Owner Decision：
- 当前证据和最新用户指令。
- 选择：继续 / 缩小 / 暂停 / 问用户 / 关闭。
- 为什么现在仍值得做，或为什么要停/缩。
- 下一角色、允许调整范围、必须回报给 owner 的条件。
- 同步更新 room.html 右栏 #goal-progress 的 data-progress（0-100）和 data-progress-note，说明当前完成度依据。

任务包/验收样例只是候选 backlog。连续失败、范围漂移、用户纠偏或任务退化成局部细节时，先回 owner 重排，不要惯性派回执行角色。

${sessionBoundary}

${completionBlock}`;
}

async function main() {
  const projectRoot = process.cwd();
  const workspaceName = path.basename(projectRoot) || projectRoot;
  const roomRoot = path.join(projectRoot, '.d-room');
  if (!fs.existsSync(roomRoot)) {
    console.error('未找到 .d-room/，请先运行 init。');
    process.exit(1);
  }
  const metaPath = path.join(roomRoot, 'meta.json');
  const meta = readJson(metaPath, {});
  if (meta.workspaceName !== workspaceName || meta.workspacePath !== projectRoot) {
    writeJson(metaPath, {
      ...meta,
      workspaceName,
      workspacePath: projectRoot,
    });
  }

  const rl = createQuestioner();
  const { need: argNeed, workflowId: requestedWorkflowId, mode } = parseArgs(process.argv.slice(2));
  const planMode = mode === 'plan';
  const need = argNeed || (planMode ? '' : await rl.question('说出你的需求：'));
  if (!need.trim()) {
    rl.close();
    console.error('需求不能为空。');
    process.exit(1);
  }

  const title = titleFromNeed(need);
  const goalId = `${fileStamp()}-${slugify(title, 'goal')}`;
  const goalDir = path.join(roomRoot, 'goals', goalId);
  const workflows = loadWorkflows(roomRoot);
  const workflow = await chooseWorkflow(workflows, requestedWorkflowId, rl, { noPrompt: planMode });
  const workflowPath = workflow.path || 'workflows/workflow.md';
  const rolesPath = workflow.rolesPath || 'roles.json';
  const workflowFilePath = path.join(roomRoot, workflowPath);
  const workflowSummary = workflowSummaryFromFile(workflowFilePath);
  const roles = readJson(path.join(roomRoot, rolesPath), readJson(path.join(roomRoot, 'roles.json'), []));
  const fallbackRole = { id: 'role-01', title: '角色1', name: '成员1', avatar: 'avatar-01.png', capability: '项目协作' };
  const activeRoles = roles.length ? roles : [fallbackRole];
  const firstRole = activeRoles[0];
  const repos = detectRepos(need, projectRoot);
  const { bindings: roleBindings, snapshots: roleSnapshots, crossProject } = buildRoleBindings({
    roomRoot,
    goalId,
    roles: activeRoles,
    repos,
    workflow,
  });
  const goal = makeGoal(title, need, workflowSummary, firstRole.title, workflow, workflowPath, rolesPath, mode, repos, roleBindings);
  const urls = globalRoomUrls(projectRoot, goalId, baseUrl());

  ensureDir(goalDir);
  ensureDir(path.join(goalDir, 'chat'));
  ensureDir(path.join(goalDir, 'evidence'));
  ensureDir(path.join(goalDir, 'roles'));
  copyAppAssets(roomRoot);
  copyAvatars(path.join(goalDir, 'avatars'));
  fs.copyFileSync(path.join(assetsDir, 'index-template.html'), path.join(roomRoot, 'index.html'));

  fs.writeFileSync(path.join(goalDir, 'roles', 'owner.md'), ownerMarkdown(title, firstRole, repos, workflow), 'utf8');
  writeJson(path.join(goalDir, 'role-snapshots.json'), roleSnapshots);
  writeJson(path.join(goalDir, 'meta.json'), {
    id: goalId,
    title,
    mode,
    owner: firstRole.title,
    ownerKind: crossProject ? 'goal-level' : 'project-role',
    createdAt: nowStamp(),
    updatedAt: nowStamp(),
    workflowId: workflow.id || 'default',
    workflowTitle: workflow.title || workflow.id || '默认工作流',
    workflowPath,
    rolesPath,
    store: {
      type: repos.filter((repo) => repo.access === 'write').length > 1 ? 'initiative-or-cross-project' : 'project',
      path: roomRoot,
    },
    repos,
    roleBindings,
    roleSnapshotsPath: 'role-snapshots.json',
  });
  fs.writeFileSync(path.join(goalDir, 'goal.md'), goal, 'utf8');
  fs.writeFileSync(
    path.join(goalDir, 'session-prompt.md'),
    sessionPrompt(goalId, title, roomRoot, firstRole, urls, workflow, workflowPath, rolesPath, repos, roleBindings, mode),
    'utf8',
  );
  fs.writeFileSync(
    path.join(goalDir, 'room.html'),
    buildRoomHtml({
      title,
      goalId,
      goal,
      roles: activeRoles,
      updatedAt: nowStamp(),
      workflow,
      urls,
      mode,
    }),
    'utf8',
  );

  const roomsPath = path.join(roomRoot, 'rooms.json');
  const rooms = readJson(roomsPath, []).filter((room) => room.id !== goalId);
  rooms.unshift({
    id: goalId,
    title,
    status: planMode ? 'plan' : 'planning',
    slice: planMode ? 'PLAN requirement review' : 'S1 workflow handoff',
    workflowId: workflow.id || 'default',
    workflowTitle: workflow.title || workflow.id || '默认工作流',
    owner: firstRole.title,
    ownerKind: crossProject ? 'goal-level' : 'project-role',
    repos,
    roleBindings,
    summary: need.trim().replace(/\s+/g, ' ').slice(0, 120),
    updatedAt: nowStamp(),
    href: `goals/${goalId}/room.html`,
  });
  writeJson(roomsPath, rooms);
  const portal = syncGlobalPortal({ projectRoot, roomRoot, baseUrl: baseUrl() });

  console.log('\n已生成 goal（4000 字以内）：\n');
  console.log(goal);
  console.log(`\n使用工作流：${workflow.title || workflow.id} (${workflow.id || 'default'})`);
  console.log(`\n聊天室详情页：${path.join(goalDir, 'room.html')}`);
  console.log(`session prompt：${path.join(goalDir, 'session-prompt.md')}`);
  console.log(`聊天室列表：${urls.list}`);
  console.log(`本任务详情：${urls.detail}`);
  console.log(`全局入口目录：${portal.root}`);

  if (planMode) {
    rl.close();
    console.log(`\nplan 模式已生成，不会询问或派发执行。当前会话就是 ${firstRole.title}/Owner；请按 session-prompt.md 预读并更新 room。`);
    return;
  }

  rl.close();
  console.log(`\n当前收到目标的会话就是 ${firstRole.title}/Owner，不再新开 Owner session。请当前 Owner 按 session-prompt.md 继续；需要下游角色时再新开当前 room 专属 session。`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
