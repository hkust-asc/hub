import type { MissionSpec } from '@malsuryc/sandbox'
import { SANDBOX_STORAGE_PREFIX, parseInvokedCommands } from './cluster-onboarding-mission.ts'

/** Reserved numeric ID in ProgressStore.completed so existing Progress schema stays unchanged. */
export const ASC02_NUMA_MISSION_ID = 102

/** Concept award keys unlocked in ProgressStore.cards when ASC02 NUMA & Roofline completes. */
export const ASC02_NUMA_CARDS = [
  'numa-locality',
  'cache-locality',
  'hardware',
  'scheduler',
] as const

export const STARTER_ASC02_NUMA_SCRIPT = `#!/bin/bash
#SBATCH --job-name=asc02-numa
#SBATCH --partition=cpu
#SBATCH --nodes=1
#SBATCH --cpus-per-task=1
#SBATCH --time=00:10:00
#SBATCH --output=/home/cadet/numa/slurm-%j.out

# ASC02 Lab — Dual-Socket First-Touch & Roofline Fix
# Fix 4 issues below before submitting with "sbatch numa_stencil.sbatch":
#   1. Request all 64 cores across both sockets (--cpus-per-task=64)
#   2. Route Slurm stdout to /scratch/cadet/numa/slurm-%j.out
#   3. Set OMP_NUM_THREADS=64 and pin threads (OMP_PROC_BIND=close, OMP_PLACES=cores)
#   4. Switch stencil from "--init serial" to "--init parallel" so both sockets fault local pages

export OMP_NUM_THREADS=64
export OMP_PROC_BIND=

REPORT="/scratch/cadet/numa/roofline_report.txt"
echo "job_id=\${SLURM_JOB_ID:-none} host=$(hostname)" > "$REPORT"
./stream >> "$REPORT"
perf stat -e cycles,instructions,cache-references,cache-misses,LLC-load-misses \\
  ./stencil --n 4096 --init serial >> "$REPORT" 2>&1
`

const STENCIL_WRAPPER = `#!/bin/bash
exec stencil "$@"
`

const STREAM_WRAPPER = `#!/bin/bash
exec stream "$@"
`

function stripEnvPrefix(tokens: string[]): void {
  while (
    tokens[0] === 'env' ||
    (tokens[0] !== undefined && /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[0]))
  ) {
    tokens.shift()
  }
}

const MAX_NUMA_NODE_ID = 63

function parseSimpleNodeSet(raw: string | undefined): number[] | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed || trimmed === 'all') return null
  const out = new Set<number>()
  for (const part of trimmed.split(',')) {
    const seg = part.trim()
    if (!seg) continue
    const range = /^(\d+)-(\d+)$/.exec(seg)
    if (range) {
      const lo = Number.parseInt(range[1]!, 10)
      const hi = Number.parseInt(range[2]!, 10)
      if (
        !Number.isSafeInteger(lo) ||
        !Number.isSafeInteger(hi) ||
        lo > hi ||
        hi > MAX_NUMA_NODE_ID
      ) {
        return null
      }
      for (let n = lo; n <= hi; n++) out.add(n)
    } else if (/^\d+$/.test(seg)) {
      const n = Number.parseInt(seg, 10)
      if (!Number.isSafeInteger(n) || n > MAX_NUMA_NODE_ID) return null
      out.add(n)
    } else {
      return null
    }
  }
  return out.size ? [...out] : null
}

interface ParsedNumactlLayer {
  readonly hardware: boolean
  readonly show: boolean
  readonly help: boolean
  readonly cpuBind?: string
  readonly memBind?: string
  readonly interleave?: string
  readonly localAlloc: boolean
  readonly restIndex: number
}

function parseNumactlLayer(argv: readonly string[]): ParsedNumactlLayer {
  let hardware = false
  let show = false
  let help = false
  let cpuBind: string | undefined
  let memBind: string | undefined
  let interleave: string | undefined
  let localAlloc = false
  let i = 1

  while (i < argv.length) {
    const a = argv[i]!
    if (a === '--') {
      i++
      break
    }
    if (!a.startsWith('-')) break
    if (a === '--hardware' || a === '-H') {
      hardware = true
      i++
    } else if (a === '--show' || a === '-s') {
      show = true
      i++
    } else if (a === '--help' || a === '-h') {
      help = true
      i++
    } else if (a === '-l' || a === '--localalloc') {
      localAlloc = true
      i++
    } else if (a === '-N' || a === '--cpunodebind') {
      cpuBind = argv[i + 1]
      i += 2
    } else if (a.startsWith('--cpunodebind=')) {
      cpuBind = a.slice('--cpunodebind='.length)
      i++
    } else if (a === '-m' || a === '--membind') {
      memBind = argv[i + 1]
      i += 2
    } else if (a.startsWith('--membind=')) {
      memBind = a.slice('--membind='.length)
      i++
    } else if (a === '-i' || a === '--interleave') {
      interleave = argv[i + 1]
      i += 2
    } else if (a.startsWith('--interleave=')) {
      interleave = a.slice('--interleave='.length)
      i++
    } else {
      i++
    }
  }

  return {
    hardware,
    show,
    help,
    cpuBind,
    memBind,
    interleave,
    localAlloc,
    restIndex: Math.min(i, argv.length),
  }
}

