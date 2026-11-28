import type { MissionSpec } from '@malsuryc/sandbox'

export type ClusterSandboxRoute = 'sandbox' | 'cluster-onboarding'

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
  'module avail',
  'srun -p gpu-a30 -G 1 --pty /bin/bash',
  'vim examples/gpu_probe.sbatch',
  'sbatch examples/gpu_probe.sbatch',
  'sacct',
]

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
echo "host=$(hostname)" > "$REPORT"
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
    'sbatch first_a30.sbatch',
    'sacct',
  ],
  hints: [
    'Start on `login01` with `sinfo` and `module avail`. Running `nvidia-smi` directly on `login01` fails because the shared login node has 0 GPUs.',
    'Test a real compute allocation with `srun -p gpu-a30 -G 1 nvidia-smi` (or open an interactive node shell with `srun -p gpu-a30 -G 1 --pty /bin/bash`, run `nvidia-smi`, then `exit`).',
    'Create the parallel-storage output folder before submitting: `mkdir -p /scratch/cadet/onboarding`.',
    'In `first_a30.sbatch`, set `#SBATCH --partition=gpu-a30`, `#SBATCH --gpus-per-node=1`, `#SBATCH --output=/scratch/cadet/onboarding/slurm-%j.out`, and add `module load cuda/12.8` above `vec_bench` (`sbatch` starts a clean shell on `gpu01`).',
  ],
  checkpoints: [
    {
      id: 'survey-cluster',
      label: 'Survey partitions & modules from login01',
      detail: 'Run `sinfo` and `module avail` to inspect node families and available toolkits.',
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
      detail: 'Submit `sbatch first_a30.sbatch` and write verified NVIDIA A30 + `cuda-12.8` output to `/scratch/cadet/onboarding/a30_report.txt`.',
    },
  ],
  async evaluate(state) {
    const sawPartitions = state.commands.some(
      c => c.exitCode === 0 && /\b(sinfo|scontrol)\b/.test(c.command),
    )
    const sawModules = state.commands.some(
      c => c.exitCode === 0 && /\b(module|ml)\s+(avail|av|spider)\b/.test(c.command),
    )
    const surveyed = sawPartitions && sawModules

    const hasGpuFlag = (cmd: string) =>
      /(?:^|\s)(?:-G\s*[1-4]|--gpus(?:-per-node)?(?:=|\s+)[1-4]|--gres(?:=|\s+)gpu(?::[a-z0-9_-]+)?:[1-4])(?:\s|$)/i.test(cmd)
    const targetsCpuPartition = (cmd: string) =>
      /(?:^|\s)(?:-p\s*cpu|--partition(?:=|\s+)cpu)(?:\s|$)/.test(cmd)

    const srunProbed =
      state.jobs.some(
        job =>
          job.stdoutPath === '(interactive pty)' &&
          job.partition === 'gpu-a30' &&
          job.gpusPerNode >= 1,
      ) ||
      state.commands.some(
        c =>
          c.exitCode === 0 &&
          /\bsrun\b/.test(c.command) &&
          hasGpuFlag(c.command) &&
          !targetsCpuPartition(c.command),
      )

    const scratchReady = await state.isDirectory('/scratch/cadet/onboarding')

    const completedBatch = state.jobs.find(
      job =>
        job.state === 'CD' &&
        job.exitCode === 0 &&
        job.partition === 'gpu-a30' &&
        job.gpusPerNode >= 1 &&
        job.stdoutPath.startsWith('/scratch/cadet/onboarding/') &&
        (job.loadedModulesAtFinish ?? []).includes('cuda/12.8'),
    )

    const report = (await state.readFile('/scratch/cadet/onboarding/a30_report.txt')) ?? ''
    const hasValidReport =
      /host=gpu0[12]/.test(report) &&
      report.includes('NVIDIA A30') &&
      /4096,gpu0[12],NVIDIA_A30,cuda-12\.8,/.test(report)

    const statuses = [
      { ...this.checkpoints[0]!, passed: surveyed },
      { ...this.checkpoints[1]!, passed: srunProbed },
      { ...this.checkpoints[2]!, passed: scratchReady },
      { ...this.checkpoints[3]!, passed: Boolean(completedBatch) && hasValidReport },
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
  ]) {
    try {
      if (storage.removeItem) storage.removeItem(key)
      else storage.setItem?.(key, '')
    } catch {
      // Ignore storage errors in private/restricted browsing contexts.
    }
  }
}
