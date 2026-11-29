import assert from 'node:assert/strict'
import test from 'node:test'
import { SandboxSession } from '@malsuryc/sandbox'
import { fallbackBackTarget, parseRoute, trailSnapshotForCurrent } from '../src/catalog.ts'
import { conceptForAward } from '../src/platform/codex.ts'
import { lessonContinuation } from '../src/platform/links.ts'
import { searchDestinations } from '../src/platform/search.ts'
import {
  CLUSTER_ONBOARDING_CARDS,
  CLUSTER_ONBOARDING_ID,
  SANDBOX_STORAGE_PREFIX,
  clearClusterSandboxStorage,
  clusterOnboardingMission,
} from '../src/practice/cluster-onboarding-mission.ts'
import { progressStore } from '../src/practice/engine/storage.ts'

test('cluster sandbox routes parse, trail-snapshot, and search cleanly', () => {
  const sandbox = parseRoute('#practice/sandbox')
  assert.deepEqual(sandbox, { view: 'practice', sandbox: 'sandbox' })
  assert.deepEqual(parseRoute('#sandbox'), { view: 'practice', sandbox: 'sandbox' })
  assert.equal(trailSnapshotForCurrent(sandbox, '#practice/sandbox', {} as never)?.route, '#practice/sandbox')
  assert.equal(trailSnapshotForCurrent(sandbox, '#practice/sandbox', {} as never)?.label, 'Cluster Sandbox')
  assert.equal(fallbackBackTarget(sandbox, {} as never)?.route, '#practice')

  const onboarding = parseRoute('#practice/cluster-onboarding')
  assert.deepEqual(onboarding, { view: 'practice', sandbox: 'cluster-onboarding' })
  assert.equal(trailSnapshotForCurrent(onboarding, '#practice/cluster-onboarding', {} as never)?.route, '#practice/cluster-onboarding')
  assert.equal(fallbackBackTarget(onboarding, {} as never)?.route, '#practice')

  const hits = searchDestinations('sbatch gpu-a30')
  assert.ok(hits.some(item => item.route === '#practice/cluster-onboarding'))
  assert.ok(hits.some(item => item.route === '#practice/sandbox' && item.title.includes('Cluster Sandbox')))

  const contBefore = lessonContinuation('first-job', { completedMissions: new Set() })
  assert.equal(contBefore.primary.route, '#practice/cluster-onboarding')
  const contAfter = lessonContinuation('first-job', { completedMissions: new Set([CLUSTER_ONBOARDING_ID]) })
  assert.equal(contAfter.primary.route, '#practice/sandbox')
  assert.equal(contAfter.primary.label, 'Open Cluster Sandbox')
})