function hasRemoteNumactlBinding(chain: readonly (readonly string[])[]): boolean {
  let effectiveCpuRaw: string | undefined
  let effectiveMemRaw: string | undefined

  for (const argv of chain) {
    if (argv[0] !== 'numactl') continue
    const parsed = parseNumactlLayer(argv)
    if (parsed.hardware || parsed.show || parsed.help) return false
    if (parsed.cpuBind !== undefined) effectiveCpuRaw = parsed.cpuBind
    if (parsed.memBind !== undefined) effectiveMemRaw = parsed.memBind
    if (parsed.interleave !== undefined) effectiveMemRaw = parsed.interleave
    if (parsed.localAlloc) effectiveMemRaw = undefined
  }

  const cpuNodes = parseSimpleNodeSet(effectiveCpuRaw)
  const memNodes = parseSimpleNodeSet(effectiveMemRaw)
  if (!cpuNodes || !memNodes) return false
  return memNodes.every(m => !cpuNodes.includes(m))
}

function unwrapExecChain(argv: readonly string[]): string[][] {
  const out: string[][] = []
  let cur = [...argv]
  stripEnvPrefix(cur)
  while (cur.length > 0) {
    out.push(cur)
    const head = cur[0]!
    if (head === 'srun') {
      let i = 1
      while (i < cur.length) {
        const a = cur[i]!
        if (a === '--') {
          i++
          break
        }
        if (!a.startsWith('-')) break
        if (
          a === '-p' ||
          a === '--partition' ||
          a === '-N' ||
          a === '--nodes' ||
          a === '-c' ||
          a === '--cpus-per-task' ||
          a === '-G' ||
          a === '--gpus' ||
          a === '--gpus-per-node' ||
          a === '--gres' ||
          a === '--mem' ||
          a === '-t' ||
          a === '--time' ||
          a === '-J' ||
          a === '--job-name' ||
          a === '-D' ||
          a === '--chdir' ||
          a === '--cpu-bind'
        ) {
          i += 2
        } else {
          i += 1
        }
      }
      cur = cur.slice(i)
      stripEnvPrefix(cur)
      continue
    }
    if (head === 'perf' && cur[1] === 'stat') {
      let i = 2
      while (i < cur.length) {
        const a = cur[i]!
        if (a === '--') {
          i++
          break
        }
        if (!a.startsWith('-')) break
        if (a === '-e' || a === '--event' || a === '-o' || a === '--output') {
          i += 2
        } else {
          i += 1
        }
      }
      cur = cur.slice(i)
      stripEnvPrefix(cur)
      continue
    }
    if (head === 'numactl') {
      const parsed = parseNumactlLayer(cur)
      if (parsed.hardware || parsed.show || parsed.help) break
      cur = cur.slice(parsed.restIndex)
      stripEnvPrefix(cur)
      continue
    }
    break
  }
  return out
}

