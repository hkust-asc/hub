import assert from 'node:assert/strict'
import test from 'node:test'
import { SandboxSession } from '@malsuryc/sandbox'
import { fallbackBackTarget, parseRoute, trailSnapshotForCurrent } from '../src/catalog.ts'
import { conceptForAward } from '../src/platform/codex.ts'
import { weeks } from '../src/platform/curriculum.ts'
import { lessonContinuation } from '../src/platform/links.ts'
import { searchDestinations } from '../src/platform/search.ts'
import {
  ASC02_NUMA_CARDS,
  ASC02_NUMA_MISSION_ID,
  asc02NumaRooflineMission,
  clearAsc02NumaStorage,
} from '../src/practice/asc02-numa-mission.ts'
import { SANDBOX_STORAGE_PREFIX } from '../src/practice/cluster-onboarding-mission.ts'
import { progressStore } from '../src/practice/engine/storage.ts'

test('ASC02 week, numa-first-touch scenario, and asc02-numa-roofline routes parse and cross-link cleanly', () => {
  const fullRoute = parseRoute('#practice/asc02-numa-roofline')
  assert.deepEqual(fullRoute, { view: 'practice', sandbox: 'asc02-numa-roofline' })
  assert.deepEqual(parseRoute('#practice/asc02-numa'), fullRoute)
  assert.equal(
    trailSnapshotForCurrent(fullRoute, '#practice/asc02-numa-roofline', {} as never)?.route,
    '#practice/asc02-numa-roofline',
  )
  assert.equal(fallbackBackTarget(fullRoute, {} as never)?.route, '#practice')

  const asc02Week = weeks.find(w => w.id === 'asc27-memory-numa')
  assert.ok(asc02Week)
  assert.equal(asc02Week.title, 'ASC02: Memory Wall, NUMA & Roofline')
  assert.deepEqual(asc02Week.lessons, ['numa-first-touch'])
  assert.deepEqual(asc02Week.sandboxMissions, ['asc02-numa-roofline'])

  const hits = searchDestinations('numactl roofline')
  assert.ok(hits.some(item => item.route === '#practice/asc02-numa-roofline'))
  assert.ok(searchDestinations('first-touch numa').some(item => item.route === '#lesson/numa-first-touch'))

  const contBefore = lessonContinuation('numa-first-touch', { completedMissions: new Set() })
  assert.equal(contBefore.primary.route, '#practice/asc02-numa-roofline')
  const contAfter = lessonContinuation('numa-first-touch', { completedMissions: new Set([ASC02_NUMA_MISSION_ID]) })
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

  // Checkpoint 2 requires BOTH a remote NUMA hop run AND perf stat on a dual-socket node
  await session.run('numactl --cpunodebind=0 --membind=0 ./stencil 4096')
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, false)

  const remotePerf = await session.run(
    'perf stat -e cycles,instructions,cache-references,cache-misses,LLC-load-misses numactl --cpunodebind=0 --membind=1 ./stencil 4096',
  )
  assert.equal(remotePerf.exitCode, 0)
  assert.match(remotePerf.stdout, /bottleneck="remote NUMA hop"/)
  assert.match(remotePerf.stderr, /LLC-load-misses/)
  assert.equal((await session.evaluateMission())!.checkpoints[1]?.passed, true)

  await session.run('exit')
  assert.equal(session.host, 'login01')

  // Negative control 2: hand-forging /scratch/cadet/numa/roofline_report.txt without a real 2-socket batch run must fail
  await session.writeFile(
    '/scratch/cadet/numa/roofline_report.txt',
    'job_id=9999999 host=cpu01\nbottleneck="2-socket DRAM"\nverification: max_rel_error=8.4e-16 [PASS]\n',
  )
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
