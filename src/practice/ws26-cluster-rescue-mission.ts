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
const WS26_AUDIT_LOG_PATH = '/var/run/ws26-events.log'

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

const STDIN_READERS = new Set([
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
  'sort',
  'uniq',
  'cut',
  'tr',
  'nl',
  'od',
  'read',
])

const WS26_SHELL_AUDIT_PROFILE = `# Lmod & Slurm audit shell initialization (/etc/profile.d/lmod.sh)
__ws26_log_event() {
  printf '%s\\n' "$1" >> ${WS26_AUDIT_LOG_PATH} 2>/dev/null || true
}

module() {
  case "\${1:-avail}" in
    load|add|unload|rm|del|swap|switch|purge|reset)
      local __lmod_eval_script __rc
      __lmod_eval_script="$(__lmod_eval "$@")" || return $?
      eval "$__lmod_eval_script"
      __rc=$?
      if [ "$__rc" -eq 0 ] && [ -n "\${SLURM_JOB_ID:-}" ] && [ -z "\${__HPC_PREV_EXIT+x}" ]; then
        case "\${1:-}" in
          load|add|swap|switch)
            __ws26_log_event "LMOD	\${SLURM_JOB_ID}	\${LOADEDMODULES:-}"
            ;;
        esac
      fi
      return "$__rc"
      ;;
    *)
      __lmod_eval "$@"
      ;;
  esac
}

ml() {
  if [ "$#" -eq 0 ]; then
    __lmod_eval list
    return $?
  fi
  case "$1" in
    avail|av|spider|list|show|display|help|-h|--help|load|add|unload|rm|del|swap|switch|purge|reset)
      module "$@"
      ;;
    *)
      local __lmod_eval_script __rc
      __lmod_eval_script="$(__lmod_eval ml "$@")" || return $?
      eval "$__lmod_eval_script"
      __rc=$?
      if [ "$__rc" -eq 0 ] && [ -n "\${SLURM_JOB_ID:-}" ] && [ -z "\${__HPC_PREV_EXIT+x}" ]; then
        __ws26_log_event "LMOD	\${SLURM_JOB_ID}	\${LOADEDMODULES:-}"
      fi
      return "$__rc"
      ;;
  esac
}

logout() {
  exit "\${1:-0}"
}

spack() {
  case "\${1:-help}" in
    load|unload)
      local __spack_arg __is_help=0 __is_sh=0 __rc
      for __spack_arg in "$@"; do
        if [ "$__spack_arg" = "-h" ] || [ "$__spack_arg" = "--help" ]; then
          __is_help=1
        elif [ "$__spack_arg" = "--sh" ]; then
          __is_sh=1
        fi
      done
      if [ "$__is_help" -eq 1 ]; then
        __spack_eval "$@"
        return $?
      fi
      if [ "$__is_sh" -eq 1 ]; then
        __spack_eval "$@"
        __rc=$?
        if [ "$__rc" -eq 0 ] && [ "\${1:-}" = "load" ] && [ -n "\${SLURM_JOB_ID:-}" ] && [ -z "\${__HPC_PREV_EXIT+x}" ]; then
          __ws26_log_event "SPACK	\${SLURM_JOB_ID}"
        fi
        return "$__rc"
      fi
      local __spack_eval_script
      __spack_eval_script="$(__spack_eval "$@")" || return $?
      eval "$__spack_eval_script"
      __rc=$?
      if [ "$__rc" -eq 0 ] && [ "\${1:-}" = "load" ] && [ -n "\${SLURM_JOB_ID:-}" ] && [ -z "\${__HPC_PREV_EXIT+x}" ]; then
        __ws26_log_event "SPACK	\${SLURM_JOB_ID}"
      fi
      return "$__rc"
      ;;
    *)
      __spack_eval "$@"
      ;;
  esac
}

sbatch() {
  local __out __rc __jid
  __out="$(command sbatch "$@")"
  __rc=$?
  [ -n "$__out" ] && printf '%s\\n' "$__out"
  if [ "$__rc" -eq 0 ]; then
    case "$__out" in
      *"Submitted batch job "*)
        __jid="\${__out#*Submitted batch job }"
        __jid="\${__jid%%[!0-9]*}"
        if [ -n "$__jid" ]; then
          __ws26_log_event "SUBMIT	\${__jid}	\${BASH_HISTORY:-[]}"
        fi
        ;;
    esac
  fi
  return "$__rc"
}

sacct() {
  local __out __rc __arg __help=0
  for __arg in "$@"; do
    if [ "$__arg" = "-h" ] || [ "$__arg" = "--help" ]; then
      __help=1
    fi
  done
  __out="$(command sacct "$@")"
  __rc=$?
  [ -n "$__out" ] && printf '%s\\n' "$__out"
  if [ "$__rc" -eq 0 ] && [ "$__help" -eq 0 ]; then
    __ws26_log_event "SACCT	\${BASH_HISTORY:-[]}"
  fi
  return "$__rc"
}
`

