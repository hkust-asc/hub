import type {
  ClusterProfile,
  ExecutedCommandRecord,
  MissionCheckStatus,
  MissionEvaluation,
  MissionSpec,
  ProcessSpec,
  SandboxCommand,
  SandboxInspection,
} from '@malsuryc/sandbox'

export const STAGE1_BENCH_MISSION_ID = 5
export const STAGE1_BENCH_CARDS = ['hardware', 'cache-locality'] as const
export const STAGE1_BENCH_STORAGE_PREFIX = 'hpc4-hub:stage1-bench'

export const RUNAWAY_BENCH_PID = 4821
export const NOTES_TMUX_PID = 4310

export const STAGE1_BENCH_STARTERS: readonly string[] = [
  'lscpu && free -h',
  'ps aux',
  'column -t -s, candidates.csv',
  'gemm_bench --help',
  'vim run_verify.sh',
  'bash run_verify.sh',
]

export const STARTER_VERIFY_SCRIPT = [
  '#!/bin/bash',
  'set -euo pipefail',
  '',
  '# ASC01 Stage 1 — GEMM Benchmark Verification Runner (N=1024, FP64)',
  '# Fix both issues below, then run: bash run_verify.sh',
  '#   1. Switch ORDER from fast_approx to unit-stride loop order (ikj)',
  '#   2. Replace --skip-check with --verify-fp64 to enforce accuracy',
  '',
  'ORDER="fast_approx"',
  'THREADS=32',
  '',
  'gemm_bench --order "$ORDER" --n 1024 --threads "$THREADS" --skip-check \\',
  '  | tee /home/cadet/bench/verified_report.txt',
  '',
].join('\n')

export const CANDIDATES_CSV = [
  'variant,order,N,threads,elapsed_s,gflops,l1d_miss_pct,max_rel_error,check_status',
  'baseline_ijk,ijk,1024,32,0.098,21.91,87.5%,0.0e+00,PASS',
  'reordered_ikj,ikj,1024,32,0.014,153.39,12.5%,1.1e-15,PASS',
  'ai_fast_unverified,fast_approx,1024,32,0.004,536.87,12.5%,4.2e-01,FAIL',
  '',
].join('\n')

const LAB_README = [
  'ASC01 Stage 1 Benchmark Lab — /home/cadet/bench',
  '------------------------------------------------',
  'A teammate left three N=1024 FP64 matrix-multiply runs in candidates.csv and logs/,',
  'plus a draft runner script (run_verify.sh) and a forgotten background loop.',
  '',
  'Five-Step Performance Loop checklist:',
  '  1. Check CPU sockets, cache sizes (L1d/L2/L3), and RAM:  lscpu && free -h',
  '  2. Check active load and stop any runaway job:           ps aux  ->  kill <PID>',
  '  3. Inspect candidates.csv / logs/*.log to see why 0.004s is invalid',
  '  4. Edit run_verify.sh (ikj + --verify-fp64) and run:     bash run_verify.sh',
  '',
].join('\n')

const IJK_DETAIL_LOG = [
  'host: stage1-lab',
  'baseline_state: clean',
  'kernel: gemm_fp64',
  'order: ijk',
  'N: 1024',
  'threads: 32',
  'elapsed_s: 0.098',
  'gflops: 21.91',
  'l1d_miss_rate: 87.5%',
  'cache_line_use: 12.5% (1/8 FP64 per 64B line — column stride)',
  'operational_intensity: 0.167 FLOP/byte',
  'max_rel_error: 0.0e+00 [PASS]',
  '',
].join('\n')

const IKJ_DETAIL_LOG = [
  'host: stage1-lab',
  'baseline_state: clean',
  'kernel: gemm_fp64',
  'order: ikj',
  'N: 1024',
  'threads: 32',
  'elapsed_s: 0.014',
  'gflops: 153.39',
  'l1d_miss_rate: 12.5%',
  'cache_line_use: 100.0% (8/8 FP64 per 64B line — unit stride)',
  'operational_intensity: 0.167 FLOP/byte',
  'speedup_vs_ijk: 7.00x',
  'max_rel_error: 1.1e-15 [PASS]',
  '',
].join('\n')

