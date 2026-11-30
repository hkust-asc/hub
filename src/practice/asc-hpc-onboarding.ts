import {
  hpc4Profile,
  type ClusterProfile,
  type MissionSpec,
  type SandboxCommand,
} from '@malsuryc/sandbox'
import { parseInvokedCommands } from './cluster-onboarding-mission.ts'

export type OnboardingClusterTarget = 'hpc4' | 'asc-hpc'

export const ASC_HPC_SANDBOX_STARTERS: readonly string[] = [
  'sinfo',
  'ls -la /shared/datasets',
  'srun -p gpu --gres=gpu:v100_sxm2:1 nvidia-smi topo -m',
  'srun -p gpu --gres=gpu:v100_pcie:2 nvidia-smi',
  'vim examples/v100_probe.sbatch',
  'sbatch examples/v100_probe.sbatch',
  'sacct',
]

export const ascHpcSandboxProfile: ClusterProfile = {
  id: 'asc-hpc-sandbox',
  name: 'ASC V100 Teaching Cluster (asc-hpc · Measured Profile)',
  loginHost: 'slurm-head',
  user: 'asc01',
  homeDir: '/home/asc01',
  scratchDir: '/shared',
  mounts: [
    {
      path: '/home/asc01',
      label: '/home/asc01',
      quotaSummary: '458 GiB shared volume (~144 GiB free across 40 accounts)',
      retentionSummary: 'Keep scripts, Git repos, and compact job logs here (chmod 700 ~).',
    },
    {
      path: '/shared',
      label: '/shared',
      quotaSummary: 'Shared class datasets & model caches (1 copy for 40 accounts)',
      retentionSummary: 'Read shared inputs in-place from /shared/datasets instead of copying to /home.',
    },
    {
      path: '/opt/spack',
      label: '/opt/spack',
      quotaSummary: 'Read-only shared CUDA & compiler toolkits',
      retentionSummary: 'Pre-built GCC, OpenMPI, and CUDA 12.8 toolkits.',
    },
  ],
  nodes: [
    {
      name: 'slurm-head',
      role: 'login',
      cpuModel: 'AMD Ryzen Threadripper 1950X 16-Core Processor',
      sockets: 1,
      coresPerSocket: 4,
      memoryMiB: 4096,
      caches: {
        l1d: '32 KiB (per core)',
        l1i: '64 KiB (per core)',
        l2: '512 KiB (per core)',
        l3: '32 MiB (shared MCM)',
      },
      state: 'idle',
    },
    {
      name: 'slurm-cn02',
      role: 'compute',
      partition: 'gpu',
      cpuModel: 'AMD Ryzen Threadripper 1950X 16-Core Processor',
      sockets: 2,
      coresPerSocket: 6,
      memoryMiB: 23500,
      caches: {
        l1d: '32 KiB (per core)',
        l1i: '64 KiB (per core)',
        l2: '512 KiB (per core)',
        l3: '16 MiB (per Zeppelin die)',
      },
      gpu: { model: 'Tesla V100-SXM2-32GB', memoryMiB: 32768, count: 2 },
      state: 'idle',
    },
    {
      name: 'slurm-cn01',
      role: 'compute',
      partition: 'gpu',
      cpuModel: 'AMD Ryzen Threadripper 1950X 16-Core Processor',
      sockets: 2,
      coresPerSocket: 6,
      memoryMiB: 23500,
      caches: {
        l1d: '32 KiB (per core)',
        l1i: '64 KiB (per core)',
        l2: '512 KiB (per core)',
        l3: '16 MiB (per Zeppelin die)',
      },
      gpu: { model: 'Tesla V100-PCIE-32GB', memoryMiB: 32768, count: 2 },
      state: 'idle',
    },
  ],
  partitions: [
    {
      name: 'gpu',
      default: true,
      maxTimeMinutes: 120,
      nodes: ['slurm-cn02', 'slurm-cn01'],
      summary: '4× Tesla V100 32 GB (150 W cap · PHB PCIe) · 12 vCPU · 23.5 GiB RAM · MaxTime 2h',
    },
  ],
  modules: hpc4Profile.modules,
  initialProcesses: [
    { pid: 1042, user: 'asc01', cpu: 0.1, memoryMiB: 12, command: '-bash' },
    { pid: 1120, user: 'slurm', cpu: 0.2, memoryMiB: 28, command: 'slurmctld' },
  ],
}

