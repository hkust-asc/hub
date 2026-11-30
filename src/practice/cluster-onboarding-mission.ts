import type { MissionSpec } from '@malsuryc/sandbox'

import type { KernelArenaRoute } from './kernel-arena-meta.ts'

export type ClusterSandboxRoute =
  | 'sandbox'
  | 'cluster-onboarding'
  | 'ws26-cluster-rescue'
  | 'asc02-numa-roofline'
  | KernelArenaRoute

/** Reserved numeric ID in ProgressStore.completed so existing Progress schema stays unchanged. */
export const CLUSTER_ONBOARDING_ID = 101

/** Concept award keys unlocked in ProgressStore.cards when Cluster Onboarding completes. */
export const CLUSTER_ONBOARDING_CARDS = [
  'login-node',
  'scheduler',
  'lmod',
  'shared-storage',
] as const

export const SANDBOX_STORAGE_PREFIX = 'hpc4-hub:sandbox'

export const CLUSTER_SANDBOX_STARTERS: readonly string[] = [
  'sinfo',
  'spack find -p',
  'module show cuda/12.8',
  'df -h && quota -s',
  'srun -p gpu-a30 -G 1 --pty /bin/bash',
  'module load gcc/13.2 && srun -p cpu -c 4 gemm_bench -k simd128 --n 256',
  'sbatch examples/gpu_probe.sbatch',
  'sacct',
]

/**
 * Splits a shell command line on unquoted `;`, `&&`, `||`, `|`, and `&`,
 * tokenizes each simple command, and strips leading `env` / `KEY=VALUE` prefixes.
 */
export function parseInvokedCommands(commandLine: string): string[][] {
  const segments: string[][] = []
  let current: string[] = []
  let token = ''
  let quote: "'" | '"' | null = null
  let escaped = false
  let tokenStarted = false

  const pushToken = () => {
    if (tokenStarted) {
      current.push(token)
      token = ''
      tokenStarted = false
    }
  }
  const pushSegment = () => {
    pushToken()
    let idx = 0
    if (current[idx] === 'env') idx++
    while (idx < current.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(current[idx]!)) {
      idx++
    }
    if (idx < current.length) segments.push(current.slice(idx))
    current = []
  }

  for (let i = 0; i < commandLine.length; i++) {
    const ch = commandLine[i]!
    if (escaped) {
      token += ch
      tokenStarted = true
      escaped = false
      continue
    }
    if (ch === '\\' && quote !== "'") {
      escaped = true
      tokenStarted = true
      continue
    }
    if (quote) {
      if (ch === quote) quote = null
      else token += ch
      tokenStarted = true
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      tokenStarted = true
      continue
    }
    if (/\s/.test(ch)) {
      pushToken()
      continue
    }
    if (ch === ';') {
      pushSegment()
      continue
    }
    if (ch === '|' || ch === '&') {
      if (commandLine[i + 1] === ch) i++
      pushSegment()
      continue
    }
    token += ch
    tokenStarted = true
  }
  pushSegment()
  return segments
}

export const STARTER_ONBOARDING_SCRIPT = `#!/bin/bash
#SBATCH --job-name=a30-onboard
#SBATCH --partition=cpu
#SBATCH --nodes=1
#SBATCH --cpus-per-task=4
#SBATCH --gpus-per-node=0
#SBATCH --time=00:05:00
#SBATCH --output=/home/cadet/onboarding/slurm-%j.out

# Zero-Permit Cluster Onboarding: Login Node -> GPU Batch Run
# Fix three issues before submitting with "sbatch first_a30.sbatch":
#   1. Target partition "gpu-a30" with 1 GPU (--gpus-per-node=1)
#   2. Route Slurm stdout to /scratch/cadet/onboarding/slurm-%j.out
#   3. Load cuda/12.8 inside this batch shell (sbatch starts a clean shell!)

REPORT="/scratch/cadet/onboarding/a30_report.txt"
echo "job_id=\${SLURM_JOB_ID:-none} host=$(hostname)" > "$REPORT"
nvidia-smi -L >> "$REPORT"
vec_bench --n 4096 >> "$REPORT"
`