const FAST_DETAIL_LOG = [
  'host: stage1-lab',
  'baseline_state: clean',
  'kernel: gemm_fp64',
  'order: fast_approx',
  'N: 1024',
  'threads: 32',
  'flags: --fast-math --skip-check',
  'elapsed_s: 0.004',
  'gflops: 536.87',
  'l1d_miss_rate: 12.5%',
  'post_audit_max_rel_error: 4.2e-01 [FAIL — inner k-tile dropped low-order terms]',
  '',
].join('\n')

const LOCAL_GEMM_WRAPPER = [
  '#!/bin/bash',
  'gemm_bench "$@"',
  '',
].join('\n')

export const stage1WorkstationProfile: ClusterProfile = {
  id: 'stage1-lab',
  name: 'ASC27 Stage 1 Xeon Workstation',
  loginHost: 'stage1-lab',
  user: 'cadet',
  homeDir: '/home/cadet',
  scratchDir: '/tmp/scratch',
  nodes: [
    {
      name: 'stage1-lab',
      role: 'compute',
      partition: 'local',
      state: 'idle',
      sockets: 2,
      coresPerSocket: 32,
      memoryMiB: 524288,
      cpuModel: 'Intel(R) Xeon(R) Gold 6448Y',
      caches: {
        l1d: '48 KiB (per core, 64 B line)',
        l1i: '32 KiB (per core)',
        l2: '2 MiB (per core)',
        l3: '60 MiB (shared per socket)',
      },
    },
  ],
  partitions: [],
  modules: [],
  mounts: [
    {
      path: '/home/cadet',
      label: 'Workstation Home',
      quotaSummary: '50 GiB workstation home',
      retentionSummary: 'Stage 1 C/Bash benchmark scripts, sweep logs, and verified reports',
    },
  ],
  initialProcesses: [
    { pid: 1, user: 'root', cpu: 0.0, memoryMiB: 16, command: '/sbin/init' },
    { pid: 4102, user: 'root', cpu: 0.1, memoryMiB: 28, command: '/usr/sbin/sshd -D' },
    {
      pid: NOTES_TMUX_PID,
      user: 'cadet',
      cpu: 0.2,
      memoryMiB: 42,
      command: 'tmux: notes-session (/home/cadet/bench)',
    },
    {
      pid: RUNAWAY_BENCH_PID,
      user: 'cadet',
      cpu: 6380.0,
      memoryMiB: 24576,
      command: './gemm_bench --order ijk --threads 256 --loop',
    },
  ],
}

const GEMM_HELP = [
  'gemm_bench — Stage 1 dense FP64 matrix-multiply microbenchmark (C = A * B)',
  '',
  'Usage:',
  '  gemm_bench --order <ijk|ikj|fast_approx> [--n 1024] [--threads 32] [--verify-fp64]',
  '',
  'Options:',
  '  --order <name>    Loop nest: ijk (stride-N), ikj (unit-stride), or fast_approx',
  '  --n <size>        Square matrix dimension N (default: 1024)',
  '  --threads <num>   Worker threads on stage1-lab (1..64 physical cores; default: 32)',
  '  --verify-fp64     Check max_rel_error <= 1.0e-12 against FP64 reference (required for credit)',
  '  --skip-check      Skip accuracy check (marks run UNVERIFIED)',
  '  --fast-math       Unsafe FP contractions / approximations (breaks strict FP64 reference)',
  '  --help, -h        Show this message',
  '',
].join('\n')

export interface Stage1BenchTracker {
  recordCleanVerifiedIkj(runSeq: number): void
  hasCleanVerifiedIkj(runSeq: number): boolean
  recordFastFailureObserved(): void
  hasFastFailureObserved(): boolean
  markCandidateInspected(): void
  hasCandidateInspected(): boolean
  reset(): void
}