export const ASC_HPC_PLAYGROUND_FILES: Readonly<Record<string, string>> = {
  '/home/asc01/README.txt': [
    'ASC-HPC Teaching Cluster Playground (Measured V100 Profile)',
    '===========================================================',
    '',
    'You are on slurm-head (4 vCPU, 4 GiB RAM, 0 GPUs).',
    'Compute nodes slurm-cn01 (2× V100-PCIE) & slurm-cn02 (2× V100-SXM2) sit in partition "gpu".',
    '',
    'Try exploring the measured asc-hpc topology:',
    '  sinfo                                                  # Inspect gpu partition (MaxTime 02:00:00)',
    '  ls -lh /shared/datasets                                # Check shared class datasets (~144 GiB pool free)',
    '  srun -p gpu --gres=gpu:v100_sxm2:2 nvidia-smi topo -m  # Verify PHB peer path on cn02!',
    '  srun -p gpu --gres=gpu:v100_sxm2:1 nvidia-smi nvlink -s # Confirm NVLink links are inactive on risers',
    '  sbatch examples/v100_probe.sbatch                      # Submit a non-interactive V100 batch burst',
    '',
  ].join('\n'),
  '/home/asc01/examples/v100_probe.sbatch': [
    '#!/bin/bash',
    '#SBATCH --job-name=v100-probe',
    '#SBATCH --partition=gpu',
    '#SBATCH --cpus-per-task=4',
    '#SBATCH --mem=8G',
    '#SBATCH --gres=gpu:v100_sxm2:1',
    '#SBATCH --time=00:10:00',
    '#SBATCH --output=/home/asc01/slurm-%j.out',
    '',
    'module load cuda/12.8',
    'echo "Host=$(hostname) GPUs=$CUDA_VISIBLE_DEVICES Data=/shared/datasets/w02_stencil.cfg"',
    'nvidia-smi -L',
    'nvidia-smi topo -m',
    'vec_bench --n 4096',
    '',
  ].join('\n'),
  '/shared/datasets/w02_stencil.cfg': 'grid_nx=4096\ngrid_ny=4096\ndtype=fp64\nshared_pool_free_gib=144\n',
}

