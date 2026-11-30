import assert from 'node:assert/strict'
import test from 'node:test'
import { SandboxSession } from '@malsuryc/sandbox'
import { conceptForAward } from '../src/platform/codex.ts'
import {
  STAGE1_BENCH_CARDS,
  STAGE1_BENCH_MISSION_ID,
  STAGE1_BENCH_STARTERS,
  STAGE1_BENCH_STORAGE_PREFIX,
  STARTER_VERIFY_SCRIPT,
  clearStage1BenchStorage,
  createStage1BenchMission,
  createStage1BenchTracker,
  createStage1CustomCommands,
  stage1WorkstationProfile,
} from '../src/practice/stage1-bench-mission.ts'
import { progressStore } from '../src/practice/engine/storage.ts'

function createLabSession() {
  const tracker = createStage1BenchTracker()
  const mission = createStage1BenchMission(tracker)
  let sessionRef: SandboxSession | null = null
  const session = new SandboxSession({
    profile: stage1WorkstationProfile,
    mission,
    customCommands: createStage1CustomCommands(
      () => sessionRef?.processes ?? stage1WorkstationProfile.initialProcesses ?? [],
      tracker,
    ),
  })
  sessionRef = session
  return { session, tracker, exec: (cmd: string) => session.run(cmd) }
}

test('stage1 benchmark lab enforces telemetry, contention cleanup, and anti-spoofing invariants', async () => {
  const { session, exec } = createLabSession()
  await session.ready()

  assert.equal(session.host, 'stage1-lab')
  assert.equal(session.cwd, '/home/cadet/bench')

  const initialEval = (await session.evaluateMission())!
  assert.equal(initialEval.completed, false)
  assert.deepEqual(
    initialEval.checkpoints.map(cp => cp.passed),
    [false, false, false, false],
  )

  // Running starter broken script under contention warns and does not pass Checkpoint 4
  const starterRun = await exec('bash run_verify.sh')
  assert.equal(starterRun.exitCode, 0)
  const pollutedReport = await session.readFile('/home/cadet/bench/verified_report.txt')
  assert.match(pollutedReport, /baseline_state: contended/)
  assert.match(pollutedReport, /UNVERIFIED/)
  assert.equal((await session.evaluateMission())!.checkpoints[3]?.passed, false)

  // Echoing lscpu / free must not pass Checkpoint 1; real commands do
  await exec('echo lscpu && echo free -h')
  assert.equal((await session.evaluateMission())!.checkpoints[0]?.passed, false)

  const lscpuRes = await exec('lscpu && free -h')
  assert.equal(lscpuRes.exitCode, 0)
  assert.match(lscpuRes.stdout, /48 KiB/)
  assert.match(lscpuRes.stdout, /512Gi/)
  assert.equal((await session.evaluateMission())!.checkpoints[0]?.passed, true)

  // Stop runaway PID 4821 while keeping PID 4310 alive
  await exec('ps aux')
  const killRes = await exec('kill 4821')
  assert.equal(killRes.exitCode, 0)
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, true)

  // Baseline-only reads and help/non-executing probes must NOT satisfy Checkpoint 3
  await exec('cat logs/ijk_baseline.log')
  await exec('cat logs/ikj_reordered.log')
  await exec('cd logs && cat ijk_baseline.log && cd ..')
  await exec('gemm_bench --order fast_approx --verify-fp64 --help')
  await exec('gemm_bench --order fast_approx --verify-fp64 --bad-flag')
  await exec('false && gemm_bench --order fast_approx --verify-fp64')
  assert.equal((await session.evaluateMission())!.checkpoints[2]?.passed, false)

  // Probing fast_approx with --verify-fp64 fails accuracy (exit 2) and satisfies Checkpoint 3
  const fastFail = await exec('gemm_bench --order fast_approx --n 1024 --threads 32 --verify-fp64')
  assert.equal(fastFail.exitCode, 2)
  assert.match(fastFail.stdout, /4\.2e-01 \[FAIL\]/)
  assert.equal((await session.evaluateMission())!.checkpoints[2]?.passed, true)

  // Anti-spoofing: hand-forging verified_report.txt without an actual clean ikj --verify-fp64 run must fail
  await session.writeFile(
    '/home/cadet/bench/verified_report.txt',
    [
      'host: stage1-lab',
      'baseline_state: clean',
      'kernel: gemm_fp64',
      'order: ikj',
      'N: 1024',
      'threads: 32',
      'elapsed_s: 0.014',
      'gflops: 153.39',
      'l1d_miss_rate: 12.5%',
      'max_rel_error: 1.1e-15 [PASS]',
      '',
    ].join('\n'),
  )
  assert.equal((await session.evaluateMission())!.checkpoints[3]?.passed, false)

  // Verified strided ijk is accurate (exit 0) but 10x slower than unit-stride ikj, so Checkpoint 4 stays false
  const ijkRun = await exec('gemm_bench --order ijk --n 1024 --threads 32 --verify-fp64 > ~/bench/verified_report.txt')
  assert.equal(ijkRun.exitCode, 0)
  assert.equal((await session.evaluateMission())!.checkpoints[3]?.passed, false)

  // Fix run_verify.sh to ikj + 32 threads + --verify-fp64 and execute it
  await session.writeFile(
    '/home/cadet/bench/run_verify.sh',
    `#!/bin/bash
set -euo pipefail

ORDER="ikj"
THREADS=32

gemm_bench --order "$ORDER" --n 1024 --threads "$THREADS" --verify-fp64 | tee /home/cadet/bench/verified_report.txt
`,
  )
  const verifiedIkj = await exec('bash run_verify.sh')
  assert.equal(verifiedIkj.exitCode, 0)
  assert.match(verifiedIkj.stdout, /gflops: 153\./)
  assert.match(verifiedIkj.stdout, /1\.1e-15 \[PASS\]/)

  const finalEval = (await session.evaluateMission())!
  assert.equal(finalEval.completed, true)
  assert.deepEqual(
    finalEval.checkpoints.map(cp => cp.passed),
    [true, true, true, true],
  )
})

