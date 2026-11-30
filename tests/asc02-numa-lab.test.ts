import assert from 'node:assert/strict'
import test from 'node:test'
import { SandboxSession } from '@malsuryc/sandbox'
import { climbTheRooflineMission, createKernelSession } from '@malsuryc/sandbox/kernels'
import { fallbackBackTarget, getEntry, parseRoute, trailSnapshotForCurrent } from '../src/catalog.ts'
import { conceptForAward } from '../src/platform/codex.ts'
import { weeks } from '../src/platform/curriculum.ts'
import { lessonContinuation } from '../src/platform/links.ts'
import { getResourcePage } from '../src/platform/resource-catalog.ts'
import { renderResourcePage } from '../src/platform/resources.ts'
import { searchDestinations } from '../src/platform/search.ts'
import { questHref, renderConceptSheet } from '../src/platform/views.ts'
import {
  ASC02_NUMA_CARDS,
  ASC02_NUMA_MISSION_ID,
  asc02NumaRooflineMission,
  clearAsc02NumaStorage,
} from '../src/practice/asc02-numa-mission.ts'
import { SANDBOX_STORAGE_PREFIX } from '../src/practice/cluster-onboarding-mission.ts'
import {
  KERNEL_ARENA_STORAGE_PREFIX,
  KERNEL_ROOFLINE_CARDS,
  KERNEL_ROOFLINE_MISSION_ID,
  KERNEL_ROOFLINE_OBJECTIVE,
  KERNEL_ROOFLINE_TITLE,
  clearKernelArenaStorage,
} from '../src/practice/kernel-arena-meta.ts'
import { progressStore } from '../src/practice/engine/storage.ts'

test('ASC02 week, numa-first-touch scenario, asc02-numa-roofline, and kernel-roofline routes parse and cross-link cleanly', () => {
  assert.equal(KERNEL_ROOFLINE_TITLE, climbTheRooflineMission.title)
  assert.equal(KERNEL_ROOFLINE_OBJECTIVE, climbTheRooflineMission.objective)

  const fullRoute = parseRoute('#practice/asc02-numa-roofline')
  assert.deepEqual(fullRoute, { view: 'practice', sandbox: 'asc02-numa-roofline' })
  assert.deepEqual(parseRoute('#practice/asc02-numa'), fullRoute)
  assert.equal(
    trailSnapshotForCurrent(fullRoute, '#practice/asc02-numa-roofline', {} as never)?.route,
    '#practice/asc02-numa-roofline',
  )
  assert.equal(fallbackBackTarget(fullRoute, {} as never)?.route, '#practice')

  const kernelsRoute = parseRoute('#practice/kernels')
  assert.deepEqual(kernelsRoute, { view: 'practice', sandbox: 'kernels' })
  assert.deepEqual(parseRoute('#kernels'), kernelsRoute)
  assert.equal(
    trailSnapshotForCurrent(kernelsRoute, '#practice/kernels', {} as never)?.route,
    '#practice/kernels',
  )

  const kernelMissionRoute = parseRoute('#practice/kernel-roofline')
  assert.deepEqual(kernelMissionRoute, { view: 'practice', sandbox: 'kernel-roofline' })
  assert.equal(
    trailSnapshotForCurrent(kernelMissionRoute, '#practice/kernel-roofline', {} as never)?.route,
    '#practice/kernel-roofline',
  )

  const asc02Week = weeks.find(w => w.id === 'asc27-memory-numa')
  assert.ok(asc02Week)
  assert.equal(asc02Week.title, 'ASC02: Memory Wall, NUMA & Roofline')
  assert.deepEqual(asc02Week.lessons, ['numa-first-touch', 'cache-tiling'])
  assert.deepEqual(asc02Week.sandboxMissions, ['asc02-numa-roofline', 'kernel-roofline'])
  assert.deepEqual(
    asc02Week.quests.map(q => questHref(asc02Week, q)),
    [
      'https://hkust-asc.github.io/asc27-curriculum/stage1-foundations.html#cache',
      'https://hkust-asc.github.io/asc27-curriculum/stage1-foundations.html#numa',
      'https://hkust-asc.github.io/asc27-curriculum/stage1-foundations.html#roofline',
    ],
  )

  const asc02Resource = getResourcePage('asc27-memory-numa')
  assert.ok(asc02Resource)
  assert.match(renderResourcePage(asc02Resource), /href="#weeks\/asc27-memory-numa"[^>]*>Follow in Weeks/)

  for (const cid of ['cpu-sockets', 'host-memory'] as const) {
    const sheet = renderConceptSheet(getEntry(cid)!)
    assert.match(sheet, /Look it up in the CLI/)
    assert.match(sheet, /When reviewing a suggested command/)
  }

  const hits = searchDestinations('numactl roofline')
  assert.ok(hits.some(item => item.route === '#practice/asc02-numa-roofline'))
  assert.ok(searchDestinations('simd128 wgsl').some(item => item.route === '#practice/kernel-roofline'))
  assert.ok(searchDestinations('simd128 wgsl').some(item => item.route === '#practice/kernels'))
  assert.ok(searchDestinations('first-touch numa').some(item => item.route === '#lesson/numa-first-touch'))
  assert.ok(searchDestinations('cache tiling simd128').some(item => item.route === '#lesson/cache-tiling'))

  const tilingCont = lessonContinuation('cache-tiling', { completedMissions: new Set() })
  assert.equal(tilingCont.primary.route, '#practice/kernel-roofline')
  const tilingAfter = lessonContinuation('cache-tiling', {
    completedMissions: new Set([ASC02_NUMA_MISSION_ID, KERNEL_ROOFLINE_MISSION_ID]),
  })
  assert.equal(tilingAfter.primary.route, '#practice/kernels')

  const contBefore = lessonContinuation('numa-first-touch', { completedMissions: new Set() })
  assert.equal(contBefore.primary.route, '#practice/asc02-numa-roofline')
  const contMid = lessonContinuation('numa-first-touch', { completedMissions: new Set([ASC02_NUMA_MISSION_ID]) })
  assert.equal(contMid.primary.route, '#practice/kernel-roofline')
  const contAfter = lessonContinuation('numa-first-touch', {
    completedMissions: new Set([ASC02_NUMA_MISSION_ID, KERNEL_ROOFLINE_MISSION_ID]),
  })
  assert.equal(contAfter.primary.route, '#practice/sandbox')
})