export const asc02NumaRooflineMission: MissionSpec = {
  id: 'asc02-numa-roofline',
  eyebrow: 'ASC02 · Dual-Socket NUMA, First-Touch & Roofline',
  title: 'ASC02 Lab: Dual-Socket NUMA, First-Touch & Roofline',
  summary:
    'Allocate a 64-core dual-socket Xeon node from your laptop browser, measure cross-socket UPI stalls with numactl and perf stat, and fix First-Touch + OpenMP pinning to hit the 2-socket DDR5 Roofline.',
  objective:
    'Allocate a dual-socket node via srun, inspect NUMA distance with lscpu and numactl --hardware, profile the remote NUMA penalty (--cpunodebind=0 --membind=1) with perf stat, stage /scratch/cadet/numa, and fix ~/numa/numa_stencil.sbatch so sbatch reaches the 2-socket DDR5 Roofline (>330 GB/s).',
  initialCwd: '/home/cadet/numa',
  editableFile: {
    path: '/home/cadet/numa/numa_stencil.sbatch',
    label: '~/numa/numa_stencil.sbatch',
    initialContent: STARTER_ASC02_NUMA_SCRIPT,
  },
  seedFiles: {
    '/home/cadet/numa/README.txt': [
      'ASC02 Dual-Socket NUMA & Roofline Lab',
      '=====================================',
      '',
      'Single-socket laptops only expose 1 NUMA domain (node 0).',
      'Here you can test a real 2-socket, 64-core Xeon compute node (cpu01, 256 GiB DDR5):',
      '',
      'Checklist:',
      '  1. Open a dual-socket shell:  srun -p cpu -c 64 --pty /bin/bash',
      '     Then inspect topology:     lscpu && numactl --hardware',
      '  2. Measure remote UPI hop + LLC misses with perf stat & numactl:',
      '     perf stat -e cycles,instructions,cache-references,cache-misses,LLC-load-misses \\',
      '       numactl --cpunodebind=0 --membind=1 ./stencil 4096',
      '     Compare against local Node 0: numactl --cpunodebind=0 --membind=0 ./stencil 4096',
      '     (Watch the Live Roofline SVG in the right-hand Inspector!)',
      '  3. Stage /scratch/cadet/numa (mkdir -p /scratch/cadet/numa), then "exit" back to login01.',
      '  4. Fix numa_stencil.sbatch (--cpus-per-task=64, /scratch/cadet/numa/slurm-%j.out,',
      '     OMP_PROC_BIND=close, OMP_PLACES=cores, and --init parallel) and submit with sbatch.',
      '',
    ].join('\n'),
    '/home/cadet/numa/stencil': { content: STENCIL_WRAPPER, mode: 0o755 },
    '/home/cadet/numa/stream': { content: STREAM_WRAPPER, mode: 0o755 },
  },
  starterCommands: [
    'srun -p cpu -c 64 --pty /bin/bash',
    'lscpu && numactl --hardware',
    'perf stat -e cycles,instructions,cache-references,cache-misses,LLC-load-misses numactl --cpunodebind=0 --membind=1 ./stencil 4096',
    'numactl --cpunodebind=0 --membind=0 ./stencil 4096',
    'mkdir -p /scratch/cadet/numa',
    'exit',
    'vim numa_stencil.sbatch',
    'sbatch numa_stencil.sbatch',
  ],
  hints: [
    '`login01` is a 1-socket login node where heavy benchmarks are refused. Start by opening an interactive dual-socket compute allocation: `srun -p cpu -c 64 --pty /bin/bash`, then run `lscpu && numactl --hardware` on `cpu01`.',
    'On `cpu01`, run `perf stat -e cycles,instructions,cache-references,cache-misses,LLC-load-misses numactl --cpunodebind=0 --membind=1 ./stencil 4096` to force Socket 0 threads to read Node 1 DDR5 across UPI (~86 GB/s), then compare with `--membind=0` (~186 GB/s) in the Live Roofline Inspector.',
    'Create the scratch output folder with `mkdir -p /scratch/cadet/numa` (and `exit` the interactive `srun` shell when ready to submit `sbatch`).',
    'Open `numa_stencil.sbatch` with `vim numa_stencil.sbatch` (or `nano numa_stencil.sbatch`), set `#SBATCH --cpus-per-task=64`, `#SBATCH --output=/scratch/cadet/numa/slurm-%j.out`, `export OMP_PROC_BIND=close`, `export OMP_PLACES=cores`, and change `./stencil --n 4096 --init serial` to `./stencil --n 4096 --init parallel`, then run `sbatch numa_stencil.sbatch`.',
  ],
  checkpoints: [
    {
      id: 'inspect-dual-numa',
      label: 'Inspect dual-socket NUMA & cache topology on a compute node',
      detail: 'Allocate `cpu01` (e.g. `srun -p cpu -c 64 --pty /bin/bash`) and run `lscpu` and `numactl --hardware`.',
    },
    {
      id: 'diagnose-remote-hop',
      label: 'Profile remote NUMA UPI penalty with numactl & perf stat',
      detail: 'Run `perf stat` and `numactl --cpunodebind=0 --membind=1 ./stencil 4096` on a 2-socket compute node.',
    },
    {
      id: 'stage-scratch-numa',
      label: 'Stage /scratch/cadet/numa output directory',
      detail: 'Create `/scratch/cadet/numa` so batch logs and Roofline reports stay off `/home`.',
    },
    {
      id: 'verified-parallel-roofline',
      label: 'Unlock 2-socket DDR5 Roofline (>330 GB/s) via sbatch',
      detail: 'Fix `numa_stencil.sbatch` (`-c 64`, `/scratch/cadet/numa`, `OMP_PROC_BIND=close`, `--init parallel`) and submit `sbatch` to write `/scratch/cadet/numa/roofline_report.txt`.',
    },
  ],
  async evaluate(state) {
    const isHelp = (arg: string) => arg === '-h' || arg === '--help'
    const dualHosts = new Set(['cpu01', 'gpu01', 'gpu02', 'gpu03'])

    let sawComputeLscpu = false
    let sawComputeNumaHw = false
    let sawRemotePerfStencil = false

    for (const rec of state.commands) {
      if (rec.exitCode !== 0) continue
      for (const seg of parseInvokedCommands(rec.command)) {
        const viaSrunCompute =
          seg[0] === 'srun' &&
          !seg.some(isHelp)
        const onDualNode = dualHosts.has(rec.host) || viaSrunCompute
        const chain = unwrapExecChain(seg)
        for (const inner of chain) {
          if (inner.some(isHelp)) continue
          if (onDualNode && inner[0] === 'lscpu') {
            sawComputeLscpu = true
          }
          if (onDualNode && inner[0] === 'numactl') {
            const parsed = parseNumactlLayer(inner)
            if (!parsed.help && parsed.hardware) {
              sawComputeNumaHw = true
            }
          }
        }
        const hasPerfLayer = chain.some(inner => inner[0] === 'perf' && inner[1] === 'stat')
        const leafBin = chain.at(-1)?.[0]?.split('/').at(-1)
        if (
          onDualNode &&
          !chain.some(inner => inner.some(isHelp)) &&
          hasPerfLayer &&
          leafBin === 'stencil' &&
          hasRemoteNumactlBinding(chain)
        ) {
          sawRemotePerfStencil = true
        }
      }
    }

    const inspectedDualTopology = sawComputeLscpu && sawComputeNumaHw

    const runs = state.benchmarkRuns ?? []
    const hasRemoteRun = runs.some(
      r => dualHosts.has(r.host) && r.kernel === 'stencil' && r.bottleneck === 'remote NUMA hop',
    )
    const diagnosedRemote = hasRemoteRun && sawRemotePerfStencil

    const scratchReady = await state.isDirectory('/scratch/cadet/numa')

    const report = (await state.readFile('/scratch/cadet/numa/roofline_report.txt')) ?? ''
    const headerMatch = /\bjob_id=(\d+)\s+host=(cpu01|gpu0[123])\b/.exec(report)
    const reportJobId = headerMatch ? Number.parseInt(headerMatch[1]!, 10) : null
    const reportHost = headerMatch?.[2] ?? null

    const matchingBatchJob =
      reportJobId !== null && reportHost !== null
        ? state.jobs.find(
            j =>
              j.id === reportJobId &&
              j.nodelist === reportHost &&
              j.state === 'CD' &&
              j.exitCode === 0 &&
              j.cpusPerTask >= 64 &&
              j.stdoutPath !== '(srun)' &&
              j.stdoutPath !== '(interactive pty)' &&
              j.stdoutPath.startsWith('/scratch/cadet/numa/'),
          )
        : undefined

    const matchingParallelStencil =
      matchingBatchJob !== undefined &&
      runs.some(
        r =>
          r.jobId === matchingBatchJob.id &&
          r.kernel === 'stencil' &&
          r.n >= 4096 &&
          r.initPolicy === 'parallel' &&
          r.threads >= 64 &&
          ['close', 'spread', 'true'].includes(r.procBind) &&
          r.bottleneck === '2-socket DRAM' &&
          r.achievedBandwidthGBps >= 330,
      )

    const verifiedParallelRoofline =
      Boolean(matchingBatchJob) &&
      matchingParallelStencil &&
      report.includes('bottleneck="2-socket DRAM"') &&
      report.includes('[PASS]')

    const statuses = [
      { ...this.checkpoints[0]!, passed: inspectedDualTopology },
      { ...this.checkpoints[1]!, passed: diagnosedRemote },
      { ...this.checkpoints[2]!, passed: scratchReady },
      { ...this.checkpoints[3]!, passed: verifiedParallelRoofline },
    ]
    const passedCount = statuses.filter(s => s.passed).length
    const completed = passedCount === statuses.length

    return {
      completed,
      checkpoints: statuses,
      summary: completed
        ? 'ASC02 Lab complete! You inspected dual-socket NUMA domains, profiled the cross-socket UPI hop with numactl & perf stat, and unlocked 2-socket DDR5 Roofline bandwidth via Parallel First-Touch + OMP_PROC_BIND=close.'
        : `${passedCount} / ${statuses.length} checkpoints complete`,
    }
  },
}

export function clearAsc02NumaStorage(
  storage: { removeItem?(key: string): void; setItem?(key: string, value: string): void } | undefined,
): void {
  if (!storage) return
  const key = `${SANDBOX_STORAGE_PREFIX}:draft:${asc02NumaRooflineMission.id}`
  try {
    if (storage.removeItem) storage.removeItem(key)
    else storage.setItem?.(key, '')
  } catch {
    // Ignore storage errors in private/restricted browsing contexts.
  }
}
