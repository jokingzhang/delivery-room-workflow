#!/usr/bin/env node
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import { syncGlobalPortal } from './portal.mjs';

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

function slugify(value, fallback) {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || fallback;
}

function todayStamp() {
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

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function defaultWorkflow(roles) {
  if (roles.length === 1) {
    return `${roles[0].title} -> ${roles[0].title}：独立推进、记录证据、给 owner-facing closeout；如果有下一轮，仍回到 ${roles[0].title}。`;
  }
  const owner = roles[0];
  return roles
    .slice(1)
    .flatMap((role) => [
      `${owner.title} -> ${role.title}：${owner.title} 先写 Owner Decision，判断继续/缩小/暂停/问用户/关闭，再派发最小任务给 ${role.title}。`,
      `${role.title} -> ${owner.title}：${role.title} 完成当前步骤、更新聊天室、携带证据/阻塞和最小建议 handoff 回 ${owner.title} 决策。`,
    ])
    .join('\n');
}

function parseWorkflowEdges(roles, workflow) {
  const edges = [];
  const titles = roles.map((role) => role.title);
  const handoffPattern = /->|→|=>|handoff|交给|给|通知|返回|回|派回/i;
  for (const line of workflow.split(/\r?\n/)) {
    for (const from of titles) {
      const fromIndex = line.indexOf(from);
      if (fromIndex === -1) continue;
      for (const to of titles) {
        const toIndex = line.indexOf(to, fromIndex + from.length);
        if (toIndex === -1) continue;
        if (handoffPattern.test(line.slice(fromIndex + from.length, toIndex))) {
          edges.push([from, to]);
        }
      }
    }
  }
  return edges;
}

function reachableFrom(start, adjacency) {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length) {
    const current = queue.shift();
    for (const next of adjacency.get(current) || []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return seen;
}

function validateWorkflowClosure(roles, workflow) {
  const titles = roles.map((role) => role.title);
  const errors = [];
  const missing = titles.filter((title) => !workflow.includes(title));
  if (missing.length) {
    errors.push(`缺少角色：${missing.join('、')}`);
  }
  const edges = parseWorkflowEdges(roles, workflow);
  const adjacency = new Map(titles.map((title) => [title, new Set()]));
  for (const [from, to] of edges) {
    adjacency.get(from)?.add(to);
  }
  const noOutgoing = titles.filter((title) => (adjacency.get(title)?.size || 0) === 0);
  if (noOutgoing.length) {
    errors.push(`没有下一角色：${noOutgoing.join('、')}`);
  }
  if (titles.length > 1) {
    const first = titles[0];
    const fromFirst = reachableFrom(first, adjacency);
    const unreachable = titles.filter((title) => !fromFirst.has(title));
    if (unreachable.length) {
      errors.push(`起始角色无法到达：${unreachable.join('、')}`);
    }
    const cannotReturn = titles.filter((title) => !reachableFrom(title, adjacency).has(first));
    if (cannotReturn.length) {
      errors.push(`无法回到起始角色 ${first}：${cannotReturn.join('、')}`);
    }
  }
  return { ok: errors.length === 0, errors };
}

function selfCheckWorkflowClosure() {
  const roles = [{ title: 'PM' }, { title: '研发' }, { title: 'QA' }];
  assert.equal(validateWorkflowClosure(roles, 'PM -> 研发\n研发 -> PM\nPM -> QA\nQA -> PM').ok, true);
  assert.equal(validateWorkflowClosure(roles, 'PM -> 研发\n研发 -> QA').ok, false);
  const workflow = defaultWorkflow(roles);
  assert.equal(workflow.includes('研发 -> PM'), true);
  assert.equal(workflow.includes('QA -> PM'), true);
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

function ensureGitignore(projectRoot) {
  const gitignorePath = path.join(projectRoot, '.gitignore');
  const ignoreLine = '.d-room/';
  const current = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
  const lines = current.split(/\r?\n/).map((line) => line.trim());
  if (lines.includes(ignoreLine)) {
    return false;
  }
  const prefix = current && !current.endsWith('\n') ? '\n' : '';
  fs.appendFileSync(gitignorePath, `${prefix}${ignoreLine}\n`, 'utf8');
  return true;
}

function roleMarkdown(role, projectTitle, workflowPath, avatarPrefix = '../avatars') {
  return `# ${role.title} ${role.name}

- 项目：${projectTitle}
- 角色 ID：${role.id}
- 头像：${avatarPrefix}/${role.avatar}
- 职责：${role.responsibility}
- 能力边界：${role.capability}
- 项目工作流：${workflowPath}

## 什么时候发言

- 开始处理一个切片时，说明目标、范围和下一步。
- 如果你是 workflow 的决策/owner 角色，派发前必须写 Owner Decision：当前证据、继续/缩小/暂停/问用户/关闭的选择、理由、下一步。
- 收到用户目标的当前会话就是 owner；不要为了启动 goal 另开 owner session。
- 遇到不确定产品行为、范围、风险、验收口径时，按 workflow 找决策角色；没有决策角色就问 owner。
- 如果连续失败、范围漂移、用户纠偏或任务退化成局部细节，先回决策/owner 角色重新判断，不要惯性派回执行角色。
- 完成阶段性动作后，写清楚时间、干了什么、证据在哪里、下一步是谁。
- 发出 handoff 后停止当前轮次，不要轮询等待下游 session 进展。

## Handoff Gate

- 不能只更新聊天室就结束。
- 必须按 workflow 找到下一个角色，并给对方 session 发消息。
- 消息里必须写清：room 路径、当前步骤、已完成内容、证据/阻塞、对方下一步、下一角色上下文。
- handoff 回 owner 时发回当前 owner 会话；handoff 给非 owner 角色时才使用当前 room 的新 session。
- 如果找不到下一个角色或 session，必须把聊天室状态标记为 blocked，并报告：handoff blocked: missing next role/session。

## 输出要求

- 聊天记录必须可被老板直接阅读。
- 不写空泛进度；每次更新都要带状态、证据或明确卡点。
- 只读页面不提供老板输入框，所有进度由角色 session 追加。
`;
}

if (process.env.DELIVERY_ROOM_WORKFLOW_SELF_CHECK === '1') {
  selfCheckWorkflowClosure();
  console.log('delivery-room workflow self-check passed');
  process.exit(0);
}

function workflowDiagram(roles) {
  const owner = roles[0];
  const lines = ['```mermaid', 'flowchart TD', `  A["用户提出需求"] --> B["${owner.title} 写 Owner Decision"]`];
  roles.slice(1).forEach((role, index) => {
    const node = String.fromCharCode(67 + index);
    lines.push(`  B --> ${node}["${role.title} 执行并记录证据"]`);
    lines.push(`  ${node} --> B`);
  });
  lines.push('  B --> Z{"继续推进?"}');
  lines.push('  Z -- 是 --> B');
  lines.push('  Z -- 否 --> Y["owner-facing closeout"]');
  lines.push('```');
  return lines.join('\n');
}

async function main() {
  const projectRoot = process.cwd();
  const workspaceName = path.basename(projectRoot) || projectRoot;
  const roomRoot = path.join(projectRoot, '.d-room');
  const rl = createQuestioner();

  const projectTitle = (await rl.question('项目/频道标题（默认：D·room开发聊天室）：')).trim() || 'D·room开发聊天室';
  const countText = (await rl.question('这个项目有几个角色？（默认：3）：')).trim();
  const roleCount = Math.max(1, Number.parseInt(countText || '3', 10) || 3);
  const roles = [];

  for (let index = 0; index < roleCount; index += 1) {
    const preset = {
      id: `role-${String(index + 1).padStart(2, '0')}`,
      title: `角色${index + 1}`,
      name: `成员${index + 1}`,
      responsibility: '补充该角色在项目中的职责',
      capability: '补充该角色能处理的事情',
    };
    const displayIndex = index + 1;
    const title = (await rl.question(`角色 ${displayIndex} 名称/身份（默认：${preset.title}）：`)).trim() || preset.title;
    const name = (await rl.question(`角色 ${displayIndex} 成员名（默认：${preset.name}）：`)).trim() || preset.name;
    const responsibility = (await rl.question(`角色 ${displayIndex} 职责（默认：${preset.responsibility}）：`)).trim() || preset.responsibility;
    const capability = (await rl.question(`角色 ${displayIndex} 能干什么/边界（默认：${preset.capability}）：`)).trim() || preset.capability;
    const avatar = avatarNames[index % avatarNames.length];
    roles.push({
      id: slugify(title, preset.id),
      title,
      name,
      responsibility,
      capability,
      avatar,
      online: true,
    });
  }

  const workflow = (await rl.question('角色之间的协作工作流是什么样？必须用“角色A -> 角色B”写成闭环，每步写交付物和回退路径：')).trim()
    || defaultWorkflow(roles);

  const workflowCheck = validateWorkflowClosure(roles, workflow);
  if (!workflowCheck.ok) {
    rl.close();
    console.error('\n工作流闭环检查失败，未创建 .d-room：');
    workflowCheck.errors.forEach((error) => console.error(`- ${error}`));
    console.error(`请用明确的“${roles[0].title} -> 下一个角色”写法，保证每个角色都能沿 workflow 回到 ${roles[0].title}。`);
    process.exit(1);
  }

  rl.close();

  ensureDir(roomRoot);
  ensureDir(path.join(roomRoot, 'roles'));
  ensureDir(path.join(roomRoot, 'workflows'));
  ensureDir(path.join(roomRoot, 'goals'));
  copyAppAssets(roomRoot);
  copyAvatars(path.join(roomRoot, 'avatars'));
  fs.copyFileSync(path.join(assetsDir, 'index-template.html'), path.join(roomRoot, 'index.html'));

  const workflowId = 'default';
  const workflowTitle = '默认工作流';
  const workflowDir = path.join(roomRoot, 'workflows', workflowId);
  const workflowRolesDir = path.join(workflowDir, 'roles');
  const workflowPath = `workflows/${workflowId}/workflow.md`;
  const legacyWorkflowPath = 'workflows/workflow.md';
  const workflowContent = `# ${projectTitle} 项目协作工作流

- 初始化时间：${todayStamp()}
- 只读看板：index.html
- 工作流 ID：${workflowId}
- 工作流名称：${workflowTitle}

## 工作流

${workflow}

## 流程图

${workflowDiagram(roles)}

## 默认运行约定

- 每个大目标用 \`say\` 生成一个 goal 和一个聊天室详情页。
- 每个角色 session 把关键事实写入对应聊天室：时间、动作、证据、卡点、下一步。
- 收到用户目标的当前会话就是 owner；不要为了启动 goal 另开 owner session。
- 默认第一角色是 workflow owner/决策角色；执行角色完成、失败或卡住后先回 owner，由 owner 判断继续、缩小、暂停、问用户或关闭。
- Owner 每次派发前必须写 Owner Decision；任务列表只是候选 backlog，不是必须按顺序跑完的流水线。
- 同一问题连续失败、范围漂移、用户纠偏或任务退化成局部细节时，必须回 owner 重新判断，不能让执行/验收角色惯性循环。
- 每个角色完成后，必须按本 workflow 给下一个角色 session 发 handoff 消息。
- handoff 回 owner 时发回当前 owner 会话；handoff 给非 owner 角色时才使用当前 room 的新 session。
- 发出 handoff 后停止当前轮次，不要轮询等待下游 session。
- handoff 消息必须携带下一角色上下文：角色名、成员名、职责、能力边界、角色定义文件路径。
- 如果找不到下一个角色或 session，当前角色不能声称完成，必须记录 blocked：handoff blocked: missing next role/session。
- 老板只读，不在页面里输入；所有协作由角色 session 追加记录。
`;

  ensureDir(workflowDir);
  ensureDir(workflowRolesDir);
  fs.writeFileSync(path.join(roomRoot, workflowPath), workflowContent, 'utf8');
  fs.writeFileSync(path.join(roomRoot, legacyWorkflowPath), workflowContent, 'utf8');

  for (const role of roles) {
    fs.writeFileSync(
      path.join(roomRoot, 'roles', `${role.id}.md`),
      roleMarkdown(role, projectTitle, legacyWorkflowPath),
      'utf8',
    );
    fs.writeFileSync(
      path.join(workflowRolesDir, `${role.id}.md`),
      roleMarkdown(role, projectTitle, workflowPath, '../../avatars'),
      'utf8',
    );
  }

  writeJson(path.join(roomRoot, 'roles.json'), roles);
  writeJson(path.join(workflowDir, 'roles.json'), roles);
  writeJson(path.join(roomRoot, 'workflows', 'index.json'), [{
    id: workflowId,
    title: workflowTitle,
    path: workflowPath,
    rolesPath: `workflows/${workflowId}/roles.json`,
  }]);
  if (!fs.existsSync(path.join(roomRoot, 'rooms.json'))) {
    writeJson(path.join(roomRoot, 'rooms.json'), []);
  }
  writeJson(path.join(roomRoot, 'meta.json'), {
    title: projectTitle,
    workspaceName,
    workspacePath: projectRoot,
    initializedAt: todayStamp(),
    readOnly: true,
  });

  const ignored = ensureGitignore(projectRoot);
  const portal = syncGlobalPortal({ projectRoot, roomRoot });
  console.log(`\n已初始化：${roomRoot}`);
  console.log(`- 角色定义：${path.join(roomRoot, 'roles')}`);
  console.log(`- 项目工作流：${path.join(roomRoot, workflowPath)}`);
  console.log(`- 列表页：${path.join(roomRoot, 'index.html')}`);
  console.log(`- 全局入口：${portal.indexPath}`);
  console.log(ignored ? '- 已向 .gitignore 追加 .d-room/' : '- .gitignore 已包含 .d-room/');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