test('cluster onboarding mission evaluates end-to-end against real @malsuryc/sandbox session', async () => {
  const session = new SandboxSession({
    mission: clusterOnboardingMission,
    slurmDelaysMs: { pending: 0, run: 0 },
  })
  await session.ready()

  const initialEval = (await session.evaluateMission())!
  assert.equal(initialEval.completed, false)
  assert.deepEqual(
    initialEval.checkpoints.map(cp => cp.passed),
    [false, false, false, false],
  )

  // Submitting the starter broken script queues a batch job that fails on cpu01 without passing checkpoint 4
  const brokenSubmit = await session.run('sbatch first_a30.sbatch')
  assert.equal(brokenSubmit.exitCode, 0)
  await session.flushJobs()
  assert.equal(session.jobs[0]?.state, 'F')
  assert.equal((await session.evaluateMission())!.completed, false)

  // Checkpoint 1: echoed words must not satisfy survey; real login01 commands do
  await session.run('echo sinfo')
  await session.run('echo module avail')
  assert.equal((await session.evaluateMission())!.checkpoints[0]?.passed, false)

  await session.run('sinfo')
  await session.run('module avail')
  let evalState = (await session.evaluateMission())!
  assert.equal(evalState.checkpoints[0]?.passed, true)
  assert.equal(evalState.checkpoints[1]?.passed, false)

  // Checkpoint 2: non-A30 partition or failing one-shot srun must not satisfy GPU probe; valid srun on gpu-a30 does
  const wrongPartitionSrun = await session.run('srun -p gpu-4090d -G 1 nvidia-smi')
  assert.equal(wrongPartitionSrun.exitCode, 0)
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, false)

  const badSrun = await session.run('srun -p gpu-a30 -G 1 nonexistent_probe_binary')
  assert.notEqual(badSrun.exitCode, 0)
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, false)

  const srunProbe = await session.run('srun -p gpu-a30 -G 1 nvidia-smi')
  assert.equal(srunProbe.exitCode, 0)
  assert.match(srunProbe.stdout, /NVIDIA A30/i)
  evalState = (await session.evaluateMission())!
  assert.equal(evalState.checkpoints[1]?.passed, true)

  // Checkpoint 3: create scratch directory
  await session.run('mkdir -p /scratch/cadet/onboarding')
  evalState = (await session.evaluateMission())!
  assert.equal(evalState.checkpoints[2]?.passed, true)
  assert.equal(evalState.checkpoints[3]?.passed, false)

  // Checkpoint 4 negative control: interactive srun report + unrelated cuda/12.8 batch job must not pass
  await session.run(
    'srun -p gpu-a30 -G 1 bash -c \'module load cuda/12.8 && REPORT=/scratch/cadet/onboarding/a30_report.txt && echo "job_id=$SLURM_JOB_ID host=$(hostname)" > "$REPORT" && nvidia-smi -L >> "$REPORT" && vec_bench --n 4096 >> "$REPORT"\'',
  )
  await session.writeFile(
    '/home/cadet/onboarding/noop_a30.sbatch',
    `#!/bin/bash
#SBATCH --job-name=noop
#SBATCH --partition=gpu-a30
#SBATCH --gpus-per-node=1
#SBATCH --output=/scratch/cadet/onboarding/slurm-%j.out
module load cuda/12.8
`,
  )
  await session.run('sbatch noop_a30.sbatch')
  await session.flushJobs()
  assert.equal((await session.evaluateMission())!.checkpoints[3]?.passed, false)

  // Checkpoint 4: fix first_a30.sbatch and submit to gpu-a30
  await session.writeFile(
    '/home/cadet/onboarding/first_a30.sbatch',
    `#!/bin/bash
#SBATCH --job-name=a30-onboard
#SBATCH --partition=gpu-a30
#SBATCH --nodes=1
#SBATCH --cpus-per-task=4
#SBATCH --gpus-per-node=1
#SBATCH --time=00:05:00
#SBATCH --output=/scratch/cadet/onboarding/slurm-%j.out

module load cuda/12.8

REPORT="/scratch/cadet/onboarding/a30_report.txt"
echo "job_id=\${SLURM_JOB_ID:-none} host=$(hostname)" > "$REPORT"
nvidia-smi -L >> "$REPORT"
vec_bench --n 4096 >> "$REPORT"
`,
  )

  const fixedSubmit = await session.run('sbatch first_a30.sbatch')
  assert.equal(fixedSubmit.exitCode, 0)
  await session.flushJobs()

  const finalEval = (await session.evaluateMission())!
  assert.equal(finalEval.completed, true)
  assert.deepEqual(
    finalEval.checkpoints.map(cp => cp.passed),
    [true, true, true, true],
  )
})

test('cluster onboarding interactive srun --pty also satisfies GPU probe and integrates with ProgressStore', async () => {
  const session = new SandboxSession({
    mission: clusterOnboardingMission,
    slurmDelaysMs: { pending: 0, run: 0 },
  })
  await session.ready()
  const enterPty = await session.run('srun -p gpu-a30 -G 1 --pty /bin/bash')
  assert.equal(enterPty.exitCode, 0)
  assert.equal(session.host, 'gpu01')
  // Survey commands executed on gpu01 must not satisfy Checkpoint 1 ("from login01")
  await session.run('sinfo')
  await session.run('module avail')
  assert.equal((await session.evaluateMission())!.checkpoints[0]?.passed, false)
  await session.run('exit')
  assert.equal(session.host, 'login01')

  const evalAfterPty = (await session.evaluateMission())!
  assert.equal(evalAfterPty.checkpoints[0]?.passed, false)
  assert.equal(evalAfterPty.checkpoints[1]?.passed, true)

  // ProgressStore + clearClusterSandboxStorage isolation
  const backing = new Map<string, string>([
    ['hpc4:learning:v1', '{"lessons":{}}'],
    [`${SANDBOX_STORAGE_PREFIX}:draft:cluster-onboarding`, '#!/bin/bash'],
    [`${SANDBOX_STORAGE_PREFIX}:playground-files`, '{}'],
  ])
  const fakeStorage: Storage = {
    get length() {
      return backing.size
    },
    clear() {
      backing.clear()
    },
    getItem(key) {
      return backing.get(key) ?? null
    },
    key(index) {
      return [...backing.keys()][index] ?? null
    },
    removeItem(key) {
      backing.delete(key)
    },
    setItem(key, value) {
      backing.set(key, value)
    },
  }

  const store = progressStore(fakeStorage)
  store.complete(CLUSTER_ONBOARDING_ID, [...CLUSTER_ONBOARDING_CARDS])
  assert.ok(store.state.completed.includes(CLUSTER_ONBOARDING_ID))
  assert.deepEqual(
    CLUSTER_ONBOARDING_CARDS.map(conceptForAward),
    ['login-nodes', 'slurm', 'lmod', 'shared-storage'],
  )

  clearClusterSandboxStorage(fakeStorage)
  assert.equal(backing.has('hpc4:learning:v1'), true)
  assert.equal(backing.has(`${SANDBOX_STORAGE_PREFIX}:draft:cluster-onboarding`), false)
  assert.equal(backing.has(`${SANDBOX_STORAGE_PREFIX}:playground-files`), false)
})