test('stage1 benchmark lab catches collateral kill of harmless PID 4310 and supports vim + storage reset', async () => {
  const { session, tracker, exec } = createLabSession()
  await session.ready()

  // Killing both PIDs invalidates Checkpoint 2 because harmless tmux session 4310 was killed
  await exec('kill 4821 4310')
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, false)

  // Tracker UI preview parity + inline vim editor support
  tracker.markCandidateInspected()
  assert.equal((await session.evaluateMission())!.checkpoints[2]?.passed, true)

  assert.ok(STAGE1_BENCH_STARTERS.includes('vim run_verify.sh'))
  assert.ok(STAGE1_BENCH_STARTERS.includes('bash run_verify.sh'))

  await session.writeFile('/home/cadet/bench/run_verify.sh', '#!/bin/bash\necho broken\n')
  await exec('vim run_verify.sh')
  assert.equal(session.editor?.kind, 'vim')
  assert.equal(session.editor?.path, '/home/cadet/bench/run_verify.sh')
  await session.revertEditableFile()
  assert.equal(session.editor, null)
  assert.equal(await session.readFile('/home/cadet/bench/run_verify.sh'), STARTER_VERIFY_SCRIPT)

  // ProgressStore award mapping + scoped storage reset
  const backing = new Map<string, string>([
    ['hpc4:learning:v1', '{"lessons":{}}'],
    [`${STAGE1_BENCH_STORAGE_PREFIX}:draft`, '#!/bin/bash'],
    [`${STAGE1_BENCH_STORAGE_PREFIX}:files`, '{}'],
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
  store.complete(STAGE1_BENCH_MISSION_ID, [...STAGE1_BENCH_CARDS])
  assert.ok(store.state.completed.includes(5))
  assert.deepEqual(
    STAGE1_BENCH_CARDS.map(conceptForAward),
    ['hardware', 'cache-locality'],
  )

  clearStage1BenchStorage(fakeStorage)
  assert.equal(backing.has('hpc4:learning:v1'), true)
  assert.equal(backing.has(`${STAGE1_BENCH_STORAGE_PREFIX}:draft`), false)
  assert.equal(backing.has(`${STAGE1_BENCH_STORAGE_PREFIX}:files`), false)
})

test('stage1 benchmark lab accepts wildcard log sweeps and standalone exit-2 probes without tracker', async () => {
  const wildcardSession = new SandboxSession({
    profile: stage1WorkstationProfile,
    mission: createStage1BenchMission(),
    customCommands: createStage1CustomCommands(
      () => stage1WorkstationProfile.initialProcesses ?? [],
    ),
  })
  await wildcardSession.ready()

  await wildcardSession.run('cat logs/ijk_baseline.log')
  assert.equal((await wildcardSession.evaluateMission())!.checkpoints[2]?.passed, false)

  await wildcardSession.run('grep max_rel_error logs/*.log')
  assert.equal((await wildcardSession.evaluateMission())!.checkpoints[2]?.passed, true)

  const probeSession = new SandboxSession({
    profile: stage1WorkstationProfile,
    mission: createStage1BenchMission(),
    customCommands: createStage1CustomCommands(
      () => stage1WorkstationProfile.initialProcesses ?? [],
    ),
  })
  await probeSession.ready()

  await probeSession.run('gemm_bench --order fast_approx --verify-fp64 --help')
  assert.equal((await probeSession.evaluateMission())!.checkpoints[2]?.passed, false)

  const failRun = await probeSession.run('gemm_bench --order fast_approx --verify-fp64')
  assert.equal(failRun.exitCode, 2)
  assert.equal((await probeSession.evaluateMission())!.checkpoints[2]?.passed, true)
})