export const ascHpcCustomCommands: readonly SandboxCommand[] = [
  {
    name: 'nvidia-smi',
    trusted: true,
    async execute(args, ctx) {
      const host = ctx.env.get('HOSTNAME') || 'slurm-head'
      if (host === 'slurm-head') {
        return {
          stdout: '',
          stderr: [
            "NVIDIA-SMI has failed because it couldn't communicate with the NVIDIA driver.",
            'Hint: slurm-head has 0 GPUs (4 vCPU / 4 GiB login & controller). Submit GPU work to partition "gpu" via sbatch or srun.',
            '',
          ].join('\n'),
          exitCode: 9,
        }
      }

      const isSxm2 = host === 'slurm-cn02'
      const sku = isSxm2 ? 'Tesla V100-SXM2-32GB' : 'Tesla V100-PCIE-32GB'
      const defaultTdp = isSxm2 ? '300W' : '250W'
      const maxSm = isSxm2 ? '1530 MHz' : '1380 MHz'
      const temp = isSxm2 ? '49C' : '32C'
      const visibleRaw = ctx.env.get('CUDA_VISIBLE_DEVICES')
      const visibleIndices =
        visibleRaw !== undefined && visibleRaw !== ''
          ? visibleRaw.split(',').map(s => Number.parseInt(s.trim(), 10)).filter(Number.isFinite)
          : []

      if (!visibleIndices.length) {
        return {
          stdout: '',
          stderr: `No GPU devices allocated on ${host} (CUDA_VISIBLE_DEVICES is empty). Add --gres=gpu:1 (or --gres=gpu:v100_sxm2:1).\n`,
          exitCode: 6,
        }
      }

      if (args[0] === 'topo' && args.includes('-m')) {
        const header =
          visibleIndices.length >= 2
            ? '\tGPU0\tGPU1\tCPU Affinity\tNUMA Affinity\nGPU0\t X \tPHB\t0-11\t\t0-1\nGPU1\tPHB\t X \t0-11\t\t0-1\n'
            : '\tGPU0\tCPU Affinity\tNUMA Affinity\nGPU0\t X \t0-11\t\t0-1\n'
        return {
          stdout: `${header}\nLegend:\n  X   = Self\n  PHB = Connection traversing PCIe as well as a PCIe Host Bridge (no active NVLink)\n`,
          stderr: '',
          exitCode: 0,
        }
      }

      if (args[0] === 'nvlink') {
        const out = visibleIndices
          .map(
            (physIdx, localIdx) =>
              `GPU ${localIdx}: ${sku} (UUID: GPU-${host}-0${physIdx})\nNVML: Unable to retrieve NVLink information as all links are inActive`,
          )
          .join('\n')
        return { stdout: `${out}\n`, stderr: '', exitCode: 0 }
      }

      if (args.includes('-L') || args.includes('--list-gpus')) {
        return {
          stdout: `${visibleIndices
            .map((physIdx, localIdx) => `GPU ${localIdx}: ${sku} (UUID: GPU-${host}-0${physIdx})`)
            .join('\n')}\n`,
          stderr: '',
          exitCode: 0,
        }
      }

      if (args.some(a => a.startsWith('--query-gpu='))) {
        const lines = visibleIndices.map((physIdx, localIdx) => {
          const width = isSxm2 ? '8' : physIdx === 0 ? '4' : '16'
          const bus = isSxm2 ? `00000000:4${physIdx + 1}:00.0` : `00000000:0${physIdx === 0 ? 'A' : 'B'}:00.0`
          return `${localIdx}, ${sku}, ${bus}, 3, ${width}, 32768 MiB, 150.00 W, ${defaultTdp}, ${maxSm}, 877 MHz, ${temp.replace('C', '')}`
        })
        return {
          stdout: `index, name, pci.bus_id, pcie.gen, pcie.width, memory.total, power.limit, power.default_limit, clocks.max.sm, clocks.max.mem, temperature.gpu\n${lines.join('\n')}\n`,
          stderr: '',
          exitCode: 0,
        }
      }

      const rows = visibleIndices.map((physIdx, localIdx) => {
        const bus = isSxm2 ? `00000000:4${physIdx + 1}:00.0` : `00000000:0${physIdx === 0 ? 'A' : 'B'}:00.0`
        return [
          `|   ${localIdx}  ${sku.padEnd(26)} On  |   ${bus} Off |                    0 |`,
          `| N/A   ${temp}    P0              41W / 150W |       0MiB / 32768MiB |      0%      Default |`,
          '+-----------------------------------------+------------------------+----------------------+',
        ].join('\n')
      })

      return {
        stdout: [
          '+-----------------------------------------------------------------------------------------+',
          '| NVIDIA-SMI 570.86.15              Driver Version: 570.86.15      CUDA Version: 12.8     |',
          '|-----------------------------------------+------------------------+----------------------+',
          '| GPU  Name                 Persistence-M | Bus-Id          Disp.A | Volatile Uncorr. ECC |',
          '| Fan  Temp   Perf          Pwr:Usage/Cap |           Memory-Usage | GPU-Util  Compute M. |',
          '|=========================================+========================+======================|',
          ...rows,
          '',
        ].join('\n'),
        stderr: '',
        exitCode: 0,
      }
    },
  },
]

export const STARTER_ASC_HPC_SCRIPT = `#!/bin/bash
#SBATCH --job-name=v100-onboard
#SBATCH --partition=gpu
#SBATCH --nodes=1
#SBATCH --cpus-per-task=4
#SBATCH --mem=8G
#SBATCH --gres=gpu:0
#SBATCH --time=02:00:00
#SBATCH --output=/home/asc01/onboarding/slurm-%j.out

# ASC-HPC Pre-Flight Onboarding: slurm-head -> 150W V100 Batch Burst
# Fix three issues before submitting with "sbatch first_v100.sbatch":
#   1. Request 1 V100 GPU (--gres=gpu:1 or --gres=gpu:v100_sxm2:1)
#   2. Trim walltime from 02:00:00 down to a short burst (--time=00:10:00)
#   3. Load cuda/12.8 and read DATA_CFG directly from /shared/datasets/w02_stencil.cfg

DATA_CFG="/home/asc01/onboarding/missing_local_copy.cfg"
REPORT="/home/asc01/onboarding/v100_report.txt"
echo "job_id=\${SLURM_JOB_ID:-none} host=$(hostname)" > "$REPORT"
grep "^grid_nx=" "$DATA_CFG" >> "$REPORT"
nvidia-smi -L >> "$REPORT"
vec_bench --n 4096 >> "$REPORT"
`