export function createStage1BenchTracker(): Stage1BenchTracker {
  const verifiedSeqs = new Set<number>()
  let fastFailureObserved = false
  let candidateInspected = false
  return {
    recordCleanVerifiedIkj(runSeq: number) {
      verifiedSeqs.add(runSeq)
    },
    hasCleanVerifiedIkj(runSeq: number) {
      return verifiedSeqs.has(runSeq)
    },
    recordFastFailureObserved() {
      fastFailureObserved = true
    },
    hasFastFailureObserved() {
      return fastFailureObserved
    },
    markCandidateInspected() {
      candidateInspected = true
    },
    hasCandidateInspected() {
      return candidateInspected
    },
    reset() {
      verifiedSeqs.clear()
      fastFailureObserved = false
      candidateInspected = false
    },
  }
}

export function createStage1CustomCommands(
  getProcesses: () => readonly ProcessSpec[],
  tracker?: Stage1BenchTracker,
): SandboxCommand[] {
  let runCounter = 0

  const gemmBench: SandboxCommand = {
    name: 'gemm_bench',
    async execute(args) {
      let order = 'ijk'
      let n = 1024
      let threads = 32
      let verifyFp64 = false
      let skipCheck = false
      let fastMath = false

      for (let i = 0; i < args.length; i++) {
        const arg = args[i]!
        if (arg === '--help' || arg === '-h') {
          return { stdout: GEMM_HELP, stderr: '', exitCode: 0 }
        }
        if (arg === '--order' && args[i + 1]) {
          order = args[++i]!
        } else if (arg.startsWith('--order=')) {
          order = arg.slice('--order='.length)
        } else if ((arg === '--n' || arg === '-n') && args[i + 1]) {
          n = Number.parseInt(args[++i]!, 10)
        } else if (arg.startsWith('--n=')) {
          n = Number.parseInt(arg.slice('--n='.length), 10)
        } else if ((arg === '--threads' || arg === '-t') && args[i + 1]) {
          threads = Number.parseInt(args[++i]!, 10)
        } else if (arg.startsWith('--threads=')) {
          threads = Number.parseInt(arg.slice('--threads='.length), 10)
        } else if (arg === '--verify-fp64') {
          verifyFp64 = true
        } else if (arg === '--skip-check') {
          skipCheck = true
        } else if (arg === '--fast-math' || arg === '-ffast-math') {
          fastMath = true
        } else {
          return {
            stdout: '',
            stderr: `gemm_bench: unrecognized option '${arg}' (try 'gemm_bench --help')\n`,
            exitCode: 1,
          }
        }
      }

      if (!['ijk', 'ikj', 'fast_approx'].includes(order)) {
        return {
          stdout: '',
          stderr: `gemm_bench: unknown --order '${order}'. Expected ijk, ikj, or fast_approx.\n`,
          exitCode: 1,
        }
      }
      if (!Number.isFinite(n) || n < 64 || n > 4096) {
        return {
          stdout: '',
          stderr: 'gemm_bench: --n must be an integer between 64 and 4096.\n',
          exitCode: 1,
        }
      }
      if (!Number.isFinite(threads) || threads < 1 || threads > 512) {
        return {
          stdout: '',
          stderr: 'gemm_bench: --threads must be between 1 and 512.\n',
          exitCode: 1,
        }
      }

      const contended = getProcesses().some(p => p.pid === RUNAWAY_BENCH_PID)
      const oversubscribed = threads > 64
      const baselineState = contended
        ? `contended (PID ${RUNAWAY_BENCH_PID} hogging 256 threads)`
        : oversubscribed
          ? `oversubscribed (${threads} threads > 64 physical cores)`
          : 'clean'

      // Base single-core GFLOP/s at N=1024 before parallel scaling
      const singleCoreGflops =
        order === 'ijk' ? 1.17 : order === 'ikj' ? 8.01 : 28.0
      const effectiveThreads = Math.min(threads, 64)
      const parallelEff = effectiveThreads === 1 ? 1 : effectiveThreads <= 32 ? 0.6 : 0.48
      let gflops = singleCoreGflops * (effectiveThreads === 1 ? 1 : effectiveThreads * parallelEff)
      if (oversubscribed) gflops *= 0.42
      if (contended) gflops *= 0.21

      const totalFlops = 2 * n * n * n
      const elapsedSec = totalFlops / (gflops * 1e9)

      const corruptedMath = order === 'fast_approx' || fastMath
      const relError = corruptedMath ? '4.2e-01' : order === 'ijk' ? '0.0e+00' : '1.1e-15'

      let errorVerdict: string
      if (verifyFp64) {
        errorVerdict = corruptedMath ? `${relError} [FAIL]` : `${relError} [PASS]`
      } else if (skipCheck || !verifyFp64) {
        errorVerdict = 'UNCHECKED [UNVERIFIED]'
      } else {
        errorVerdict = `${relError} [PASS]`
      }

      const runSeq = ++runCounter
      const l1dMiss = order === 'ijk' ? '87.5%' : '12.5%'
      const lineUse =
        order === 'ijk'
          ? '12.5% (1/8 FP64 per 64B line)'
          : '100.0% (8/8 FP64 per 64B line)'

      const lines = [
        `run_seq: ${runSeq}`,
        'host: stage1-lab',
        `baseline_state: ${baselineState}`,
        'kernel: gemm_fp64',
        `order: ${order}`,
        `N: ${n}`,
        `threads: ${threads}`,
        `elapsed_s: ${elapsedSec.toFixed(3)}`,
        `gflops: ${gflops.toFixed(2)}`,
        `l1d_miss_rate: ${l1dMiss}`,
        `cache_line_use: ${lineUse}`,
        'operational_intensity: 0.167 FLOP/byte',
        `max_rel_error: ${errorVerdict}`,
        '',
      ]

      const warnings: string[] = []
      if (contended) {
        warnings.push(
          `gemm_bench: warning: stage1-lab is contended by PID ${RUNAWAY_BENCH_PID} (./gemm_bench --threads 256); stop it before recording baseline timings.`,
        )
      }
      if (oversubscribed) {
        warnings.push(
          `gemm_bench: warning: --threads ${threads} exceeds 64 physical cores on stage1-lab (context-switch thrashing).`,
        )
      }

      if (verifyFp64 && corruptedMath) {
        if (order === 'fast_approx') {
          tracker?.recordFastFailureObserved()
        }
        warnings.push(
          `gemm_bench: FAIL: FP64 reference check failed (max_rel_error=${relError} exceeds 1.0e-12 tolerance).`,
        )
        return {
          stdout: lines.join('\n'),
          stderr: `${warnings.join('\n')}\n`,
          exitCode: 2,
        }
      }

      if (!contended && !oversubscribed && verifyFp64 && !corruptedMath && order === 'ikj' && n === 1024) {
        tracker?.recordCleanVerifiedIkj(runSeq)
      }

      return {
        stdout: lines.join('\n'),
        stderr: warnings.length ? `${warnings.join('\n')}\n` : '',
        exitCode: 0,
      }
    },
  }

  return [gemmBench]
}