function normalizeSandboxPath(cwd: string, rawArg: string): string {
  let p = rawArg.trim()
  if (p === '~' || p === '$HOME' || p === '${HOME}') p = '/home/cadet'
  else if (p.startsWith('~/')) p = `/home/cadet/${p.slice(2)}`
  else if (p.startsWith('$HOME/')) p = `/home/cadet/${p.slice(6)}`
  else if (p.startsWith('${HOME}/')) p = `/home/cadet/${p.slice(8)}`
  if (!p.startsWith('/')) p = `${cwd}/${p}`
  const parts: string[] = []
  for (const seg of p.split('/')) {
    if (!seg || seg === '.') continue
    if (seg === '..') parts.pop()
    else parts.push(seg)
  }
  return `/${parts.join('/')}`
}

interface ParsedCommandSegment {
  readonly argv: readonly string[]
  readonly stdinRedirects: readonly string[]
}

/**
 * Quote- and escape-aware command segment & redirection parser.
 * Separates unquoted input redirections (`<`, `0<`, `<>`) from command arguments
 * so quoted strings (`echo '< file'`) or output redirects (`> file`) are never
 * mistaken for file reads.
 */
function parseCommandSegments(commandLine: string): ParsedCommandSegment[] {
  type LexToken =
    | { readonly kind: 'word'; readonly value: string }
    | { readonly kind: 'redir'; readonly op: string; readonly fd: number }

  const segments: ParsedCommandSegment[] = []
  let tokens: LexToken[] = []
  let token = ''
  let quote: "'" | '"' | null = null
  let escaped = false
  let tokenStarted = false
  let tokenQuoted = false

  const flushWord = () => {
    if (tokenStarted) {
      tokens.push({ kind: 'word', value: token })
      token = ''
      tokenStarted = false
      tokenQuoted = false
    }
  }

  const flushSegment = () => {
    flushWord()
    if (!tokens.length) return
    const rawArgv: string[] = []
    const stdinRedirects: string[] = []
    for (let idx = 0; idx < tokens.length; idx++) {
      const tok = tokens[idx]!
      if (tok.kind === 'redir') {
        const next = tokens[idx + 1]
        if (next?.kind === 'word') {
          if ((tok.op === '<' || tok.op === '<>') && tok.fd === 0) {
            stdinRedirects.push(next.value)
          }
          idx++
        }
      } else {
        rawArgv.push(tok.value)
      }
    }
    tokens = []
    let start = 0
    if (rawArgv[start] === 'env') start++
    while (start < rawArgv.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(rawArgv[start]!)) {
      start++
    }
    const argv = rawArgv.slice(start)
    if (argv.length > 0 || stdinRedirects.length > 0) {
      segments.push({ argv, stdinRedirects })
    }
  }

  for (let i = 0; i < commandLine.length; i++) {
    const ch = commandLine[i]!
    if (escaped) {
      token += ch
      tokenStarted = true
      tokenQuoted = true
      escaped = false
      continue
    }
    if (ch === '\\' && quote !== "'") {
      escaped = true
      tokenStarted = true
      tokenQuoted = true
      continue
    }
    if (quote) {
      if (ch === quote) quote = null
      else token += ch
      tokenStarted = true
      tokenQuoted = true
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      tokenStarted = true
      tokenQuoted = true
      continue
    }
    if (ch === '\n' || ch === ';') {
      flushSegment()
      continue
    }
    if (/\s/.test(ch)) {
      flushWord()
      continue
    }
    if (ch === '&' && commandLine[i + 1] === '>') {
      flushWord()
      if (commandLine[i + 2] === '>') {
        tokens.push({ kind: 'redir', op: '&>>', fd: 1 })
        i += 2
      } else {
        tokens.push({ kind: 'redir', op: '&>', fd: 1 })
        i += 1
      }
      continue
    }
    if (ch === '|' || ch === '&') {
      if (commandLine[i + 1] === ch) i++
      flushSegment()
      continue
    }
    if (ch === '<' || ch === '>') {
      let fd: number | undefined
      if (tokenStarted && !tokenQuoted && /^\d+$/.test(token)) {
        fd = Number.parseInt(token, 10)
        token = ''
        tokenStarted = false
      } else {
        flushWord()
      }
      if (ch === '<') {
        const defaultFd = fd ?? 0
        if (commandLine.slice(i, i + 3) === '<<<') {
          tokens.push({ kind: 'redir', op: '<<<', fd: defaultFd })
          i += 2
        } else if (commandLine.slice(i, i + 3) === '<<-') {
          tokens.push({ kind: 'redir', op: '<<-', fd: defaultFd })
          i += 2
        } else if (commandLine[i + 1] === '<') {
          tokens.push({ kind: 'redir', op: '<<', fd: defaultFd })
          i += 1
        } else if (commandLine[i + 1] === '&') {
          tokens.push({ kind: 'redir', op: '<&', fd: defaultFd })
          i += 1
        } else if (commandLine[i + 1] === '>') {
          tokens.push({ kind: 'redir', op: '<>', fd: defaultFd })
          i += 1
        } else {
          tokens.push({ kind: 'redir', op: '<', fd: defaultFd })
        }
      } else {
        const defaultFd = fd ?? 1
        if (commandLine[i + 1] === '>' || commandLine[i + 1] === '&' || commandLine[i + 1] === '|') {
          tokens.push({ kind: 'redir', op: `>${commandLine[i + 1]}`, fd: defaultFd })
          i += 1
        } else {
          tokens.push({ kind: 'redir', op: '>', fd: defaultFd })
        }
      }
      continue
    }
    token += ch
    tokenStarted = true
  }
  flushSegment()
  return segments
}

