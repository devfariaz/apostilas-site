/** Identidade da instalação; configure PUBLIC_TEACHER_NAME na hospedagem. */
import { execSync } from 'node:child_process';
import { version as packageVersion } from '../../package.json';

function resolveCommitTitle(): string {
  const vercelMsg = process.env.VERCEL_GIT_COMMIT_MESSAGE || import.meta.env.PUBLIC_VERCEL_GIT_COMMIT_MESSAGE;
  if (vercelMsg) return String(vercelMsg).split(/\r?\n/)[0].trim();
  try {
    return execSync('git log -1 --pretty=%s', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
}

const commitTitle = resolveCommitTitle();

export const teacherName = import.meta.env.PUBLIC_TEACHER_NAME?.trim() || 'Professor Deivid Nobre';
export const siteTitle = `${teacherName} - Apostilas`;
export const systemVersion = commitTitle || packageVersion;