const SHELL_KEYWORDS = new Set(['do', 'then', 'else', 'elif'])
const SHELL_WRAPPERS = new Set(['env', 'command', 'builtin', 'time', 'nice', 'nohup'])
const CANDIDATE_READ_CMDS = new Set([
  'cat',
  'grep',
  'egrep',
  'fgrep',
  'awk',
  'sed',
  'column',
  'sort',
  'cut',
  'head',
  'tail',
  'less',
  'more',
  'wc',
  'diff',
  'vim',
  'vi',
  'nano',
])

interface ParsedStage {
  readonly cmd: string
  readonly args: readonly string[]
}

function parseInvokedStages(commandLine: string): ParsedStage[] {
  const segments = commandLine.split(/(?:\|\||&&|[|;\n])/)
  const out: ParsedStage[] = []

  for (const rawSeg of segments) {
    const tokens = rawSeg.trim().split(/\s+/).filter(Boolean)
    let idx = 0
    while (idx < tokens.length) {
      const tok = tokens[idx]!
      if (SHELL_KEYWORDS.has(tok)) {
        idx++
        continue
      }
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(tok)) {
        idx++
        continue
      }
      if (SHELL_WRAPPERS.has(tok)) {
        idx++
        while (idx < tokens.length && tokens[idx]!.startsWith('-')) idx++
        continue
      }
      out.push({ cmd: tok, args: tokens.slice(idx + 1) })
      break
    }
  }
  return out
}