function segmentReadsFile(seg: ParsedCommandSegment, cwd: string, targetPath: string): boolean {
  const isHelp = (arg: string) => arg === '-h' || arg === '--help'
  if (seg.argv.some(isHelp) || seg.argv.length === 0) return false
  const cmd = seg.argv[0]!.split('/').at(-1)!

  if (
    STDIN_READERS.has(cmd) &&
    seg.stdinRedirects.some(raw => normalizeSandboxPath(cwd, raw) === targetPath)
  ) {
    return true
  }

  if (!FILE_READERS.has(cmd) || seg.argv.length < 2) return false

  let afterDashDash = false
  let hasExplicitScriptOrPattern = false
  const positionals: string[] = []

  for (let i = 1; i < seg.argv.length; i++) {
    const tok = seg.argv[i]!
    if (!afterDashDash && tok === '--') {
      afterDashDash = true
      continue
    }
    if (!afterDashDash && tok.startsWith('-') && tok !== '-') {
      if (
        (cmd === 'grep' || cmd === 'egrep' || cmd === 'fgrep' || cmd === 'sed') &&
        (tok === '-e' || tok === '-f' || tok.startsWith('--regexp=') || tok.startsWith('--file='))
      ) {
        hasExplicitScriptOrPattern = true
        if ((tok === '-e' || tok === '-f') && i + 1 < seg.argv.length) i++
        continue
      }
      if (cmd === 'awk' && (tok === '-f' || tok === '-v') && i + 1 < seg.argv.length) {
        if (tok === '-f') hasExplicitScriptOrPattern = true
        i++
        continue
      }
      if (
        (cmd === 'head' || cmd === 'tail') &&
        (tok === '-n' || tok === '-c') &&
        i + 1 < seg.argv.length
      ) {
        i++
      }
      continue
    }
    positionals.push(tok)
  }

  const consumesLeadingExpression =
    !hasExplicitScriptOrPattern &&
    (cmd === 'grep' || cmd === 'egrep' || cmd === 'fgrep' || cmd === 'sed' || cmd === 'awk')
  const fileOperands = consumesLeadingExpression ? positionals.slice(1) : positionals
  return fileOperands.some(op => normalizeSandboxPath(cwd, op) === targetPath)
}

