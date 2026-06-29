#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const skillRoot = path.resolve(scriptDir, '..');
const skillName = 'delivery-room-workflow';
const mode = process.argv[2] || 'both';

function targetRoots() {
  const home = os.homedir();
  return {
    codex: process.env.CODEX_SKILLS_DIR || path.join(process.env.CODEX_HOME || path.join(home, '.codex'), 'skills'),
    claude: process.env.CLAUDE_SKILLS_DIR || path.join(process.env.CLAUDE_HOME || path.join(home, '.claude'), 'skills'),
  };
}

function isOurSkill(dir) {
  const skillFile = path.join(dir, 'SKILL.md');
  return fs.existsSync(skillFile) && fs.readFileSync(skillFile, 'utf8').includes(`name: ${skillName}`);
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules' || entry.name === '.DS_Store') {
      continue;
    }
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else if (entry.isSymbolicLink()) {
      fs.symlinkSync(fs.readlinkSync(srcPath), destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function installOne(kind, baseDir) {
  const target = path.join(baseDir, skillName);
  fs.mkdirSync(baseDir, { recursive: true });
  if (fs.existsSync(target) || fs.lstatSync(target, { throwIfNoEntry: false })?.isSymbolicLink()) {
    const stat = fs.lstatSync(target);
    if (stat.isSymbolicLink()) {
      fs.unlinkSync(target);
    } else if (stat.isDirectory() && isOurSkill(target)) {
      fs.rmSync(target, { recursive: true, force: true });
    } else {
      throw new Error(`${target} exists and is not ${skillName}; aborting`);
    }
  }
  copyDir(skillRoot, target);
  console.log(`${kind}: installed ${target}`);
}

const roots = targetRoots();
const modes = mode === 'both' ? ['codex', 'claude'] : [mode];
for (const item of modes) {
  if (!roots[item]) {
    throw new Error(`usage: node scripts/install.mjs codex|claude|both`);
  }
  installOne(item, roots[item]);
}
