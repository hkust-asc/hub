import assert from 'node:assert/strict'
import test from 'node:test'
import { SandboxSession } from '@malsuryc/sandbox'
import { fallbackBackTarget, parseRoute, trailSnapshotForCurrent } from '../src/catalog.ts'
import { conceptForAward } from '../src/platform/codex.ts'
import { weeks } from '../src/platform/curriculum.ts'
import { lessonContinuation } from '../src/platform/links.ts'
import { LearningProgress, stepBookmarkPosition } from '../src/platform/progress.ts'
import { searchDestinations } from '../src/platform/search.ts'
import { renderWeekView } from '../src/platform/views.ts'
import { CLUSTER_ONBOARDING_ID } from '../src/practice/cluster-onboarding-mission.ts'
import { SANDBOX_STORAGE_PREFIX } from '../src/practice/cluster-onboarding-mission.ts'
import { Game } from '../src/practice/engine/game.ts'
import { progressStore } from '../src/practice/engine/storage.ts'
import {
  STARTER_WS26_RESCUE_SCRIPT,
  WS26_CLUSTER_RESCUE_CARDS,
  WS26_CLUSTER_RESCUE_ID,
  clearWs26ClusterRescueStorage,
  ws26ClusterRescueMission,
} from '../src/practice/ws26-cluster-rescue-mission.ts'

test('Week 02 (ws26-02-cluster), two-track #weeks grouping, and ASC02 foundation cross-links hold cleanly', () => {
  const rescueRoute = parseRoute('#practice/ws26-cluster-rescue')
  assert.deepEqual(rescueRoute, { view: 'practice', sandbox: 'ws26-cluster-rescue' })
  assert.equal(
    trailSnapshotForCurrent(rescueRoute, '#practice/ws26-cluster-rescue', {} as never).route,
    '#practice/ws26-cluster-rescue',
  )
  assert.equal(fallbackBackTarget(rescueRoute, {} as never)?.route, '#practice')

  const weekRoute = parseRoute('#weeks/ws26-02-cluster')
  assert.deepEqual(weekRoute, { view: 'weeks', week: 'ws26-02-cluster' })

  const ws26Week = weeks.find(w => w.id === 'ws26-02-cluster')!
  assert.equal(ws26Week.eyebrow, 'Week 02')
  assert.equal(ws26Week.track, 'hpc4-workshop')
  assert.deepEqual(ws26Week.lessons, ['first-job', 'module-load', 'scratch-io'])
  assert.deepEqual(ws26Week.sandboxMissions, ['cluster-onboarding', 'ws26-cluster-rescue'])

  // #weeks index groups cleanly into HPC4 Workshop Track (Week 01, Week 02) and ASC27 Track (ASC01, ASC02)
  const progress = new LearningProgress()
  const game = new Game()
  const weeksIndex = renderWeekView(undefined, progress, game)
  assert.match(
    weeksIndex,
    /data-week-track="hpc4-workshop"[\s\S]*<h2>HPC4 Workshop Track<\/h2>[\s\S]*#weeks\/asc01[\s\S]*#weeks\/ws26-02-cluster[\s\S]*data-week-track="asc27"[\s\S]*<h2>ASC27 Track<\/h2>[\s\S]*#weeks\/asc27-first-principles[\s\S]*#weeks\/asc27-memory-numa/,
  )

  // ASC02 cross-links Week 02 as the Slurm / /scratch foundation
  const asc02Html = renderWeekView('asc27-memory-numa', progress, game)
  assert.match(asc02Html, /href="#weeks\/ws26-02-cluster"[^>]*>Week 02 · Slurm, Stack &amp; \/scratch/)

  // Week 02 01->04 progression advances through Learn -> Practice -> Quests -> Atlas
  const freshWs26 = renderWeekView('ws26-02-cluster', progress, game)
  assert.match(freshWs26, /href="#resources\/ws26-02-cluster"[^>]*>Workshop materials/)
  assert.match(freshWs26, /Start 01 \/ Learn: Job walkthrough →/)

  for (const lid of ['first-job', 'module-load', 'scratch-io'] as const) {
    progress.record(lid, stepBookmarkPosition(4, 5, true))
  }
  const midWs26 = renderWeekView('ws26-02-cluster', progress, {
    isComplete: (mid: number) => mid === CLUSTER_ONBOARDING_ID,
    isUnlocked: () => true,
    store: game.store,
  })
  assert.match(midWs26, /data-week-mission="cluster-onboarding" data-status="complete"/)
  assert.match(midWs26, /data-week-mission="ws26-cluster-rescue" data-status="next"/)

  // Search finds Week 02, scratch-io, and ws26-cluster-rescue with zero planned leaks for scratch-io
  const ioSearch = searchDestinations('inode edquot scratch').map(d => d.route)
  assert.ok(ioSearch.includes('#lesson/scratch-io'))
  assert.ok(ioSearch.includes('#practice/ws26-cluster-rescue'))
  assert.equal(lessonContinuation('scratch-io').primary.route, '#practice/ws26-cluster-rescue')
})

