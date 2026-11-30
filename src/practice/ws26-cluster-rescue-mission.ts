import type { MissionSpec } from '@malsuryc/sandbox'
import { SANDBOX_STORAGE_PREFIX, parseInvokedCommands } from './cluster-onboarding-mission.ts'

/** Reserved numeric ID in ProgressStore.completed so existing Progress schema stays unchanged. */
export const WS26_CLUSTER_RESCUE_ID = 104

/** Concept award keys unlocked in ProgressStore.cards when Week 02 AI-Script Rescue completes. */
export const WS26_CLUSTER_RESCUE_CARDS = [
  'scheduler',
  'spack',
  'lmod',
  'shared-storage',
  'audit',
] as const

export const STARTER_WS26_RESCUE_SCRIPT = `#!/bin/bash
#SBATCH --job-name=ddp-a30
#SBATCH --partition=gpu-a30
#SBATCH --nodes=1
#SBATCH --ntasks=4
#SBATCH --cpus-per-task=4
#SBATCH --gres=gpu:1
#SBATCH --time=00:15:00
#SBATCH --output=/home/cadet/rescue/slurm-%j.out

# Auto-generated 4-process multi-GPU training run
# Checkpoints every step and writes final verification summary.

CKPT_DIR="/home/cadet/rescue/checkpoints"
SUMMARY="/home/cadet/rescue/verified_summary.txt"

srun gpu_train --steps 250 --ckpt-dir "$CKPT_DIR" --summary-out "$SUMMARY"
`

const SUMMARY_PATH = '/home/cadet/rescue/verified_summary.txt'
const FILE_READERS = new Set([
  'cat',
  'head',
  'tail',
  'less',
  'more',
  'grep',
  'egrep',
  'fgrep',
  'awk',
  'sed',
  'wc',
  'vim',
  'vi',
  'nano',
  'view',
])

function normalizeSandboxPath(cwd: string, rawArg: string): string {
  let p = rawArg.trim()
  if (p === '~') p = '/home/cadet'
  else if (p.startsWith('~/')) p = `/home/cadet/${p.slice(2)}`
  else if (p.startsWith('$HOME/')) p = `/home/cadet/${p.slice(6)}`
  if (!p.startsWith('/')) p = `${cwd}/${p}`
  const parts: string[] = []
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue
    if (seg === '..') parts.pop()
    else parts.push(seg)
  }
  return `/${parts.join('/')}`
}