export const ascHpcOnboardingMission: MissionSpec = {
  id: 'asc-hpc-onboarding',
  eyebrow: 'ASC-HPC Pre-Flight · 4× V100 + /shared Hygiene',
  title: 'ASC-HPC Onboarding: slurm-head to V100 Batch Burst',
  summary:
    'Survey the 4-GPU asc-hpc partition on slurm-head, verify V100 peer topology via srun, inspect /shared/datasets without duplicating files into /home, and submit a short V100 sbatch burst.',
  objective:
    'Run sinfo and inspect /shared/datasets on slurm-head, probe a V100 GPU via srun, and fix ~/onboarding/first_v100.sbatch (--gres=gpu:1, --time=00:10:00, module load cuda/12.8, DATA_CFG=/shared/datasets/w02_stencil.cfg) so sbatch writes ~/onboarding/v100_report.txt.',
  initialCwd: '/home/asc01/onboarding',
  editableFile: {
    path: '/home/asc01/onboarding/first_v100.sbatch',
    label: '~/onboarding/first_v100.sbatch',
    initialContent: STARTER_ASC_HPC_SCRIPT,
  },
  seedFiles: {
    '/home/asc01/onboarding/README.txt': [
      'ASC-HPC V100 Pre-Flight Brief',
      '=============================',
      '',
      'You are on slurm-head (4 vCPU, 4 GiB RAM, 0 GPUs, shared by 40 class accounts).',
      'Partition "gpu" has slurm-cn01 (2× V100-PCIE) & slurm-cn02 (2× V100-SXM2, 150 W cap).',
      'Only ~144 GiB is free across /home and /shared—never duplicate /shared datasets into ~!',
      '',
      'Checklist:',
      '  1. Survey Slurm & shared inputs on slurm-head ("sinfo", "ls /shared/datasets").',
      '  2. Probe V100 topology via srun ("srun -p gpu --gres=gpu:1 nvidia-smi topo -m").',
      '  3. Fix first_v100.sbatch (--gres=gpu:1, --time=00:10:00, module load cuda/12.8,',
      '     DATA_CFG="/shared/datasets/w02_stencil.cfg") and submit via "sbatch first_v100.sbatch".',
      '',
    ].join('\n'),
    '/shared/datasets/w02_stencil.cfg':
      'grid_nx=4096\ngrid_ny=4096\ndtype=fp64\nshared_pool_free_gib=144\n',
  },
  starterCommands: [
    'sinfo',
    'ls -la /shared/datasets',
    'srun -p gpu --gres=gpu:1 nvidia-smi topo -m',
    'vim first_v100.sbatch',
    'sbatch first_v100.sbatch',
    'sacct',
  ],
  hints: [
    'On `slurm-head`, run `sinfo` and `ls -la /shared/datasets` (running `nvidia-smi` directly on `slurm-head` fails because the 4-vCPU login node has 0 GPUs).',
    'Probe a V100 node and inspect its real interconnect with `srun -p gpu --gres=gpu:1 nvidia-smi topo -m` (or `--gres=gpu:v100_sxm2:2` to see `PHB` between both SXM2 riser cards!).',
    'Edit `first_v100.sbatch` via `vim first_v100.sbatch`: set `#SBATCH --gres=gpu:1` (or `gpu:v100_sxm2:1`), `#SBATCH --time=00:10:00` (<= 30 min burst), add `module load cuda/12.8`, and point `DATA_CFG="/shared/datasets/w02_stencil.cfg"` without copying the file into `/home/asc01`.',
  ],
  checkpoints: [
    {
      id: 'survey-asc-hpc',
      label: 'Survey gpu partition & /shared/datasets on slurm-head',
      detail: 'Run `sinfo` and `ls /shared/datasets` (or `cat /shared/datasets/w02_stencil.cfg`) from `slurm-head`.',
    },
    {
      id: 'probe-v100-srun',
      label: 'Probe a V100 compute node via srun',
      detail: 'Run `srun -p gpu --gres=gpu:1 nvidia-smi topo -m` (or `nvidia-smi`) on `slurm-cn01` / `slurm-cn02`.',
    },
    {
      id: 'shared-hygiene',
      label: 'Keep /shared dataset in-place (zero /home duplication)',
      detail: 'Read `/shared/datasets/w02_stencil.cfg` directly without copying its dataset contents into `/home/asc01`.',
    },
    {
      id: 'verified-v100-batch',
      label: 'Complete short V100 sbatch burst (<= 30m) with cuda/12.8',
      detail: 'Submit `sbatch first_v100.sbatch` with `--gres=gpu:1`, `--time` <= 30m, `cuda/12.8`, and `DATA_CFG=/shared/datasets/w02_stencil.cfg`.',
    },
  ],
  async evaluate(state) {
    const isHelp = (a: string) => a === '-h' || a === '--help'
    const headCmds = state.commands.filter(c => c.host === 'slurm-head' && c.exitCode === 0)
    const sawSinfo = headCmds.some(c =>
      parseInvokedCommands(c.command).some(
        argv =>
          !argv.some(isHelp) &&
          (argv[0] === 'sinfo' || (argv[0] === 'scontrol' && argv[1] === 'show')),
      ),
    )
    const sawShared = headCmds.some(c =>
      parseInvokedCommands(c.command).some(
        argv =>
          ['ls', 'cat', 'head', 'stat', 'find'].includes(argv[0] ?? '') &&
          argv.some(tok => tok.startsWith('/shared')),
      ),
    )
    const surveyed = sawSinfo && sawShared

    const srunProbed = state.jobs.some(
      job =>
        job.partition === 'gpu' &&
        job.gpusPerNode >= 1 &&
        ((job.stdoutPath === '(interactive pty)' && (job.state === 'R' || job.state === 'CD')) ||
          (job.stdoutPath === '(srun)' && job.state === 'CD' && job.exitCode === 0)),
    )

    const sharedDatasetRaw = ((await state.readFile('/shared/datasets/w02_stencil.cfg')) ?? '').trim()
    const homeEntries = await state.listTree('/home/asc01')
    let duplicatedDataset = false
    for (const entry of homeEntries) {
      if (entry.kind !== 'file') continue
      const content = ((await state.readFile(entry.path)) ?? '').trim()
      if (
        (sharedDatasetRaw.length > 0 && content === sharedDatasetRaw) ||
        (content.includes('grid_nx=4096') &&
          content.includes('grid_ny=4096') &&
          content.includes('shared_pool_free_gib=144'))
      ) {
        duplicatedDataset = true
        break
      }
    }
    const scriptText = (await state.readFile('/home/asc01/onboarding/first_v100.sbatch')) ?? ''
    const referencesSharedInPlace =
      scriptText.includes('/shared/datasets/w02_stencil.cfg') && !duplicatedDataset

    const parseTimeMinutes = (raw: string): number => {
      const parts = raw.trim().split(':').map(n => Number.parseInt(n, 10))
      if (parts.some(n => !Number.isFinite(n))) return 999
      if (parts.length === 3) return parts[0]! * 60 + parts[1]! + parts[2]! / 60
      if (parts.length === 2) return parts[0]! + parts[1]! / 60
      return parts[0] ?? 999
    }

    const report = (await state.readFile('/home/asc01/onboarding/v100_report.txt')) ?? ''
    const reportHeader = /\bjob_id=(\d+)\s+host=(slurm-cn0[12])\b/.exec(report)
    const reportJobId = reportHeader ? Number.parseInt(reportHeader[1]!, 10) : null
    const reportHost = reportHeader?.[2] ?? null

    const verifiedBatch =
      !duplicatedDataset &&
      reportJobId !== null &&
      reportHost !== null &&
      report.includes('grid_nx=4096') &&
      report.includes('Tesla V100') &&
      new RegExp(`4096,${reportHost},Tesla_V100.*cuda-12\\.8,`).test(report) &&
      state.jobs.some(
        job =>
          job.id === reportJobId &&
          job.nodelist === reportHost &&
          job.state === 'CD' &&
          job.exitCode === 0 &&
          job.partition === 'gpu' &&
          job.gpusPerNode >= 1 &&
          parseTimeMinutes(job.timeLimit) <= 30 &&
          job.stdoutPath !== '(srun)' &&
          job.stdoutPath !== '(interactive pty)' &&
          (job.loadedModulesAtFinish ?? []).includes('cuda/12.8'),
      )

    const checkpoints = [
      { ...this.checkpoints[0]!, passed: surveyed },
      { ...this.checkpoints[1]!, passed: srunProbed },
      { ...this.checkpoints[2]!, passed: referencesSharedInPlace },
      { ...this.checkpoints[3]!, passed: verifiedBatch },
    ]
    const passedCount = checkpoints.filter(c => c.passed).length
    const completed = passedCount === checkpoints.length

    return {
      completed,
      checkpoints,
      summary: completed
        ? `Completed on ${reportHost}! Short V100 batch burst ran with cuda/12.8 and read /shared/datasets in-place.`
        : `${passedCount} / ${checkpoints.length} checkpoints complete — survey sinfo + /shared, probe a V100 via srun, and submit a <=30m sbatch burst.`,
    }
  },
}
