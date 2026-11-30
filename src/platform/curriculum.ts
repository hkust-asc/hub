import type { LessonId } from '../catalog.ts'

// A mission can rehearse a skill used in several scenarios without owning those lessons.
export const missionLessons: Record<number, readonly LessonId[]> = {
  1: ['linux-fs'],
  2: ['linux-fs'],
  3: ['streams'],
  4: ['module-load'],
  5: ['cache-lines'],
  6: ['cache-lines'],
}

export interface FieldQuest {
  id: string
  title: string
  detail: string
  example: string
  anchor: string
  href?: string
  linkLabel?: string
}

export type SandboxPracticeId =
  | 'cluster-onboarding'
  | 'ws26-cluster-rescue'
  | 'asc02-numa-roofline'
  | 'kernel-roofline'

export type WorkshopTrackId = 'hpc4-workshop' | 'asc27'

export interface WorkshopWeek {
  id: string
  eyebrow: string
  track: WorkshopTrackId
  title: string
  description: string
  source: string
  lessons: LessonId[]
  missions: number[]
  sandboxMissions?: readonly SandboxPracticeId[]
  concepts: string[]
  quests: FieldQuest[]
  fieldHeading?: string
  fieldLead?: {
    before: string
    linkText: string
    after: string
  }
  preflight?: {
    label: string
    links: readonly { route: string; label: string }[]
  }
  aiTip?: {
    summary: string
    body: string
    command: string
  }
}

export interface PracticeGroup {
  id: string
  eyebrow: string
  title: string
  subtitle: string
  weekId?: string
  tone: 'blue' | 'green' | 'amber' | 'slate'
  missions: readonly number[]
  sandboxMissions?: readonly SandboxPracticeId[]
}

export const practiceGroups: readonly PracticeGroup[] = [
  {
    id: 'week-1',
    eyebrow: 'Week 01',
    title: 'Linux basics & remote shell',
    subtitle: 'Filesystem paths, permissions, standard streams, and PATH lookup.',
    weekId: 'asc01',
    tone: 'green',
    missions: [1, 2, 3, 4],
  },
  {
    id: 'ws26-02-cluster',
    eyebrow: 'Week 02',
    title: 'Slurm, software stack & storage hygiene',
    subtitle: 'Trace Spack prefixes into Lmod, isolate 1 GPU per Slurm rank, and rescue an AI-drafted multi-GPU script from /home inode exhaustion.',
    weekId: 'ws26-02-cluster',
    tone: 'green',
    missions: [],
    sandboxMissions: ['cluster-onboarding', 'ws26-cluster-rescue'],
  },
  {
    id: 'asc27-first-principles',
    eyebrow: 'ASC01',
    title: 'Hardware telemetry & benchmark verification',
    subtitle: 'Triage node contention, inspect CPU & cache bounds in Bash, verify unit-stride ikj speedups, and audit AI benchmark commands.',
    weekId: 'asc27-first-principles',
    tone: 'amber',
    missions: [5, 6],
  },
  {
    id: 'asc27-memory-numa',
    eyebrow: 'ASC02',
    title: 'Dual-socket NUMA, First-Touch & Roofline',
    subtitle: 'Lift DRAM slope B via dual-socket First-Touch + numactl, then push operational intensity I past Ridge Point I* with 48 KiB L1d tiling, Wasm SIMD128, and WebGPU.',
    weekId: 'asc27-memory-numa',
    tone: 'amber',
    missions: [],
    sandboxMissions: ['asc02-numa-roofline', 'kernel-roofline'],
  },
]