test('asc02-numa-roofline mission enforces dual-socket srun, numactl + perf stat diagnosis, and 2-socket First-Touch fix', async () => {
  const session = new SandboxSession({
    mission: asc02NumaRooflineMission,
    slurmDelaysMs: { pending: 0, run: 0 },
  })
  await session.ready()

  const initialEval = (await session.evaluateMission())!
  assert.equal(initialEval.completed, false)
  assert.deepEqual(
    initialEval.checkpoints.map(cp => cp.passed),
    [false, false, false, false],
  )

  // Negative control 1: running lscpu and numactl --hardware on 1-socket login01 must NOT pass Checkpoint 1
  await session.run('lscpu && numactl --hardware')
  assert.equal((await session.evaluateMission())!.checkpoints[0]?.passed, false)

  // Submitting starter broken script fails (missing /scratch/cadet/numa or throttled 1-core serial init)
  await session.run('mkdir -p /scratch/cadet/numa')
  assert.equal((await session.evaluateMission())!.checkpoints[2]?.passed, true)
  const starterBatch = await session.run('sbatch numa_stencil.sbatch')
  assert.equal(starterBatch.exitCode, 0)
  await session.flushJobs()
  assert.equal((await session.evaluateMission())!.checkpoints[3]?.passed, false)

  // Enter interactive 64-core dual-socket compute node cpu01
  const enterPty = await session.run('srun -p cpu -c 64 --pty /bin/bash')
  assert.equal(enterPty.exitCode, 0)
  assert.equal(session.host, 'cpu01')

  // Echoing commands on cpu01 must NOT pass Checkpoint 1; real lscpu + numactl --hardware do
  await session.run('echo lscpu && echo numactl --hardware')
  assert.equal((await session.evaluateMission())!.checkpoints[0]?.passed, false)

  await session.run('lscpu && numactl --hardware')
  assert.equal((await session.evaluateMission())!.checkpoints[0]?.passed, true)

  // Checkpoint 2 requires perf stat wrapping the remote NUMA stencil invocation itself (not a separate local perf stat + unprofiled remote run, nor an outer remote binding overridden to local)
  await session.run('numactl --cpunodebind=9007199254740992-9007199254740992 --hardware')
  await session.run('numactl --cpunodebind=0-999999999 --hardware')
  await session.run('perf stat -e LLC-load-misses numactl --cpunodebind=0 --membind=0 ./stencil 4096')
  await session.run('numactl --cpunodebind=0 --membind=1 perf stat -e LLC-load-misses numactl --membind=0 ./stencil 4096')
  await session.run('numactl --cpunodebind=0 --membind=1 ./stencil 4096')
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, false)

  const remotePerf = await session.run(
    'perf stat -e cycles,instructions,cache-references,cache-misses,LLC-load-misses numactl --cpunodebind=0 --membind=1 ./stencil 4096',
  )
  assert.equal(remotePerf.exitCode, 0)
  assert.match(remotePerf.stdout, /bottleneck="remote NUMA hop"/)
  assert.match(remotePerf.stderr, /LLC-load-misses/)
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, true)

  // Reverse wrapper order and split outer/inner numactl chains also pass Checkpoint 2
  for (const cmd of [
    'srun -p cpu -c 64 numactl --cpunodebind=0 --membind=1 perf stat -e LLC-load-misses ./stencil 4096',
    'srun -p cpu -c 64 numactl --cpunodebind=0 perf stat -e LLC-load-misses numactl --membind=1 ./stencil 4096',
    'srun -p cpu -c 64 numactl --membind=0 perf stat -e LLC-load-misses numactl --cpunodebind=1 ./stencil 4096',
  ]) {
    const altSession = new SandboxSession({
      mission: asc02NumaRooflineMission,
      slurmDelaysMs: { pending: 0, run: 0 },
    })
    await altSession.ready()
    const altRes = await altSession.run(cmd)
    assert.equal(altRes.exitCode, 0, `${cmd}: ${altRes.stderr}`)
    assert.equal((await altSession.evaluateMission())!.checkpoints[1]?.passed, true, cmd)
  }

  await session.run('exit')
  assert.equal(session.host, 'login01')

  // Negative control 2: hand-forging /scratch/cadet/numa/roofline_report.txt + reading it without a real 2-socket batch run must fail
  await session.writeFile(
    '/scratch/cadet/numa/roofline_report.txt',
    'job_id=9999999 host=cpu01\nbottleneck="2-socket DRAM"\nverification: max_rel_error=8.4e-16 [PASS]\n',
  )
  await session.run('cat /scratch/cadet/numa/roofline_report.txt')
  assert.equal((await session.evaluateMission())!.checkpoints[3]?.passed, false)

  // Fix numa_stencil.sbatch (-c 64, /scratch/cadet/numa, OMP_PROC_BIND=close, --init parallel) and submit
  await session.writeFile(
    asc02NumaRooflineMission.editableFile.path,
    `#!/bin/bash
#SBATCH --job-name=asc02-numa
#SBATCH --partition=cpu
#SBATCH --nodes=1
#SBATCH --cpus-per-task=64
#SBATCH --time=00:10:00
#SBATCH --output=/scratch/cadet/numa/slurm-%j.out

export OMP_NUM_THREADS=64
export OMP_PROC_BIND=close
export OMP_PLACES=cores

REPORT="/scratch/cadet/numa/roofline_report.txt"
echo "job_id=\${SLURM_JOB_ID:-none} host=$(hostname)" > "$REPORT"
./stream >> "$REPORT"
perf stat -e cycles,instructions,cache-references,cache-misses,LLC-load-misses \\
  ./stencil --n 4096 --init parallel >> "$REPORT" 2>&1
`,
  )

  const fixedBatch = await session.run('sbatch numa_stencil.sbatch')
  assert.equal(fixedBatch.exitCode, 0)
  await session.flushJobs()

  // Negative control 3: Checkpoint 4 stays pending until the learner inspects /scratch/cadet/numa/roofline_report.txt after the batch run
  assert.equal((await session.evaluateMission())!.checkpoints[3]?.passed, false)
  await session.run('ls -l /scratch/cadet/numa/roofline_report.txt')
  assert.equal((await session.evaluateMission())!.checkpoints[3]?.passed, false)

  const inspectReport = await session.run('cat /scratch/cadet/numa/roofline_report.txt')
  assert.equal(inspectReport.exitCode, 0)
  assert.match(inspectReport.stdout, /bottleneck="2-socket DRAM"/)
  assert.match(inspectReport.stdout, /\[PASS\]/)

  const finalEval = (await session.evaluateMission())!
  assert.equal(finalEval.completed, true, finalEval.summary)
  assert.deepEqual(
    finalEval.checkpoints.map(cp => cp.passed),
    [true, true, true, true],
  )

  // Verify Roofline SVG panel is active and ProgressStore award keys resolve cleanly
  const panels = await session.panels()
  assert.equal(panels[0]?.kind, 'svg')
  assert.equal(panels[0]?.id, 'stage1-roofline')

  const store = progressStore(undefined)
  store.complete(ASC02_NUMA_MISSION_ID, [...ASC02_NUMA_CARDS])
  assert.ok(store.state.completed.includes(ASC02_NUMA_MISSION_ID))
  const mappedConcepts = ASC02_NUMA_CARDS.map(conceptForAward)
  assert.deepEqual(mappedConcepts, ['numa-locality', 'cache-locality', 'hardware', 'slurm'])

  const fakeMap = new Map<string, string>([
    [`${SANDBOX_STORAGE_PREFIX}:draft:${asc02NumaRooflineMission.id}`, 'draft'],
  ])
  clearAsc02NumaStorage({
    removeItem(k) {
      fakeMap.delete(k)
    },
  })
  assert.equal(fakeMap.size, 0)
})

