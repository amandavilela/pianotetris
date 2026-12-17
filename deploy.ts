// Deploy: builds the site and publishes dist/ to the gh-pages branch.
//
// It uses a temporary git worktree for gh-pages, so the current branch and
// working tree are never touched, and it never force-pushes: each deploy is a
// normal commit on top of the previous one (history is kept).
//
// Run with: bun run deploy

import { $ } from 'bun';
import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, DIST } from './build';

const BRANCH = 'gh-pages';
const REMOTE = 'origin';

async function branchExists(ref: string): Promise<boolean> {
  return (await $`git rev-parse --verify --quiet ${ref}`.quiet().nothrow()).exitCode === 0;
}

/* checks out gh-pages in a temporary folder (creating an empty branch the first time) */
async function openWorktree(dir: string) {
  await $`git fetch ${REMOTE} ${BRANCH}`.quiet().nothrow(); // fails harmlessly on the first deploy

  if (await branchExists(`refs/remotes/${REMOTE}/${BRANCH}`)) {
    await $`git worktree add -B ${BRANCH} ${dir} ${REMOTE}/${BRANCH}`.quiet();
  } else if (await branchExists(`refs/heads/${BRANCH}`)) {
    await $`git worktree add ${dir} ${BRANCH}`.quiet();
  } else {
    // first deploy: an orphan branch, with no history from main
    await $`git worktree add --detach ${dir}`.quiet();
    await $`git checkout --orphan ${BRANCH}`.cwd(dir).quiet();
    await $`git rm -r --quiet --cached --ignore-unmatch .`.cwd(dir).quiet();
  }
}

/* replaces everything in the worktree (except .git) with the contents of dist/ */
async function replaceContents(dir: string) {
  for (const name of await readdir(dir)) {
    if (name !== '.git') await rm(join(dir, name), { recursive: true, force: true });
  }
  await cp(DIST, dir, { recursive: true });
}

async function deploy() {
  // only deploy committed code, so gh-pages always matches a commit on the source branch
  const dirty = (await $`git status --porcelain`.text()).trim();
  if (dirty) {
    console.error('There are uncommitted changes. Commit or stash them before deploying.');
    process.exit(1);
  }

  await build();

  const source = (await $`git rev-parse --short HEAD`.text()).trim();
  const dir = await mkdtemp(join(tmpdir(), 'piano-tetris-deploy-'));
  try {
    await openWorktree(dir);
    await replaceContents(dir);
    await $`git add --all`.cwd(dir).quiet();

    const changed = (await $`git status --porcelain`.cwd(dir).text()).trim();
    if (!changed) {
      console.log(`Nothing to deploy: ${BRANCH} already matches this build.`);
      return;
    }

    await $`git commit --quiet -m ${`Deploy ${source}`}`.cwd(dir);
    await $`git push ${REMOTE} ${BRANCH}`.cwd(dir);
    console.log(`Deployed ${source} to ${REMOTE}/${BRANCH}.`);
  } finally {
    await $`git worktree remove --force ${dir}`.quiet().nothrow();
    await rm(dir, { recursive: true, force: true });
  }
}

await deploy();