export function commandReadsFile(commandLine: string, cwd: string, targetPath: string): boolean {
  return parseCommandSegments(commandLine).some(seg => segmentReadsFile(seg, cwd, targetPath))
}

interface Ws26AuditEvents {
  readonly submitEventByJobId: ReadonlyMap<number, { readonly eventIdx: number; readonly cmdIdx: number }>
  readonly sacctEvents: readonly { readonly eventIdx: number; readonly cmdIdx: number }[]
  readonly lmodCudaJobs: ReadonlySet<number>
  readonly spackLoadJobs: ReadonlySet<number>
}

function parseHistoryCommandIndex(rawHistoryJson: string): number {
  try {
    const parsed: unknown = JSON.parse(rawHistoryJson)
    return Array.isArray(parsed) && parsed.length > 0 ? parsed.length - 1 : -1
  } catch {
    return -1
  }
}

function parseWs26AuditLog(rawLog: string): Ws26AuditEvents {
  const submitEventByJobId = new Map<number, { eventIdx: number; cmdIdx: number }>()
  const sacctEvents: { eventIdx: number; cmdIdx: number }[] = []
  const lmodCudaJobs = new Set<number>()
  const spackLoadJobs = new Set<number>()

  const lines = rawLog.split('\n')
  for (let eventIdx = 0; eventIdx < lines.length; eventIdx++) {
    const line = lines[eventIdx]
    if (!line) continue
    const firstTab = line.indexOf('\t')
    if (firstTab < 0) continue
    const kind = line.slice(0, firstTab)
    const rest = line.slice(firstTab + 1)

    if (kind === 'SUBMIT') {
      const secondTab = rest.indexOf('\t')
      if (secondTab < 0) continue
      const jobId = Number.parseInt(rest.slice(0, secondTab), 10)
      const cmdIdx = parseHistoryCommandIndex(rest.slice(secondTab + 1))
      if (Number.isFinite(jobId)) {
        submitEventByJobId.set(jobId, { eventIdx, cmdIdx })
      }
    } else if (kind === 'SACCT') {
      sacctEvents.push({ eventIdx, cmdIdx: parseHistoryCommandIndex(rest) })
    } else if (kind === 'LMOD') {
      const secondTab = rest.indexOf('\t')
      const jobId = Number.parseInt(secondTab >= 0 ? rest.slice(0, secondTab) : rest, 10)
      const loaded = secondTab >= 0 ? rest.slice(secondTab + 1) : ''
      if (Number.isFinite(jobId) && loaded.split(':').includes('cuda/12.8')) {
        lmodCudaJobs.add(jobId)
      }
    } else if (kind === 'SPACK') {
      const jobId = Number.parseInt(rest, 10)
      if (Number.isFinite(jobId)) {
        spackLoadJobs.add(jobId)
      }
    }
  }

  return { submitEventByJobId, sacctEvents, lmodCudaJobs, spackLoadJobs }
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
    '/etc/profile.d/lmod.sh': WS26_SHELL_AUDIT_PROFILE,
    [WS26_AUDIT_LOG_PATH]: '',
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

    const auditEvents = parseWs26AuditLog((await state.readFile(WS26_AUDIT_LOG_PATH)) ?? '')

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

    const jobStdout = matchingBatchJob
      ? ((await state.readFile(matchingBatchJob.stdoutPath)) ?? '')
      : ''
    const jobStderr =
      matchingBatchJob && matchingBatchJob.stderrPath !== matchingBatchJob.stdoutPath
        ? ((await state.readFile(matchingBatchJob.stderrPath)) ?? '')
        : ''
    const usedReproducibleLmodInBatch =
      matchingBatchJob !== undefined &&
      auditEvents.lmodCudaJobs.has(matchingBatchJob.id) &&
      !auditEvents.spackLoadJobs.has(matchingBatchJob.id) &&
      !/Warning:\s*"spack load\b/.test(`${jobStdout}\n${jobStderr}`)

    const ckptOnScratchExists =
      summaryCkptDir !== null ? await state.isDirectory(summaryCkptDir) : false

    const expectedGpus = summaryHost
      ? `GPU-${summaryHost}-00,GPU-${summaryHost}-01,GPU-${summaryHost}-02,GPU-${summaryHost}-03`
      : null

    const rescuedBatch =
      matchingBatchJob !== undefined &&
      expectedGpus !== null &&
      usedReproducibleLmodInBatch &&
      ckptOnScratchExists &&
      !hasLeakedHomeShards &&
      summaryText.includes('cuda_toolkit=cuda-12.8') &&
      summaryText.includes('ranks=4 unique_gpus=4') &&
      summaryText.includes(`gpu_uuids=${expectedGpus}`) &&
      summaryText.includes('shards_written=1000') &&
      summaryText.includes('[PASS]')

    const submitEvent =
      matchingBatchJob !== undefined
        ? auditEvents.submitEventByJobId.get(matchingBatchJob.id)
        : undefined
    const matchingSbatchCmdIdx = submitEvent?.cmdIdx ?? -1

    const ranSacctAfter =
      rescuedBatch &&
      submitEvent !== undefined &&
      (auditEvents.sacctEvents.some(ev => ev.eventIdx > submitEvent.eventIdx) ||
        (matchingSbatchCmdIdx >= 0 &&
          state.commands.some(
            (rec, idx) =>
              idx > matchingSbatchCmdIdx &&
              rec.exitCode === 0 &&
              parseInvokedCommands(rec.command).some(
                seg => seg[0] === 'sacct' && !isHelpFlag('sacct', seg),
              ),
          )))

    const readSummaryAfter =
      rescuedBatch &&
      matchingSbatchCmdIdx >= 0 &&
      state.commands.some((rec, idx) => {
        if (rec.exitCode !== 0) return false
        if (idx > matchingSbatchCmdIdx) {
          return commandReadsFile(rec.command, rec.cwd, SUMMARY_PATH)
        }
        if (idx === matchingSbatchCmdIdx) {
          const segs = parseCommandSegments(rec.command)
          let lastSbatchSeg = -1
          segs.forEach((seg, sIdx) => {
            if (seg.argv[0] === 'sbatch' && !isHelpFlag('sbatch', seg.argv)) {
              lastSbatchSeg = sIdx
            }
          })
          return (
            lastSbatchSeg >= 0 &&
            segs.slice(lastSbatchSeg + 1).some(seg => segmentReadsFile(seg, rec.cwd, SUMMARY_PATH))
          )
        }
        return false
      })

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