test('climbTheRooflineMission and Cluster-to-Silicon gemm_bench execute freestanding Wasm SIMD128 and award cards', async () => {
  const kernelSession = createKernelSession({
    mission: climbTheRooflineMission,
    warmupRuns: 1,
    timedRuns: 5,
    storageKeyPrefix: null,
  })
  await kernelSession.ready()

  await kernelSession.run({ kernelId: 'naive_ijk', precision: 'f64', n: 256 })
  await kernelSession.run({ kernelId: 'tiled_b32', precision: 'f64', n: 256, tileSize: 32 })
  await kernelSession.run({ kernelId: 'tiled_b32', precision: 'f64', n: 256, tileSize: 128 })
  await kernelSession.run({ kernelId: 'simd128', precision: 'f64', n: 256, tileSize: 32 })
  await kernelSession.run({ kernelId: 'simd128', precision: 'f32', n: 256, tileSize: 32 })

  const evaluation = kernelSession.evaluateMission()!
  assert.equal(evaluation.completed, true, evaluation.summary)
  assert.deepEqual(
    evaluation.checkpoints.map(cp => cp.passed),
    [true, true, true, true],
  )
  kernelSession.dispose()

  const cluster = new SandboxSession({ slurmDelaysMs: { pending: 0, run: 0 } })
  await cluster.ready()
  const bridgeRun = await cluster.run('module load gcc/13.2 && srun -p cpu -c 4 gemm_bench -k simd128 --n 256')
  assert.equal(bridgeRun.exitCode, 0, bridgeRun.stderr)
  assert.match(bridgeRun.stdout, /backend=wasm32-simd128/)
  assert.match(bridgeRun.stdout, /\[PASS\]/)
  assert.equal(cluster.benchmarkRuns.at(-1)?.kernel, 'gemm')

  const store = progressStore(undefined)
  store.complete(KERNEL_ROOFLINE_MISSION_ID, [...KERNEL_ROOFLINE_CARDS])
  assert.ok(store.state.completed.includes(KERNEL_ROOFLINE_MISSION_ID))
  assert.deepEqual(KERNEL_ROOFLINE_CARDS.map(conceptForAward), ['cache-locality', 'hardware'])

  const arenaStorage = new Map<string, string>([
    [`${KERNEL_ARENA_STORAGE_PREFIX}:knobs`, '{}'],
    [`${KERNEL_ARENA_STORAGE_PREFIX}:knobs:climb-the-roofline`, '{}'],
    [`${KERNEL_ARENA_STORAGE_PREFIX}:wgsl:wgsl_naive`, 'code'],
  ])
  clearKernelArenaStorage({
    removeItem(k) {
      arenaStorage.delete(k)
    },
  })
  assert.equal(arenaStorage.size, 0)
})