test('ws26-cluster-rescue avoids comment flag giveaways and evaluates diagnostic + rescue checkpoints end-to-end', async () => {
  // Starter script comments must not leak the literal fix flags/module/scratch path
  const commentLines = STARTER_WS26_RESCUE_SCRIPT.split(/\r?\n/)
    .filter(l => l.trim().startsWith('#') && !l.trim().startsWith('#SBATCH') && !l.trim().startsWith('#!'))
    .join('\n')
  assert.doesNotMatch(commentLines, /--gpus-per-task|module load|cuda\/12\.8|\/scratch/)

  const session = new SandboxSession({
    mission: ws26ClusterRescueMission,
    slurmDelaysMs: { pending: 0, run: 0 },
  })
  await session.ready()

  // Submitting unmodified AI script fails with 127:0 (clean batch shell missing module load)
  await session.run('sbatch train_ddp.sbatch')
  await session.flushJobs()
  assert.equal(session.jobs[0]?.state, 'F')
  assert.equal(session.jobs[0]?.exitCode, 127)

  // Checkpoint 1: requires sinfo + spack + module show on login01 (echo must not spoof)
  await session.run('echo sinfo spack find module show cuda/12.8')
  assert.equal((await session.evaluateMission())!.checkpoints[0]?.passed, false)

  await session.run('sinfo -Nl && spack find -p && module show cuda/12.8')
  assert.equal((await session.evaluateMission())!.checkpoints[0]?.passed, true)

  // Running with module load alone exposes 4-rank GPU 0 collision AND /home inode EDQUOT, leaving leaked .pt shards
  await session.writeFile(
    ws26ClusterRescueMission.editableFile.path,
    `${STARTER_WS26_RESCUE_SCRIPT.replace('srun gpu_train', 'module load cuda/12.8\nsrun gpu_train')}`,
  )
  await session.run('sbatch train_ddp.sbatch')
  await session.flushJobs()
  assert.equal(session.jobs.at(-1)?.state, 'F')

  // Checkpoint 2 remains false while leaked .pt shards remain in /home/cadet/rescue/checkpoints
  await session.run('df -h && quota -s && mkdir -p /scratch/cadet/rescue')
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, false)

  await session.run('rm -rf ~/rescue/checkpoints ~/rescue/slurm-*.out')
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, true)

  // Negative control: using `spack load` instead of `module load` inside batch script is rejected by Checkpoint 3
  await session.writeFile(
    ws26ClusterRescueMission.editableFile.path,
    `#!/bin/bash
#SBATCH --job-name=ddp-a30
#SBATCH --partition=gpu-a30
#SBATCH --nodes=1
#SBATCH --ntasks=4
#SBATCH --cpus-per-task=4
#SBATCH --gpus-per-task=1
#SBATCH --time=00:15:00
#SBATCH --output=/scratch/cadet/rescue/slurm-%j.out

spack load cuda@12.8
srun gpu_train --steps 250 --ckpt-dir /scratch/cadet/rescue/checkpoints --summary-out /home/cadet/rescue/verified_summary.txt
`,
  )
  await session.run('sbatch train_ddp.sbatch')
  await session.flushJobs()
  assert.equal((await session.evaluateMission())!.checkpoints[2]?.passed, false)

  // Fix with reproducible `module load cuda/12.8`, 1-GPU-per-task across 4 ranks, /scratch shards, and /home summary
  await session.writeFile(
    ws26ClusterRescueMission.editableFile.path,
    `#!/bin/bash
#SBATCH --job-name=ddp-a30
#SBATCH --partition=gpu-a30
#SBATCH --nodes=1
#SBATCH --ntasks=4
#SBATCH --cpus-per-task=4
#SBATCH --gpus-per-task=1
#SBATCH --time=00:15:00
#SBATCH --output=/scratch/cadet/rescue/slurm-%j.out

module load cuda/12.8
srun gpu_train --steps 250 --ckpt-dir /scratch/cadet/rescue/checkpoints --summary-out /home/cadet/rescue/verified_summary.txt
`,
  )
  await session.run('sbatch train_ddp.sbatch')
  await session.flushJobs()

  let evalState = (await session.evaluateMission())!
  assert.equal(evalState.checkpoints[2]?.passed, true)
  assert.equal(evalState.checkpoints[3]?.passed, false)

  // Checkpoint 4: confirm COMPLETED accounting in sacct AND read ~/rescue/verified_summary.txt
  await session.run('sacct && cat ~/rescue/verified_summary.txt')
  evalState = (await session.evaluateMission())!
  assert.equal(evalState.completed, true, evalState.summary)
  assert.deepEqual(evalState.checkpoints.map(c => c.passed), [true, true, true, true])

  // Verify codex award mapping and storage cleanup
  assert.deepEqual(
    WS26_CLUSTER_RESCUE_CARDS.map(conceptForAward),
    ['slurm', 'spack', 'lmod', 'shared-storage', 'audit'],
  )
  const backing = new Map<string, string>([
    [`${SANDBOX_STORAGE_PREFIX}:draft:ws26-cluster-rescue`, 'draft'],
  ])
  const fakeStorage = {
    getItem: (k: string) => backing.get(k) ?? null,
    setItem: (k: string, v: string) => { backing.set(k, v) },
    removeItem: (k: string) => { backing.delete(k) },
  }
  const store = progressStore(fakeStorage as Storage)
  store.complete(WS26_CLUSTER_RESCUE_ID, [...WS26_CLUSTER_RESCUE_CARDS])
  assert.ok(store.state.completed.includes(WS26_CLUSTER_RESCUE_ID))
  clearWs26ClusterRescueStorage(fakeStorage)
  assert.equal(backing.has(`${SANDBOX_STORAGE_PREFIX}:draft:ws26-cluster-rescue`), false)
})