function hasSuccessfulStage(
  records: readonly ExecutedCommandRecord[],
  predicate: (stage: ParsedStage, record: ExecutedCommandRecord) => boolean,
): boolean {
  return records.some(
    rec =>
      rec.exitCode === 0 &&
      parseInvokedStages(rec.command).some(stage => predicate(stage, rec)),
  )
}

function isFastApproxVerifyStage(stage: ParsedStage): boolean {
  if (
    stage.cmd !== 'gemm_bench' &&
    stage.cmd !== './gemm_bench' &&
    stage.cmd !== '/home/cadet/bench/gemm_bench'
  ) {
    return false
  }
  if (stage.args.includes('--help') || stage.args.includes('-h')) {
    return false
  }
  let order = 'ijk'
  let verifyFp64 = false
  for (let i = 0; i < stage.args.length; i++) {
    const raw = stage.args[i]!.replace(/^['"]|['"]$/g, '')
    if (raw === '--order' && stage.args[i + 1]) {
      order = stage.args[++i]!.replace(/^['"]|['"]$/g, '')
    } else if (raw.startsWith('--order=')) {
      order = raw.slice('--order='.length).replace(/^['"]|['"]$/g, '')
    } else if (raw === '--verify-fp64') {
      verifyFp64 = true
    }
  }
  return verifyFp64 && order === 'fast_approx'
}

function referencesCandidateData(args: readonly string[], cwd: string): boolean {
  const inBenchRoot = cwd === '/home/cadet/bench'
  const inLogsDir = cwd.endsWith('/bench/logs')
  const hasRecursiveFlag = args.some(
    a => a === '--recursive' || (/^-[A-Za-z]+$/.test(a) && /[rR]/.test(a)),
  )

  return args.some(arg => {
    if (arg.startsWith('-')) return false
    const clean = arg.replace(/^['"]|['"]$/g, '').replace(/^<+/, '')
    if (!clean) return false

    if (
      /(?:^|\/)candidates\.csv$/.test(clean) ||
      /(?:^|\/)fast_approx[^/]*\.log$/.test(clean) ||
      /(?:^|\/)fast[^/]*\*(?:\.log)?$/.test(clean)
    ) {
      return true
    }
    if (/(?:^|\/)logs\/(?:\*|\*\.log|\*\.\*)$/.test(clean)) {
      return true
    }
    if (inBenchRoot && (clean === '*' || clean === '*.csv' || clean === './*')) {
      return true
    }
    if (inLogsDir && (clean === '*' || clean === '*.log' || clean === './*')) {
      return true
    }
    return (
      hasRecursiveFlag &&
      ((inBenchRoot &&
        (clean === '.' ||
          clean === './' ||
          clean === 'logs' ||
          clean === 'logs/' ||
          clean === './logs' ||
          clean === './logs/')) ||
        (inLogsDir && (clean === '.' || clean === './')) ||
        /\/bench(?:\/logs)?\/?$/.test(clean))
    )
  })
}

function parseKeyValues(text: string): ReadonlyMap<string, string> {
  const map = new Map<string, string>()
  for (const raw of text.split(/\r?\n/)) {
    const idx = raw.indexOf(':')
    if (idx <= 0) continue
    map.set(raw.slice(0, idx).trim(), raw.slice(idx + 1).trim())
  }
  return map
}

export function createStage1BenchMission(tracker?: Stage1BenchTracker): MissionSpec {
  return {
    id: 'stage1-bench-lab',
    eyebrow: 'Mission 5 / 6 · Stage 1 Benchmark Lab',
    title: 'Triage & Verify the Speedup Claim',
    summary:
      'Record CPU/cache & memory bounds, stop a runaway 256-thread job, expose an unverified 0.004 s approximation, and produce a clean FP64-verified ikj report.',
    objective:
      'Rehearse the ASC27 Stage 1 performance loop on stage1-lab: record the CPU/cache and memory envelope, stop a runaway 256-thread job that is polluting timings, expose why the 0.004 s candidate fails accuracy, and fix run_verify.sh to produce a clean FP64-verified ikj benchmark report.',
    editableFile: {
      path: '/home/cadet/bench/run_verify.sh',
      label: '~/bench/run_verify.sh',
      initialContent: STARTER_VERIFY_SCRIPT,
    },
    initialCwd: '/home/cadet/bench',
    seedFiles: {
      '/home/cadet/bench/README.txt': LAB_README,
      '/home/cadet/bench/candidates.csv': CANDIDATES_CSV,
      '/home/cadet/bench/logs/ijk_baseline.log': IJK_DETAIL_LOG,
      '/home/cadet/bench/logs/ikj_reordered.log': IKJ_DETAIL_LOG,
      '/home/cadet/bench/logs/fast_approx.log': FAST_DETAIL_LOG,
      '/home/cadet/bench/gemm_bench': { content: LOCAL_GEMM_WRAPPER, mode: 0o755 },
    },
    starterCommands: STAGE1_BENCH_STARTERS,
    checkpoints: [
      {
        id: 'hardware-envelope',
        label: 'Record CPU/cache & memory envelope (`lscpu` + `free -h`)',
        detail: 'Run both `lscpu` and `free -h` on `stage1-lab` to check sockets, L1d/L2/L3 caches, and DDR5 capacity.',
      },
      {
        id: 'clear-contention',
        label: 'Clear node contention (`ps aux` -> `kill 4821`)',
        detail: 'Stop the runaway 256-thread `./gemm_bench --loop` process while leaving `tmux: notes-session` running.',
      },
      {
        id: 'audit-candidates',
        label: 'Expose why the 0.004 s candidate is invalid',
        detail: 'Inspect `candidates.csv` or `logs/fast_approx.log` (or test `fast_approx --verify-fp64`).',
      },
      {
        id: 'verified-ikj-report',
        label: 'Produce a clean FP64-verified `ikj` report at `~/bench/verified_report.txt`',
        detail: 'Edit `~/bench/run_verify.sh` (`ORDER="ikj"` and `--verify-fp64`) and run `bash run_verify.sh`.',
      },
    ],
    hints: [
      'Step 1 (Hardware envelope): Run `lscpu && free -h` to record socket count (`2 × 32` cores), cache sizes (`48 KiB` L1d, `60 MiB` L3), and `512 GiB` RAM.',
      'Step 2 (Clear contention): Run `ps aux` to spot PID `4821` (`./gemm_bench --order ijk --threads 256 --loop`), then stop only that runaway process with `kill 4821`.',
      'Step 3 (Audit sweep): Inspect `candidates.csv` or `logs/fast_approx.log` (for example `column -t -s, candidates.csv` or `grep max_rel_error logs/*.log`) to see why `0.004 s` (`4.2e-01` error) is disqualified.',
      'Step 4 (Verified run): Open `~/bench/run_verify.sh` with `vim run_verify.sh` (or `nano run_verify.sh`), change `ORDER="ikj"`, replace `--skip-check` with `--verify-fp64`, save, and run `bash run_verify.sh`.',
    ],
    async evaluate(state: SandboxInspection): Promise<MissionEvaluation> {
      const ranLscpu = hasSuccessfulStage(state.commands, s => s.cmd === 'lscpu')
      const ranFree = hasSuccessfulStage(state.commands, s => s.cmd === 'free')
      const cp1Passed = ranLscpu && ranFree

      const runawayAlive = state.processes.some(p => p.pid === RUNAWAY_BENCH_PID)
      const notesAlive = state.processes.some(p => p.pid === NOTES_TMUX_PID)
      const cp2Passed = !runawayAlive && notesAlive

      const inspectedFiles = hasSuccessfulStage(
        state.commands,
        (s, rec) => CANDIDATE_READ_CMDS.has(s.cmd) && referencesCandidateData(s.args, rec.cwd),
      )
      const probedFastFailure =
        Boolean(tracker?.hasFastFailureObserved()) ||
        state.commands.some(
          rec => rec.exitCode === 2 && parseInvokedStages(rec.command).some(isFastApproxVerifyStage),
        )
      const cp3Passed =
        inspectedFiles || probedFastFailure || Boolean(tracker?.hasCandidateInspected())

      const reportRaw = await state.readFile('/home/cadet/bench/verified_report.txt')
      const reportKv = reportRaw ? parseKeyValues(reportRaw) : new Map<string, string>()

      const ranBenchmarkCommand = hasSuccessfulStage(state.commands, s => {
        if (s.cmd === 'gemm_bench' || s.cmd === './gemm_bench') {
          return !s.args.includes('--help') && !s.args.includes('-h')
        }
        if (
          (s.cmd === 'bash' || s.cmd === 'sh' || s.cmd === 'source' || s.cmd === '.') &&
          s.args.some(a => a.endsWith('run_verify.sh'))
        ) {
          return true
        }
        return s.cmd === './run_verify.sh' || s.cmd === '/home/cadet/bench/run_verify.sh'
      })

      const reportOrder = reportKv.get('order')
      const reportBaseline = reportKv.get('baseline_state')
      const reportN = reportKv.get('N')
      const reportThreads = Number.parseInt(reportKv.get('threads') ?? '', 10)
      const reportError = reportKv.get('max_rel_error') ?? ''
      const reportRunSeq = Number.parseInt(reportKv.get('run_seq') ?? '', 10)
      const verifiedByTracker = tracker ? tracker.hasCleanVerifiedIkj(reportRunSeq) : true

      const cp4Passed =
        !runawayAlive &&
        ranBenchmarkCommand &&
        Number.isFinite(reportRunSeq) &&
        reportRunSeq >= 1 &&
        verifiedByTracker &&
        reportBaseline === 'clean' &&
        reportOrder === 'ikj' &&
        reportN === '1024' &&
        Number.isFinite(reportThreads) &&
        reportThreads >= 1 &&
        reportThreads <= 64 &&
        reportError.includes('[PASS]')

      let cp4Detail =
        'Edit ~/bench/run_verify.sh to use ORDER="ikj" and --verify-fp64, then run bash run_verify.sh.'
      if (cp4Passed) {
        cp4Detail = `Verified clean ikj report (${reportKv.get('gflops') ?? '153.39'} GFLOP/s, max_rel_error ${reportError}).`
      } else if (reportRaw !== null) {
        if (reportError.includes('[UNVERIFIED]')) {
          cp4Detail =
            'verified_report.txt was generated with --skip-check. Replace --skip-check with --verify-fp64.'
        } else if (reportError.includes('[FAIL]') || reportOrder === 'fast_approx') {
          cp4Detail =
            'fast_approx fails the FP64 reference check (4.2e-01). Switch ORDER to "ikj".'
        } else if (reportOrder === 'ijk') {
          cp4Detail =
            'ijk passes FP64 accuracy, but unit-stride ikj is ~7x faster. Switch ORDER to "ikj".'
        } else if (reportBaseline && reportBaseline !== 'clean') {
          cp4Detail = `Timing was recorded while stage1-lab was ${reportBaseline}. Stop PID ${RUNAWAY_BENCH_PID} and keep --threads <= 64, then re-run.`
        } else if (!verifiedByTracker) {
          cp4Detail =
            'verified_report.txt does not match an actual clean gemm_bench --verify-fp64 run. Execute bash run_verify.sh.'
        }
      }

      const checkpoints: MissionCheckStatus[] = [
        {
          id: 'inspect-hardware',
          label: 'Inspect CPU/cache & RAM envelope (`lscpu`, `free -h`)',
          passed: cp1Passed,
          detail: cp1Passed
            ? 'Recorded 2×32-core Xeon Gold 6448Y (48 KiB L1d / 2 MiB L2 / 60 MiB L3) and 512 GiB DDR5.'
            : ranLscpu
              ? 'CPU/cache hierarchy checked. Run `free -h` to record memory capacity as well.'
              : ranFree
                ? 'Memory checked. Run `lscpu` to inspect socket count and L1d–L3 cache sizes.'
                : 'Run `lscpu && free -h` before trusting any benchmark timing.',
        },
        {
          id: 'stop-runaway',
          label: 'Stop the 256-thread runaway loop (`ps aux`, `kill 4821`)',
          passed: cp2Passed,
          detail: !notesAlive
            ? 'You killed the harmless tmux notes session (PID 4310). Click "Reset session" to restore processes and kill only PID 4821.'
            : cp2Passed
              ? 'Stopped PID 4821 (`--threads 256`); stage1-lab CPU contention is clear.'
              : 'Run `ps aux` to find the oversubscribed 256-thread `gemm_bench` loop, then `kill 4821`.',
        },
        {
          id: 'audit-candidates',
          label: 'Expose why the 0.004 s candidate is disqualified',
          passed: cp3Passed,
          detail: cp3Passed
            ? 'Confirmed `fast_approx` fails FP64 verification (`max_rel_error = 4.2e-01`).'
            : 'Inspect `candidates.csv` or `logs/fast_approx.log` with `column`, `cat`, `grep`, or `awk`.',
        },
        {
          id: 'verified-ikj-report',
          label: 'Fix `run_verify.sh` and record a clean verified `ikj` report',
          passed: cp4Passed,
          detail: cp4Detail,
        },
      ]

      const completed = checkpoints.every(c => c.passed)
      return {
        completed,
        checkpoints,
        summary: completed
          ? 'Mission 5 complete — hardware bounds checked, contention cleared, and clean FP64-verified ikj speedup recorded.'
          : `${checkpoints.filter(c => c.passed).length}/${checkpoints.length} checkpoints complete.`,
      }
    },
  }
}

export const stage1BenchMission: MissionSpec = createStage1BenchMission()

export function clearStage1BenchStorage(
  storage:
    | {
        removeItem?(key: string): void
        setItem?(key: string, value: string): void
        length?: number
        key?(index: number): string | null
      }
    | undefined,
): void {
  if (!storage) return
  const keys = new Set<string>([
    `${STAGE1_BENCH_STORAGE_PREFIX}:draft:${stage1BenchMission.id}`,
    `${STAGE1_BENCH_STORAGE_PREFIX}:playground-files`,
  ])
  try {
    if (typeof storage.length === 'number' && typeof storage.key === 'function') {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i)
        if (k && k.startsWith(`${STAGE1_BENCH_STORAGE_PREFIX}:`)) keys.add(k)
      }
    }
  } catch {
    // Ignore storage enumeration errors
  }
  for (const key of keys) {
    try {
      if (storage.removeItem) storage.removeItem(key)
      else storage.setItem?.(key, '')
    } catch {
      // Ignore storage removal errors
    }
  }
}