function commandReadsFile(commandLine: string, cwd: string, targetPath: string): boolean {
  const isHelp = (arg: string) => arg === '-h' || arg === '--help'
  const redirectMatch = /<\s*(['"]?)([^\s'";|&>]+)\1/g
  let m: RegExpExecArray | null
  while ((m = redirectMatch.exec(commandLine)) !== null) {
    if (normalizeSandboxPath(cwd, m[2]!) === targetPath) return true
  }

  for (const seg of parseInvokedCommands(commandLine)) {
    if (seg.some(isHelp) || seg.length < 2) continue
    const cmd = seg[0]!.split('/').at(-1)!
    if (!FILE_READERS.has(cmd)) continue
    let afterDashDash = false
    for (let i = 1; i < seg.length; i++) {
      const tok = seg[i]!
      if (!afterDashDash && tok === '--') {
        afterDashDash = true
        continue
      }
      if (!afterDashDash && tok.startsWith('-')) continue
      const cleanTok = tok.split('>')[0]!.trim()
      if (cleanTok && normalizeSandboxPath(cwd, cleanTok) === targetPath) {
        return true
      }
    }
  }
  return false
}

function scriptUsesReproducibleModuleLoad(scriptText: string): boolean {
  const activeLines = scriptText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 0 && !l.startsWith('#'))
    .join('\n')
  if (/\bspack\s+load\b/.test(activeLines)) return false
  return /\b(?:module\s+(?:load|add)|ml)\b/.test(activeLines)
}

export const ws26ClusterRescueMission: MissionSpec = {
  id: 'ws26-cluster-rescue',
  eyebrow: 'Week 02 · Multi-GPU Slurm, Spack/Lmod & Storage Audit',
  title: 'Week 02 Lab: Rescue an AI-Drafted Multi-GPU Slurm Script',
  summary:
    'Diagnose and rescue a plausible AI-drafted 4-rank GPU training script using sinfo, spack find, module show, df -h, quota -s, and sacct.',
  objective:
    'Audit ~/rescue/train_ddp.sbatch from login01 using sinfo, spack find / module show, and df -h / quota -s; fix its batch environment, GPU task binding, and /scratch vs. /home I/O split; then verify COMPLETED accounting in sacct and ~/rescue/verified_summary.txt.',
  initialCwd: '/home/cadet/rescue',
  editableFile: {
    path: '/home/cadet/rescue/train_ddp.sbatch',
    label: '~/rescue/train_ddp.sbatch',
    initialContent: STARTER_WS26_RESCUE_SCRIPT,
  },
  seedFiles: {
    '/home/cadet/rescue/README.txt': [
      'Week 02 Cluster Rescue Brief',
      '============================',
      '',
      'A teammate asked an LLM to draft train_ddp.sbatch for a 4-GPU A30 training run',
      'that writes 250 per-step checkpoints per rank (1,000 shards total) plus a final',
      'compact verification summary.',
      '',
      'Do not trust the script comments. Diagnose from login01 before or after testing:',
      '  1. Hardware & scheduler:  sinfo -Nl, sacct',
      '  2. Spack -> Lmod stack:   spack find -p, spack info cuda, module show <mod>',
      '  3. Storage & inode caps:  df -h, quota -s',
      '',
      'Deliverable:',
      '  - Keep high-volume logs and all 1,000 checkpoint shards under /scratch/cadet/rescue/',
      '    (and clean up any partial shards if /home/cadet hits its inode cap).',
      '  - Activate the toolkit reproducibly inside the batch script via Lmod (not spack load).',
      '  - Bind all 4 ranks 1-to-1 across 4 distinct NVIDIA A30 GPUs on gpu-a30.',
      '  - Stage only the compact [PASS] summary to ~/rescue/verified_summary.txt, then',
      '    confirm the finished job with sacct and cat ~/rescue/verified_summary.txt.',
      '',
    ].join('\n'),
  },
  starterCommands: [
    'cat train_ddp.sbatch',
    'sinfo -Nl',
    'spack find -p',
    'module show cuda/12.8',
    'df -h && quota -s',
    'mkdir -p /scratch/cadet/rescue',
    'vim train_ddp.sbatch',
    'sbatch train_ddp.sbatch',
    'sacct',
  ],
  hints: [
    'Start with diagnostics on `login01`: run `sinfo -Nl` (each `gpu-a30` node has 4 A30 GPUs), `spack find -p` + `module show cuda/12.8` (see how `/opt/spack/cuda-12.8/bin` provides `gpu_train`), and `df -h && quota -s` (`/home/cadet` is at `49,420 / 50,000` inodes!).',
    'Why does `sbatch train_ddp.sbatch` fail immediately with exit `127:0`? `sbatch` launches a clean shell on `gpu01` where `/opt/spack/...` is not on `PATH`. Load the CUDA 12.8 module inside `train_ddp.sbatch` using `module load` (prefer Lmod over `spack load` in batch scripts).',
    'Why do 4 ranks collide on `GPU 0`? Requesting 4 tasks alongside a 1-GPU node GRES (or without per-task GPU binding) exposes the same `GPU 0` ordinal to every rank. Replace the 1-GPU GRES line with per-task GPU isolation (`#SBATCH --gpus-per-task=1` alongside `--ntasks=4`) so Slurm gives each rank its own `CUDA_VISIBLE_DEVICES` slice across GPUs `0..3`.',
    'Create `/scratch/cadet/rescue` (`mkdir -p /scratch/cadet/rescue`), point `#SBATCH --output` and `CKPT_DIR` under `/scratch/cadet/rescue/...`, remove any partial `/home/cadet/rescue/checkpoints` shards if you ran the broken script (`rm -rf ~/rescue/checkpoints`), keep `SUMMARY="/home/cadet/rescue/verified_summary.txt"`, then run `sacct` and `cat ~/rescue/verified_summary.txt` after `sbatch` completes.',
  ],
  checkpoints: [
    {
      id: 'diagnose-nodes-stack',
      label: 'Survey GPU nodes & trace Spack -> Lmod prefixes',
      detail: 'Run `sinfo` (e.g. `sinfo -Nl`), `spack find -p` (or `info`/`spec`), and `module show` on `login01`.',
    },
    {
      id: 'audit-storage-quotas',
      label: 'Audit /home vs. /scratch quotas & stage /scratch/cadet/rescue',
      detail: 'Run `df -h` and `quota -s`, create `/scratch/cadet/rescue`, and keep `/home/cadet` free of `.pt` checkpoint shards.',
    },
    {
      id: 'rescued-multigpu-batch',
      label: 'Complete 4-rank 4-GPU batch run with /scratch shards & /home summary',
      detail: 'Fix `train_ddp.sbatch` (`module load`, 1 GPU per task across 4 A30s, `/scratch` logs & 1,000 shards) and stage `[PASS]` to `~/rescue/verified_summary.txt`.',
    },
    {
      id: 'verify-sacct-and-summary',
      label: 'Confirm COMPLETED accounting in sacct & inspect verified_summary.txt',
      detail: 'After the rescued batch job completes, run `sacct` and read `~/rescue/verified_summary.txt`.',
    },
  ],
  async evaluate(state) {
    const isHelpFlag = (cmd: string, argv: readonly string[]) =>
      argv.includes('--help') || (cmd !== 'df' && cmd !== 'free' && argv.includes('-h'))

    let sawNodes = false
    let sawSpack = false
    let sawModuleShow = false
    let sawDf = false
    let sawQuota = false

    for (const rec of state.commands) {
      if (rec.exitCode !== 0) continue
      for (const argv of parseInvokedCommands(rec.command)) {
        const cmd = argv[0] ?? ''
        if (!cmd || isHelpFlag(cmd, argv)) continue
        const sub = argv[1] ?? ''
        if (rec.host === 'login01') {
          if (
            cmd === 'sinfo' ||
            (cmd === 'scontrol' &&
              sub === 'show' &&
              ['node', 'nodes', 'partition', 'partitions'].includes(argv[2] ?? ''))
          ) {
            sawNodes = true
          }
          if (cmd === 'spack' && ['find', 'info', 'spec'].includes(sub)) {
            sawSpack = true
          }
          if ((cmd === 'module' || cmd === 'ml') && ['show', 'display'].includes(sub)) {
            sawModuleShow = true
          }
        }
        if (cmd === 'df') sawDf = true
        if (cmd === 'quota') sawQuota = true
      }
    }

    const diagnosedStack = sawNodes && sawSpack && sawModuleShow

    const scratchRescueReady = await state.isDirectory('/scratch/cadet/rescue')
    const homeEntries = await state.listTree('/home/cadet')
    const rescueEntries = await state.listTree('/home/cadet/rescue')
    const hasLeakedHomeShards =
      homeEntries.some(e => e.path.endsWith('.pt')) ||
      rescueEntries.some(e => e.path.endsWith('.pt')) ||
      (await state.isDirectory('/home/cadet/rescue/checkpoints'))
    const storageAudited = sawDf && sawQuota && scratchRescueReady && !hasLeakedHomeShards

    const summaryText = (await state.readFile(SUMMARY_PATH)) ?? ''
    const headerMatch = /\bjob_id=(\d+)\s+host=(gpu0[12])\b/.exec(summaryText)
    const summaryJobId = headerMatch ? Number.parseInt(headerMatch[1]!, 10) : null
    const summaryHost = headerMatch?.[2] ?? null
    const ckptMatch = /^ckpt_dir=(\/scratch\/cadet\/rescue\/\S+)$/m.exec(summaryText)
    const summaryCkptDir = ckptMatch?.[1] ?? null

    const matchingBatchJob =
      summaryJobId !== null && summaryHost !== null
        ? state.jobs.find(
            j =>
              j.id === summaryJobId &&
              j.nodelist === summaryHost &&
              j.state === 'CD' &&
              j.exitCode === 0 &&
              j.partition === 'gpu-a30' &&
              (j.ntasks ?? 1) === 4 &&
              j.gpusPerNode === 4 &&
              j.stdoutPath !== '(srun)' &&
              j.stdoutPath !== '(interactive pty)' &&
              j.stdoutPath.startsWith('/scratch/cadet/rescue/') &&
              (j.loadedModulesAtFinish ?? []).includes('cuda/12.8'),
          )
        : undefined

    const scriptContent = matchingBatchJob
      ? ((await state.readFile(matchingBatchJob.scriptPath)) ?? '')
      : ''
    const ckptOnScratchExists =
      summaryCkptDir !== null ? await state.isDirectory(summaryCkptDir) : false

    const expectedGpus = summaryHost
      ? `GPU-${summaryHost}-00,GPU-${summaryHost}-01,GPU-${summaryHost}-02,GPU-${summaryHost}-03`
      : null

    const rescuedBatch =
      matchingBatchJob !== undefined &&
      expectedGpus !== null &&
      scriptUsesReproducibleModuleLoad(scriptContent) &&
      ckptOnScratchExists &&
      !hasLeakedHomeShards &&
      summaryText.includes('cuda_toolkit=cuda-12.8') &&
      summaryText.includes('ranks=4 unique_gpus=4') &&
      summaryText.includes(`gpu_uuids=${expectedGpus}`) &&
      summaryText.includes('shards_written=1000') &&
      summaryText.includes('[PASS]')

    const batchJobs = state.jobs.filter(
      j => j.stdoutPath !== '(srun)' && j.stdoutPath !== '(interactive pty)',
    )
    const sbatchCmdIndices: number[] = []
    state.commands.forEach((rec, idx) => {
      if (rec.exitCode !== 0) return
      const submitted = parseInvokedCommands(rec.command).some(
        seg => seg[0] === 'sbatch' && !isHelpFlag('sbatch', seg),
      )
      if (submitted) sbatchCmdIndices.push(idx)
    })
    const batchOrdinal =
      matchingBatchJob !== undefined
        ? batchJobs.findIndex(j => j.id === matchingBatchJob.id)
        : -1
    const matchingSbatchCmdIdx =
      batchOrdinal >= 0 ? (sbatchCmdIndices[batchOrdinal] ?? -1) : -1

    const ranSacctAfter =
      rescuedBatch &&
      matchingSbatchCmdIdx >= 0 &&
      state.commands.some(
        (rec, idx) =>
          idx > matchingSbatchCmdIdx &&
          rec.exitCode === 0 &&
          parseInvokedCommands(rec.command).some(
            seg => seg[0] === 'sacct' && !isHelpFlag('sacct', seg),
          ),
      )

    const readSummaryAfter =
      rescuedBatch &&
      matchingSbatchCmdIdx >= 0 &&
      state.commands.some(
        (rec, idx) =>
          idx > matchingSbatchCmdIdx &&
          rec.exitCode === 0 &&
          commandReadsFile(rec.command, rec.cwd, SUMMARY_PATH),
      )

    const verifiedAccounting = ranSacctAfter && readSummaryAfter

    const statuses = [
      { ...this.checkpoints[0]!, passed: diagnosedStack },
      { ...this.checkpoints[1]!, passed: storageAudited },
      { ...this.checkpoints[2]!, passed: rescuedBatch },
      { ...this.checkpoints[3]!, passed: verifiedAccounting },
    ]
    const passedCount = statuses.filter(s => s.passed).length
    const completed = passedCount === statuses.length

    return {
      completed,
      checkpoints: statuses,
      summary: completed
        ? 'Week 02 Rescue complete! You traced Spack /opt/spack builds into Lmod, isolated 1 A30 GPU per Slurm rank, streamed 1,000 checkpoint shards to /scratch, and staged a compact [PASS] summary to /home.'
        : `${passedCount} / ${statuses.length} checkpoints complete`,
    }
  },
}

export function clearWs26ClusterRescueStorage(
  storage: { removeItem?(key: string): void; setItem?(key: string, value: string): void } | undefined,
): void {
  if (!storage) return
  const key = `${SANDBOX_STORAGE_PREFIX}:draft:${ws26ClusterRescueMission.id}`
  try {
    if (storage.removeItem) storage.removeItem(key)
    else storage.setItem?.(key, '')
  } catch {
    // Ignore storage errors in private/restricted browsing contexts.
  }
}