export const weeks: readonly WorkshopWeek[] = [
  {
    id: 'asc01',
    eyebrow: 'Week 01',
    track: 'hpc4-workshop',
    title: 'Week 01: Linux basics & Git',
    description: 'Trace a path, separate output, and leave a job running after disconnecting. Then use those skills on the class training server.',
    source: 'https://github.com/hkust-asc/ws26-01-linux-git',
    lessons: ['linux-fs', 'streams', 'ssh-tmux'], missions: [1, 2, 3, 4],
    concepts: ['filesystem', 'paths', 'standard-streams', 'bashrc', 'login-nodes'],
    quests: [
      { id: 'connect', title: 'Connect and explore', anchor: 'quest-1-connect-and-explore',
        detail: 'Use the class account and verify the host fingerprint against the brief. Work in your home directory and use ranger to explore the quest files.',
        example: 'mkdir -p ~/workspace' },
      { id: 'collect', title: 'Redirect output and use tmux', anchor: 'quest-2-redirect-output-and-use-tmux',
        detail: 'Collect the sensor result and diagnostics separately. Run the long simulation inside tmux, detach, reattach, then inspect its result.',
        example: 'tmux attach -t sim' },
      { id: 'submit', title: 'Submit a profile', anchor: 'quest-3-submit-a-profile',
        detail: 'Create your own submission branch and folder. Check git status before committing, then open a profile PR following the workshop rules. Do not include a student ID or legal full name.',
        example: 'git status' },
      { id: 'report', title: 'Bonus: report a bug', anchor: 'quest-4-bonus-bug-report',
        detail: 'Inspect the supplied matrix multiplication exercise. Describe the bug and proposed fix in an issue; do not push a fix to main.',
        example: 'less quests/matmul_buggy.c' },
    ],
  },
  {
    id: 'ws26-02-cluster',
    eyebrow: 'Week 02',
    track: 'hpc4-workshop',
    title: 'Week 02: Slurm, Software Stack & Storage Hygiene',
    description: 'Follow a batch job from login01 onto multi-GPU compute nodes, trace Spack installation trees through Lmod environment modules, and separate parallel /scratch checkpoint streams from backed-up /home.',
    source: 'https://hkust-hpc-docs.readthedocs.io/latest/',
    lessons: ['first-job', 'module-load', 'scratch-io'],
    missions: [],
    sandboxMissions: ['cluster-onboarding', 'ws26-cluster-rescue'],
    concepts: ['slurm', 'spack', 'lmod', 'shared-storage', 'login-nodes', 'audit'],
    fieldHeading: 'On HPC4 login01 & GPU batch partitions',
    fieldLead: {
      before: 'Consult the ',
      linkText: 'HPC4 user guide',
      after: ' for live partition policies, module names, and storage retention rules. Students awaiting HPC4 account permits can run every check below in the Week 02 browser labs.',
    },
    aiTip: {
      summary: 'AI-assisted Slurm scripts: audit GPU task binding, batch Lmod setup & /home inode caps',
      body: 'LLMs routinely omit module load inside clean batch shells, pair --ntasks=4 with --gres=gpu:1 so all 4 ranks collide on GPU 0, and point per-step checkpoints at /home where file-count quotas trip EDQUOT. Always ground prompts with real outputs from sinfo -Nl, module show, df -h, and quota -s.',
      command: 'sinfo -Nl && spack find -p && df -h && quota -s',
    },
    quests: [
      {
        id: 'stack-trace',
        title: 'Trace Spack prefixes into Lmod modulefiles before scripting',
        anchor: 'software',
        href: 'https://hkust-hpc-docs.readthedocs.io/latest/',
        linkLabel: 'Open HPC4 software docs ↗',
        detail: 'Compare spack find -p and module show to see which /opt/spack prefix backs a module and which PATH or CUDA_HOME variables it mutates—then use module load (not spack load) inside #SBATCH scripts.',
        example: 'spack find -p && module show cuda/12.8',
      },
      {
        id: 'quota-preflight',
        title: 'Audit byte & inode quotas across /home and /scratch',
        anchor: 'storage',
        href: 'https://itso.hkust.edu.hk/services/academic-teaching-support/high-performance-computing/hpc4/fileandstorage',
        linkLabel: 'Check HPC4 storage policy ↗',
        detail: 'Inspect both byte capacity and file-count (inode) limits with df -h and quota -s. Stream checkpoints and .out logs to /scratch, and stage only compact verified summaries back to /home.',
        example: 'df -h && quota -s && mkdir -p /scratch/$USER/runs',
      },
      {
        id: 'multigpu-binding',
        title: 'Verify 1-rank-per-GPU binding and exit status with sbatch & sacct',
        anchor: 'slurm',
        href: 'https://slurm.schedmd.com/sbatch.html',
        linkLabel: 'Open Slurm sbatch manual ↗',
        detail: 'Pair --ntasks with --gpus-per-task=1 so each rank gets an isolated CUDA_VISIBLE_DEVICES slice instead of stacking onto GPU 0, then verify NTasks, AllocGPUS, and ExitCode 0:0 in sacct.',
        example: 'sbatch --partition=gpu-a30 --ntasks=4 --gpus-per-task=1 train_ddp.sbatch && sacct',
      },
    ],
  },
  {
    id: 'asc27-first-principles',
    eyebrow: 'ASC01',
    track: 'asc27',
    title: 'ASC01: ASC27 First-Principles Curriculum',
    description: 'Connect first-principles HPC physics to physical memory walls: see why 64-byte cache lines make inner-loop stride decisive, then trace how DDR5, dual-socket NUMA, PCIe, and GPU HBM2 stay separate.',
    source: 'https://hkust-asc.github.io/asc27-curriculum/',
    lessons: ['cache-lines', 'host-to-gpu'],
    missions: [5, 6],
    concepts: ['cache-locality', 'cpu-sockets', 'host-memory', 'numa-locality', 'pcie-bus', 'hardware', 'audit'],
    fieldHeading: 'Across the curriculum & Stage 1 kickoff',
    fieldLead: {
      before: 'Use the ',
      linkText: 'ASC27 curriculum site',
      after: ' for equations, interactive physics sliders, and weekly lab criteria. Every check below runs on any local Linux machine—no cluster account required yet.',
    },
    quests: [
      {
        id: 'layers',
        title: 'Place each curriculum layer on hardware boundaries',
        anchor: 'knowledge-graph',
        linkLabel: 'Open knowledge graph ↗',
        detail: 'Inspect the 5-layer graph (A1–E3) and check which bottlenecks happen inside L1–L3 cache, across dual CPU sockets, across PCIe into GPU HBM2, or over the 200G RoCE fabric.',
        example: 'lscpu && free -h',
      },
      {
        id: 'stage1-labs',
        title: 'Stage 1: time ijk vs. ikj cache-line walks and Roofline ceilings',
        anchor: 'cache',
        href: 'https://hkust-asc.github.io/asc27-curriculum/stage1-foundations.html#cache',
        linkLabel: 'Open Stage 1 labs ↗',
        detail: 'Compare column-stride (ijk) against row-stream (ikj) matrix loops and check operational intensity on the Stage 1 Roofline explorer ahead of the W01–W02 GEMM and stencil benchmarks.',
        example: 'gcc -O3 -std=c11 -o gemm_o3 gemm.c -lm',
      },
      {
        id: 'audit-run',
        title: 'Audit compiler flags and FP64 accuracy when benchmarking',
        anchor: 'roadmap',
        linkLabel: 'Check Stage 1 roadmap ↗',
        detail: 'Before trusting AI-generated C kernels or optimization flags, verify fast-math has not broken precision by checking max elementwise error against a naive FP64 reference.',
        example: './gemm_o3 --order ikj --verify-fp64',
      },
    ],
  },
  {
    id: 'asc27-memory-numa',
    eyebrow: 'ASC02',
    track: 'asc27',
    title: 'ASC02: Memory Wall, NUMA & Roofline',
    description: 'See why Core 0 initialization traps arrays on one socket and starves half of a 64-core server over UPI, then master both Roofline levers: lifting DRAM bandwidth B via First-Touch and pushing operational intensity I past Ridge Point I* via L1d cache blocking & SIMD128.',
    source: 'https://hkust-asc.github.io/asc27-curriculum/stage1-foundations.html',
    lessons: ['numa-first-touch', 'cache-tiling'],
    missions: [],
    sandboxMissions: ['asc02-numa-roofline', 'kernel-roofline'],
    concepts: ['numa-locality', 'cache-locality', 'host-memory', 'cpu-sockets', 'hardware', 'slurm'],
    fieldHeading: 'Across your laptop & dual-socket Stage 1 lab',
    fieldLead: {
      before: 'Follow the ',
      linkText: 'ASC27 Stage 1 foundations notes',
      after: ' for M02 latency/bandwidth equations and the M04 Roofline derivation. Laptop students without a dual-socket server can complete the 2-socket numactl + Roofline check directly in the ASC02 browser lab.',
    },
    preflight: {
      label: 'New to Slurm srun, sbatch, Lmod, or /scratch? Start with the Week 02 cluster foundation:',
      links: [
        { route: '#weeks/ws26-02-cluster', label: 'Week 02 · Slurm, Stack & /scratch' },
        { route: '#lesson/first-job', label: 'Learn · Job Walkthrough' },
        { route: '#practice/cluster-onboarding', label: 'Practice · Cluster Onboarding' },
        { route: '#asc-hpc', label: 'Explore · ASC V100 Cluster' },
      ],
    },
    aiTip: {
      summary: 'AI-assisted HPC workflow: pair prompts with lscpu, numactl -H, perf stat & Frobenius checks',
      body: 'LLMs routinely emit unpinned OpenMP scripts, serial Core 0 initializers, or unsafe fast-math flags. Paste real outputs from lscpu, numactl -H, and perf stat into your prompt so proposed edits target your node’s actual cache/NUMA topology, and verify every kernel rewrite against an FP64 reference (Frobenius relative error < 1e-12 for FP64, < 1e-5 for FP32).',
      command: 'lscpu && numactl -H && perf stat -e cycles,instructions,LLC-load-misses ./stencil 4096',
    },
    quests: [
      {
        id: 'llc-stencil',
        title: 'Profile a 2D 5-point stencil past LLC with perf stat',
        anchor: 'cache',
        linkLabel: 'Open M02 locality notes ↗',
        detail: 'Size a 4096×4096 FP64 Jacobi grid (~268 MB > L3 cache) and record cycles, instructions, cache-misses, and LLC-load-misses before tuning.',
        example: 'perf stat -e cycles,instructions,cache-references,cache-misses,LLC-load-misses ./stencil 4096',
      },
      {
        id: 'numa-distance',
        title: 'Compare local (--membind=0) vs. remote (--membind=1) NUMA bandwidth',
        anchor: 'numa',
        linkLabel: 'Open Stage 1 NUMA guide ↗',
        detail: 'Log numactl --hardware distances (10 vs. 21) on a dual-socket node (or the ASC02 browser lab) and time local vs. cross-socket UPI reads.',
        example: 'numactl --cpunodebind=0 --membind=1 ./stencil 4096',
      },
      {
        id: 'roofline-plot',
        title: 'Measure STREAM Triad B and plot stencil (I, R) on the Roofline',
        anchor: 'roofline',
        linkLabel: 'Open M04 Roofline explorer ↗',
        detail: 'Fix parallel First-Touch initialization with OMP_PROC_BIND=close, measure 2-socket STREAM Triad GB/s, and verify R = B · I at I = 0.25 FLOP/B (< I*).',
        example: 'OMP_NUM_THREADS=64 OMP_PROC_BIND=close OMP_PLACES=cores ./stencil --n 4096 --init parallel',
      },
    ],
  },
]