export const clusterOnboardingMission: MissionSpec = {
  id: 'cluster-onboarding',
  eyebrow: 'Zero-Permit Sandbox · Slurm + Lmod + /scratch',
  title: 'Cluster Onboarding: Login Node to GPU Batch Run',
  summary:
    'Survey HPC4 partitions from login01, test an interactive GPU shell with srun, stage /scratch output directories, and submit a verified A30 batch job.',
  objective:
    'Inspect partitions and modules on login01, test an A30 GPU allocation via srun, prepare /scratch/cadet/onboarding, and fix ~/onboarding/first_a30.sbatch so sbatch completes on gpu-a30 with cuda/12.8 and writes /scratch/cadet/onboarding/a30_report.txt.',
  initialCwd: '/home/cadet/onboarding',
  editableFile: {
    path: '/home/cadet/onboarding/first_a30.sbatch',
    label: '~/onboarding/first_a30.sbatch',
    initialContent: STARTER_ONBOARDING_SCRIPT,
  },
  seedFiles: {
    '/home/cadet/onboarding/README.txt': [
      'HPC4 Zero-Permit Onboarding Brief',
      '=================================',
      '',
      'You are signed into login01 (shared entry node, 0 GPUs).',
      'Compute nodes gpu01 & gpu02 live in partition "gpu-a30" (4x NVIDIA A30 each).',
      '',
      'Checklist:',
      '  1. Survey partitions and Spack modules from login01 ("sinfo", "module avail").',
      '  2. Probe a compute GPU interactively ("srun -p gpu-a30 -G 1 nvidia-smi" or "--pty /bin/bash").',
      '  3. Create /scratch/cadet/onboarding so job logs and outputs stay off /home/cadet.',
      '  4. Fix first_a30.sbatch (--partition=gpu-a30, --gpus-per-node=1, /scratch output, module load cuda/12.8),',
      '     submit with "sbatch first_a30.sbatch", and verify /scratch/cadet/onboarding/a30_report.txt.',
      '',
    ].join('\n'),
  },
  starterCommands: [
    'sinfo',
    'module avail',
    'srun -p gpu-a30 -G 1 nvidia-smi',
    'mkdir -p /scratch/cadet/onboarding',
    'vim first_a30.sbatch',
    'sbatch first_a30.sbatch',
    'sacct',
  ],
  hints: [
    'Start on `login01` with `sinfo` and `module avail`. Running `nvidia-smi` directly on `login01` fails because the shared login node has 0 GPUs.',
    'Test a real compute allocation with `srun -p gpu-a30 -G 1 nvidia-smi` (or open an interactive node shell with `srun -p gpu-a30 -G 1 --pty /bin/bash`, run `nvidia-smi`, then `exit`).',
    'Create the parallel-storage output folder before submitting: `mkdir -p /scratch/cadet/onboarding`.',
    'Open `first_a30.sbatch` with `vim first_a30.sbatch` (or `nano first_a30.sbatch`), set `#SBATCH --partition=gpu-a30`, `#SBATCH --gpus-per-node=1`, `#SBATCH --output=/scratch/cadet/onboarding/slurm-%j.out`, and add `module load cuda/12.8` above `vec_bench` while keeping the `job_id=${SLURM_JOB_ID:-none}` report header intact (`sbatch` starts a clean shell on `gpu01`).',
  ],
  checkpoints: [
    {
      id: 'survey-cluster',
      label: 'Survey partitions & modules from login01',
      detail: 'Run `sinfo` and `module avail` on `login01` to inspect node families and available toolkits.',
    },
    {
      id: 'probe-srun-gpu',
      label: 'Probe an A30 compute node via srun',
      detail: 'Run `srun -p gpu-a30 -G 1 nvidia-smi` (or an interactive `srun ... --pty /bin/bash` session on `gpu-a30`).',
    },
    {
      id: 'prepare-scratch',
      label: 'Stage /scratch/cadet/onboarding directory',
      detail: 'Create `/scratch/cadet/onboarding` so batch logs and benchmark reports stay off `/home`.',
    },
    {
      id: 'verified-a30-batch',
      label: 'Complete first_a30.sbatch on gpu-a30 with cuda/12.8',
      detail: 'Submit `sbatch first_a30.sbatch` so that batch job writes `job_id=$SLURM_JOB_ID`, `NVIDIA A30`, and `cuda-12.8` output to `/scratch/cadet/onboarding/a30_report.txt`.',
    },
  ],
  async evaluate(state) {
    const isHelpFlag = (arg: string) => arg === '-h' || arg === '--help'
    const isPartitionSurvey = (argv: readonly string[]) =>
      !argv.some(isHelpFlag) &&
      (argv[0] === 'sinfo' ||
        (argv[0] === 'scontrol' &&
          argv[1] === 'show' &&
          ['partition', 'partitions', 'node', 'nodes'].includes(argv[2] ?? '')))
    const isModuleSurvey = (argv: readonly string[]) =>
      !argv.some(isHelpFlag) &&
      (argv[0] === 'module' || argv[0] === 'ml') &&
      ['avail', 'av', 'spider'].includes(argv[1] ?? '')

    const loginCommands = state.commands.filter(c => c.host === 'login01' && c.exitCode === 0)
    const sawPartitions = loginCommands.some(c =>
      parseInvokedCommands(c.command).some(isPartitionSurvey),
    )
    const sawModules = loginCommands.some(c =>
      parseInvokedCommands(c.command).some(isModuleSurvey),
    )
    const surveyed = sawPartitions && sawModules

    const srunProbed = state.jobs.some(
      job =>
        job.partition === 'gpu-a30' &&
        job.gpusPerNode >= 1 &&
        ((job.stdoutPath === '(interactive pty)' && (job.state === 'R' || job.state === 'CD')) ||
          (job.stdoutPath === '(srun)' && job.state === 'CD' && job.exitCode === 0)),
    )

    const scratchReady = await state.isDirectory('/scratch/cadet/onboarding')

    const report = (await state.readFile('/scratch/cadet/onboarding/a30_report.txt')) ?? ''
    const reportHeader = /\bjob_id=(\d+)\s+host=(gpu0[12])\b/.exec(report)
    const reportJobId = reportHeader ? Number.parseInt(reportHeader[1]!, 10) : null
    const reportHost = reportHeader?.[2] ?? null

    const verifiedBatch =
      reportJobId !== null &&
      reportHost !== null &&
      report.includes('NVIDIA A30') &&
      new RegExp(`4096,${reportHost},NVIDIA_A30,cuda-12\\.8,`).test(report) &&
      state.jobs.some(
        job =>
          job.id === reportJobId &&
          job.nodelist === reportHost &&
          job.state === 'CD' &&
          job.exitCode === 0 &&
          job.partition === 'gpu-a30' &&
          job.gpusPerNode >= 1 &&
          job.stdoutPath !== '(srun)' &&
          job.stdoutPath !== '(interactive pty)' &&
          job.stdoutPath.startsWith('/scratch/cadet/onboarding/') &&
          (job.loadedModulesAtFinish ?? []).includes('cuda/12.8'),
      )

    const statuses = [
      { ...this.checkpoints[0]!, passed: surveyed },
      { ...this.checkpoints[1]!, passed: srunProbed },
      { ...this.checkpoints[2]!, passed: scratchReady },
      { ...this.checkpoints[3]!, passed: verifiedBatch },
    ]
    const passedCount = statuses.filter(s => s.passed).length
    const completed = passedCount === statuses.length

    return {
      completed,
      checkpoints: statuses,
      summary: completed
        ? 'Onboarding complete! You surveyed login01, tested srun on gpu-a30, staged /scratch/cadet/onboarding, and verified an A30 batch run with cuda/12.8.'
        : `${passedCount} / ${statuses.length} checkpoints complete`,
    }
  },
}

export function clearClusterSandboxStorage(
  storage: { removeItem?(key: string): void; setItem?(key: string, value: string): void } | undefined,
): void {
  if (!storage) return
  for (const key of [
    `${SANDBOX_STORAGE_PREFIX}:playground-files`,
    `${SANDBOX_STORAGE_PREFIX}:draft:${clusterOnboardingMission.id}`,
    `${SANDBOX_STORAGE_PREFIX}:asc-hpc:playground-files`,
    `${SANDBOX_STORAGE_PREFIX}:asc-hpc:draft:asc-hpc-onboarding`,
    `${SANDBOX_STORAGE_PREFIX}:target`,
  ]) {
    try {
      if (storage.removeItem) storage.removeItem(key)
      else storage.setItem?.(key, '')
    } catch {
      // Ignore storage errors in private/restricted browsing contexts.
    }
  }
}
