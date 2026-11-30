import type { Tone } from './glyphs'
import type { AscHpcTopicId, ClusterTopicId, SceneId, TopicId } from './model'
import { missionLessons, weeks } from './platform/curriculum.ts'
import { codex } from './platform/codex.ts'
import { getResourcePage, resourcePageTitle, resourcesRoute } from './platform/resource-catalog.ts'

export type CategoryId = 'nodes' | 'interconnect' | 'software' | 'linux' | 'gpu-scaling'
export type LessonId =
  | 'host-to-gpu'
  | 'ssh-tmux'
  | 'streams'
  | 'linux-fs'
  | 'first-job'
  | 'module-load'
  | 'scratch-io'
  | 'cache-lines'
  | 'numa-first-touch'
  | 'cache-tiling'
  | 'multi-gpu'
  | 'scaling'
export type EntryKind = 'scene' | 'subject' | 'scenario' | 'planned'
export type EvidenceBasis = 'published' | 'illustrative' | 'workshop'

export type EntryTarget =
  | { type: 'concept'; id: string }
  | { type: 'scene'; scene: SceneId; clusterTopic?: ClusterTopicId; nodeTopic?: TopicId; ascTopic?: AscHpcTopicId }
  | { type: 'lesson'; lesson: LessonId }
  | { type: 'planned' }

export interface CategoryDef {
  id: CategoryId
  index: string
  track: 'system' | 'workflow'
  name: string
  shortName: string
  tone: Tone
  glyph: string
  subtitle: string
  thesis: string
}

export interface EntryDef {
  id: string
  title: string
  shortTitle: string
  category: CategoryId
  kind: EntryKind
  tone: Tone
  glyph: string
  question: string
  summary: string
  formatLabel: string
  segments?: number
  evidenceBasis: EvidenceBasis
  evidenceLabel: string
  keywords: string
  target: EntryTarget
  related: readonly string[]
}

export interface TrailItem {
  route: string
  label: string
  glyph: string
  tone: Tone
}

import type { ClusterSandboxRoute } from './practice/cluster-onboarding-mission.ts'

export type ParsedRoute =
  | { view: 'learn' }
  | { view: 'practice'; mission?: number; sandbox?: ClusterSandboxRoute }
  | { view: 'weeks'; week?: string }
  | { view: 'resources'; detail?: string }
  | { view: 'concept'; id: string }
  | { view: 'atlas'; mode: 'all' | 'domains' }
  | { view: 'hub'; category: CategoryId }
  | { view: 'workbench'; scene: SceneId; clusterTopic?: ClusterTopicId; nodeTopic?: TopicId; ascTopic?: AscHpcTopicId }
  | { view: 'lesson'; lesson: LessonId; step?: number }

export const categories: readonly CategoryDef[] = [
  {
    id: 'nodes',
    index: '01',
    track: 'system',
    name: 'Cluster & Node Families',
    shortName: 'Cluster & Nodes',
    tone: 'blue',
    glyph: 'cat-nodes',
    subtitle: 'Login entry points, ASC V100 teaching nodes, and HPC4 CPU/GPU families',
    thesis: 'HPC4 is a collection of distinct node families rather than one giant shared-memory computer. Login nodes prepare work; scheduled compute nodes execute it under verified hardware profiles.',
  },
  {
    id: 'interconnect',
    index: '02',
    track: 'system',
    name: 'Memory, Bus & Storage',
    shortName: 'Memory, Bus & Storage',
    tone: 'green',
    glyph: 'cat-interconnect',
    subtitle: 'Host DDR5, NUMA locality, PCIe lanes, RoCE fabric, and shared mounts',
    thesis: 'Visibility and proximity are separate properties. Shared storage makes files visible across nodes without loading them into RAM, and intra-node paths depend on socket and PCIe locality.',
  },
  {
    id: 'software',
    index: '03',
    track: 'workflow',
    name: 'Software, Environment & Slurm',
    shortName: 'Software & Slurm',
    tone: 'amber',
    glyph: 'cat-software',
    subtitle: 'Building with Spack, selecting with Lmod, and scheduling batch jobs',
    thesis: 'Installing software, wiring a shell environment, and reserving compute resources are three distinct mechanisms. Neither Lmod nor Slurm sits as a physical hop in your application data path.',
  },
  {
    id: 'linux',
    index: '04',
    track: 'workflow',
    name: 'Linux & Remote Foundations',
    shortName: 'Linux & Remote',
    tone: 'green',
    glyph: 'cat-linux',
    subtitle: 'ASC Week 1 mechanisms underneath paths, streams, SSH, and tmux',
    thesis: 'Commands manipulate concrete OS state: a single mounted directory tree, numbered file-descriptor channels (stdout vs. stderr), and terminal lifetimes that tmux decouples from SSH.',
  },
  {
    id: 'gpu-scaling',
    index: '05',
    track: 'workflow',
    name: 'GPU Execution & Scaling',
    shortName: 'GPU & Scaling',
    tone: 'blue',
    glyph: 'cat-gpu',
    subtitle: 'Device HBM2, explicit host-to-GPU copies, affinity, and multi-GPU limits',
    thesis: 'Allocating GPUs grants permission to use separate processors and HBM pools—it never moves host buffers automatically or guarantees linear speedup as hardware count grows.',
  },
] as const

const architectureEntries: readonly EntryDef[] = [
  // 01. Cluster & Node Families
  {
    id: 'cluster-overview',
    title: 'Cluster overview',
    shortTitle: 'Cluster map',
    category: 'nodes',
    kind: 'scene',
    tone: 'slate',
    glyph: 'cluster',
    question: 'How do login nodes, compute node families, fabric, and storage fit together?',
    summary: 'System-level connectivity schematic separating access, compute families, and shared storage.',
    formatLabel: 'Interactive Scene · 10 subjects',
    segments: 4,
    evidenceBasis: 'published',
    evidenceLabel: 'Published node families · Schematic links',
    keywords: 'hpc4 cluster overview map rack families roce',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'a30' },
    related: ['asc-hpc', 'login-nodes', 'a30-node', 'first-job'],
  },
  {
    id: 'asc-hpc',
    title: 'ASC teaching cluster (V100)',
    shortTitle: 'ASC V100 cluster',
    category: 'nodes',
    kind: 'scene',
    tone: 'green',
    glyph: 'asc-hpc',
    question: 'How does the 4× V100 class cluster map onto HPC4 before production access?',
    summary: '3-node Slurm transfer profile contrasting slurm-head (no GPU), 2× V100-PCIE (cn01), 2× V100-SXM2 (cn02) at 150 W, and shared /home & /shared mounts.',
    formatLabel: 'Interactive Scene · 6 subjects',
    segments: 6,
    evidenceBasis: 'workshop',
    evidenceLabel: 'ASC teaching cluster · Measured specs',
    keywords: 'asc-hpc teaching cluster v100 pcie sxm2 nvlink volta sm_70 150w slurm-head slurm-cn01 slurm-cn02 shared gres',
    target: { type: 'scene', scene: 'asc-hpc', ascTopic: 'cn02' },
    related: ['multi-gpu', 'scaling', 'scratch-io', 'cluster-overview', 'a30-node'],
  },
  {
    id: 'login-nodes',
    title: 'Login nodes',
    shortTitle: 'Login nodes',
    category: 'nodes',
    kind: 'subject',
    tone: 'slate',
    glyph: 'login',
    question: 'Why shouldn’t heavy computation run where SSH lands?',
    summary: 'Shared entry point for editing, environment setup, and job submission—not batch execution.',
    formatLabel: 'Hardware Subject · Cluster scene',
    evidenceBasis: 'published',
    evidenceLabel: 'Published HPC4 access policy',
    keywords: 'ssh login node entry shell head',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'login' },
    related: ['asc-hpc', 'slurm', 'ssh-tmux', 'first-job'],
  },
  {
    id: 'cpu-nodes',
    title: 'CPU compute nodes',
    shortTitle: 'CPU nodes',
    category: 'nodes',
    kind: 'subject',
    tone: 'amber',
    glyph: 'cpu-nodes',
    question: 'How do Intel Xeon and AMD EPYC compute families differ on HPC4?',
    summary: 'Contrasts 128-core Intel (512 GB) and 256-core AMD (768 GB) node families.',
    formatLabel: 'Hardware Profile · Cluster scene',
    evidenceBasis: 'published',
    evidenceLabel: 'Published HPC4 specification',
    keywords: 'cpu compute nodes xeon epyc cores',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'cpu-nodes' },
    related: ['cpu-sockets', 'numa-locality', 'slurm'],
  },
  {
    id: 'a30-node',
    title: 'A30 GPU node cutaway',
    shortTitle: 'A30 cutaway',
    category: 'nodes',
    kind: 'scene',
    tone: 'blue',
    glyph: 'a30',
    question: 'What sits inside a 2-socket, 4-GPU HPC4 compute node?',
    summary: 'Explodable isometric cutaway of Xeon sockets, DDR5 banks, PCIe paths, and four A30 GPUs.',
    formatLabel: 'Interactive Cutaway · 7 parts',
    segments: 5,
    evidenceBasis: 'published',
    evidenceLabel: 'Published A30 counts · Illustrative wiring',
    keywords: 'a30 gpu node cutaway isometric motherboard',
    target: { type: 'scene', scene: 'a30', nodeTopic: 'gpu' },
    related: ['host-to-gpu', 'asc-hpc', 'numa-locality', 'rtx4090d-nodes'],
  },
  {
    id: 'cpu-sockets',
    title: 'CPU sockets',
    shortTitle: 'CPU sockets',
    category: 'nodes',
    kind: 'subject',
    tone: 'amber',
    glyph: 'cpu',
    question: 'What work stays on host CPUs during a GPU workload?',
    summary: 'Dual Xeon Gold 6448Y packages run host code, prepare RAM buffers, and launch kernels.',
    formatLabel: 'Hardware Subject · A30 cutaway',
    evidenceBasis: 'published',
    evidenceLabel: '2 × Xeon Gold 6448Y (Published)',
    keywords: 'cpu sockets xeon host processor cores',
    target: { type: 'scene', scene: 'a30', nodeTopic: 'cpu' },
    related: ['host-memory', 'numa-locality', 'host-to-gpu'],
  },
  {
    id: 'rtx4090d-nodes',
    title: 'RTX 4090D family',
    shortTitle: 'RTX 4090D',
    category: 'nodes',
    kind: 'subject',
    tone: 'blue',
    glyph: 'rtx4090d',
    question: 'Why doesn’t the 4-GPU A30 layout generalize to every GPU node?',
    summary: 'Contrasting 6-GPU GDDR6X node profile (24 GB per GPU, 512 GB DDR5 host memory).',
    formatLabel: 'Hardware Profile · Cluster scene',
    evidenceBasis: 'published',
    evidenceLabel: 'Published HPC4 specification',
    keywords: 'rtx 4090d 6 gpu family profile',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'rtx4090d' },
    related: ['a30-node', 'other-gpu-nodes'],
  },
  {
    id: 'other-gpu-nodes',
    title: 'L20 & RTX 5880 Ada',
    shortTitle: 'L20 / 5880',
    category: 'nodes',
    kind: 'subject',
    tone: 'blue',
    glyph: 'other-gpus',
    question: 'Which HPC4 families provide 48 GB per GPU?',
    summary: 'Overview of 4× L20 and 6× RTX 5880 Ada high-memory GPU node profiles.',
    formatLabel: 'Hardware Profile · Cluster scene',
    evidenceBasis: 'published',
    evidenceLabel: 'Published HPC4 specification',
    keywords: 'l20 rtx 5880 ada 48gb gpu',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'other-gpus' },
    related: ['rtx4090d-nodes', 'a30-node'],
  },
  {
    id: 'rtx4090d-cutaway-planned',
    title: 'RTX 4090D 6-GPU cutaway',
    shortTitle: '4090D scene',
    category: 'nodes',
    kind: 'planned',
    tone: 'blue',
    glyph: 'rtx4090d',
    question: 'How does 6-GPU PCIe topology compare against a 4-GPU A30 server?',
    summary: 'Contrasting second node cutaway planned in DIRECTION.md before extracting shared assets.',
    formatLabel: 'Planned Cutaway Scene',
    evidenceBasis: 'illustrative',
    evidenceLabel: 'Roadmap · Second node profile',
    keywords: 'planned rtx 4090d cutaway topology',
    target: { type: 'planned' },
    related: ['rtx4090d-nodes', 'a30-node'],
  },

  // 02. Memory, Bus & Storage
  {
    id: 'cache-locality',
    title: 'Cache lines & spatial locality',
    shortTitle: 'Cache locality',
    category: 'interconnect',
    kind: 'subject',
    tone: 'green',
    glyph: 'cache-lines',
    question: 'Why does inner-loop stride change runtime by 5–10× without changing FLOPs?',
    summary: '64-byte cache-line transfers reward contiguous row walks and penalize large-stride column jumps.',
    formatLabel: 'Concept Subject · Stage 1 physics',
    evidenceBasis: 'published',
    evidenceLabel: '64 B x86-64 cache line · Stage 1',
    keywords: 'cache line spatial temporal locality stride row-major ijk ikj gemm roofline l1d',
    target: { type: 'concept', id: 'cache-locality' },
    related: ['cache-lines', 'host-memory', 'cpu-sockets'],
  },
  {
    id: 'cache-lines',
    title: 'Cache lines & loop order',
    shortTitle: 'Cache lines',
    category: 'interconnect',
    kind: 'scenario',
    tone: 'green',
    glyph: 'cache-lines',
    question: 'Both ijk and ikj matrix loops execute the exact same 2N³ FLOPs—why does reordering two lines cut runtime by 5–10×?',
    summary: 'Contrasts stride-N column misses against unit-stride row streaming across 64-byte DDR5 cache lines, L1d, and SIMD FMA lanes.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'illustrative',
    evidenceLabel: '64 B line (8 × FP64) · Illustrative slice',
    keywords: 'cache lines loop order ijk ikj gemm stride l1 ddr5 roofline',
    target: { type: 'lesson', lesson: 'cache-lines' },
    related: ['cache-locality', 'numa-first-touch', 'host-memory', 'cpu-sockets'],
  },
  {
    id: 'numa-first-touch',
    title: 'First-touch & dual-socket NUMA',
    shortTitle: 'First-touch & NUMA',
    category: 'interconnect',
    kind: 'scenario',
    tone: 'amber',
    glyph: 'numa',
    question: 'Why does initializing an array on Core 0 starve half of a 64-core server even after OpenMP spawns 64 threads?',
    summary: 'Follows Linux first-touch page faults, cross-socket UPI contention, numactl remote vs. local probes, parallel init + OMP_PROC_BIND=close, and the 2.6× Roofline shift.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'illustrative',
    evidenceLabel: '2 × 32C Xeon DDR5 · Stage 1 M02/M04',
    keywords: 'numa first-touch page fault numactl omp_proc_bind upi socket affinity stencil stream roofline',
    target: { type: 'lesson', lesson: 'numa-first-touch' },
    related: ['numa-locality', 'cache-tiling', 'cache-lines', 'cpu-sockets', 'host-memory'],
  },
  {
    id: 'cache-tiling',
    title: 'Cache tiling & SIMD Roofline',
    shortTitle: 'Cache tiling & SIMD',
    category: 'interconnect',
    kind: 'scenario',
    tone: 'green',
    glyph: 'cache-tiling',
    question: 'Unit-stride ikj already uses full 64-byte cache lines—why does GEMM still stall on memory as N grows, and how does Tile B = 32 unlock SIMD peak?',
    summary: 'Follows unblocked ikj L1d capacity eviction, 24 KiB 32×32 submatrix blocking inside 48 KiB L1d, oversized B = 128 spill, crossing Ridge Point I*, and Wasm SIMD128 vector lanes.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'illustrative',
    evidenceLabel: '48 KiB L1d + SIMD128 · Stage 1 M02/M04',
    keywords: 'cache tiling blocking tile b=32 24 kib 48 kib l1d l2 spill gemm roofline ridge i* simd128 wasm fma',
    target: { type: 'lesson', lesson: 'cache-tiling' },
    related: ['cache-locality', 'numa-first-touch', 'cache-lines', 'cpu-sockets', 'host-memory'],
  },
  {
    id: 'host-memory',
    title: 'Host DDR5 memory',
    shortTitle: 'Host RAM',
    category: 'interconnect',
    kind: 'subject',
    tone: 'green',
    glyph: 'memory',
    question: 'Why can a GPU run out of memory when 500 GB of host RAM is free?',
    summary: '512 GB system RAM pool used by CPU processes, physically separate from GPU HBM2.',
    formatLabel: 'Hardware Subject · A30 cutaway',
    evidenceBasis: 'published',
    evidenceLabel: '512 GB DDR5 (Published)',
    keywords: 'host memory ram ddr5 dimm oom',
    target: { type: 'scene', scene: 'a30', nodeTopic: 'memory' },
    related: ['gpu-device', 'numa-locality', 'host-to-gpu'],
  },
  {
    id: 'pcie-bus',
    title: 'PCI Express path',
    shortTitle: 'PCI Express',
    category: 'interconnect',
    kind: 'subject',
    tone: 'blue',
    glyph: 'pcie',
    question: 'What link carries explicit host-to-device and device-to-host copies?',
    summary: 'Host-to-accelerator I/O interconnect traversed by explicit H2D and D2H transfers.',
    formatLabel: 'Interconnect Subject · A30 cutaway',
    evidenceBasis: 'illustrative',
    evidenceLabel: 'Illustrative PCIe lane route',
    keywords: 'pcie pci express bus h2d d2h copy',
    target: { type: 'scene', scene: 'a30', nodeTopic: 'pcie' },
    related: ['host-to-gpu', 'numa-locality', 'gpu-device'],
  },
  {
    id: 'numa-locality',
    title: 'NUMA & socket locality',
    shortTitle: 'NUMA locality',
    category: 'interconnect',
    kind: 'subject',
    tone: 'amber',
    glyph: 'numa',
    question: 'Why isn’t all host RAM equally close to GPU 0?',
    summary: 'Compares local socket memory paths against cross-socket traversals.',
    formatLabel: 'Concept Subject · Local vs. Remote',
    evidenceBasis: 'illustrative',
    evidenceLabel: 'Illustrative locality zones',
    keywords: 'numa locality socket affinity remote',
    target: { type: 'scene', scene: 'a30', nodeTopic: 'numa' },
    related: ['numa-first-touch', 'host-to-gpu', 'cpu-sockets', 'pcie-bus'],
  },
  {
    id: 'roce-fabric',
    title: '200 Gbps RoCE fabric',
    shortTitle: 'RoCE fabric',
    category: 'interconnect',
    kind: 'subject',
    tone: 'slate',
    glyph: 'fabric',
    question: 'How do compute nodes communicate across the cluster?',
    summary: 'Published 200 Gbps RDMA over Converged Ethernet internode connectivity and node NICs.',
    formatLabel: 'Hardware Subject · Cluster & Node',
    evidenceBasis: 'published',
    evidenceLabel: 'Published 200 Gbps RoCE rate',
    keywords: 'roce rdma network fabric nic ethernet mpi',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'fabric' },
    related: ['multi-gpu', 'cluster-overview', 'shared-storage', 'a30-node'],
  },
  {
    id: 'shared-storage',
    title: 'Shared storage policies',
    shortTitle: 'Shared storage',
    category: 'interconnect',
    kind: 'subject',
    tone: 'green',
    glyph: 'storage',
    question: 'How do /home, /project, and /scratch differ in backup and retention?',
    summary: 'Separates visibility across nodes from backup (/home only) and purge policies (/scratch).',
    formatLabel: 'Hardware Subject · Cluster scene',
    evidenceBasis: 'published',
    evidenceLabel: 'Published HPC4 storage policy',
    keywords: 'shared storage home project scratch backup lustre inode quota',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'storage' },
    related: ['scratch-io', 'linux-fs', 'first-job', 'roce-fabric'],
  },
  {
    id: 'scratch-io',
    title: 'Scratch vs. /home I/O behavior',
    shortTitle: 'Storage I/O',
    category: 'interconnect',
    kind: 'scenario',
    tone: 'green',
    glyph: 'storage',
    question: 'Why does checkpointing 1,000 small files to /home stall GPU jobs and fail with 58 GB free?',
    summary: 'Contrasts small-file metadata serialization and 50k-inode EDQUOT crashes on backed-up /home against all-flash SSD /scratch streaming and 1-file summary staging.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'illustrative',
    evidenceLabel: 'Published HPC4 all-flash /scratch policy · 50k vs. 2.0M sandbox quotas',
    keywords: 'scratch home io metadata inode edquot quota df checkpoint shards ssd nfs staging shared',
    target: { type: 'lesson', lesson: 'scratch-io' },
    related: ['shared-storage', 'asc-hpc', 'first-job', 'linux-fs', 'slurm'],
  },

  // 03. Software, Environment & Slurm
  {
    id: 'spack',
    title: 'Spack package manager',
    shortTitle: 'Spack',
    category: 'software',
    kind: 'subject',
    tone: 'amber',
    glyph: 'spack',
    question: 'How is building software different from loading it in a job?',
    summary: 'Resolves dependency graphs and produces installed trees; jobs reuse existing builds.',
    formatLabel: 'Software Subject · Cluster scene',
    evidenceBasis: 'published',
    evidenceLabel: 'HPC software stack model',
    keywords: 'spack build package compiler dependency',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'spack' },
    related: ['lmod', 'module-load', 'slurm', 'first-job'],
  },
  {
    id: 'lmod',
    title: 'Lmod environment modules',
    shortTitle: 'Lmod',
    category: 'software',
    kind: 'subject',
    tone: 'green',
    glyph: 'lmod',
    question: 'What does `module load` actually mutate?',
    summary: 'Updates shell variables such as PATH and library search paths to expose an installation.',
    formatLabel: 'Software Subject · Cluster scene',
    evidenceBasis: 'published',
    evidenceLabel: 'Shell environment mechanism',
    keywords: 'lmod module load path environment',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'lmod' },
    related: ['module-load', 'spack', 'slurm', 'first-job'],
  },
  {
    id: 'slurm',
    title: 'Slurm scheduler & allocation',
    shortTitle: 'Slurm',
    category: 'software',
    kind: 'subject',
    tone: 'slate',
    glyph: 'slurm',
    question: 'Does application data travel through Slurm when a job runs?',
    summary: 'Queues batch requests, grants CPU/GPU allocations, and launches processes on compute nodes.',
    formatLabel: 'Software Subject · Cluster & Node',
    evidenceBasis: 'published',
    evidenceLabel: 'Batch scheduling model',
    keywords: 'slurm sbatch srun allocation queue scheduler',
    target: { type: 'scene', scene: 'cluster', clusterTopic: 'slurm' },
    related: ['first-job', 'login-nodes', 'a30-node'],
  },
  {
    id: 'first-job',
    title: 'Job walkthrough',
    shortTitle: 'Job walkthrough',
    category: 'software',
    kind: 'scenario',
    tone: 'amber',
    glyph: 'first-job',
    question: 'Where does a submitted batch job actually execute and write output?',
    summary: 'Follows sbatch from login01 through Slurm queuing, Lmod setup on gpu01, and shared /scratch output.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'illustrative',
    evidenceLabel: 'HPC4 batch workflow · Schematic links',
    keywords: 'first job sbatch walkthrough login compute slurm lmod spack scratch storage',
    target: { type: 'lesson', lesson: 'first-job' },
    related: ['slurm', 'lmod', 'scratch-io', 'host-to-gpu', 'shared-storage'],
  },
  {
    id: 'module-load',
    title: 'Environment modules',
    shortTitle: 'module load',
    category: 'software',
    kind: 'scenario',
    tone: 'green',
    glyph: 'lmod',
    question: 'Why wasn’t the compiler found before `module load`, and what happens in sbatch?',
    summary: 'Follows PATH and CUDA_HOME across Lmod modulefiles, Spack prefixes, version switches, and Slurm batch shells.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'illustrative',
    evidenceLabel: 'Tier 2 Spack / Lmod stack · Illustrative paths',
    keywords: 'lmod module load avail switch purge path cuda_home spack batch environment',
    target: { type: 'lesson', lesson: 'module-load' },
    related: ['lmod', 'spack', 'first-job'],
  },
  {
    id: 'containers-planned',
    title: 'Containers & Apptainer',
    shortTitle: 'Apptainer',
    category: 'software',
    kind: 'planned',
    tone: 'slate',
    glyph: 'cat-software',
    question: 'How does an image bring user-space libraries while still binding host GPUs and mounts?',
    summary: 'Upcoming concept comparing user-space filesystem isolation with host driver/mount bindings.',
    formatLabel: 'Planned Concept & Scenario',
    evidenceBasis: 'illustrative',
    evidenceLabel: 'Roadmap · Software environments',
    keywords: 'planned apptainer singularity containers bind gpu',
    target: { type: 'planned' },
    related: ['lmod', 'linux-fs'],
  },

  // 04. Linux & Remote Foundations
  {
    id: 'linux-fs',
    title: 'Linux filesystem',
    shortTitle: 'Linux tree',
    category: 'linux',
    kind: 'scenario',
    tone: 'green',
    glyph: 'linux-fs',
    question: 'How do relative paths, dotfiles, and shared storage fit inside one `/` tree?',
    summary: 'Follows pwd, ls -a, relative vs. absolute resolution, and local vs. shared mount points.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'workshop',
    evidenceLabel: 'ASC Week 1 · Quest 1',
    keywords: 'linux filesystem pwd ls cd mount root tree scratch home',
    target: { type: 'lesson', lesson: 'linux-fs' },
    related: ['shared-storage', 'streams', 'ssh-tmux'],
  },
  {
    id: 'streams',
    title: 'Streams & redirection',
    shortTitle: 'stdout & stderr',
    category: 'linux',
    kind: 'scenario',
    tone: 'green',
    glyph: 'streams',
    question: 'Why do error messages still print on screen after `> passcode.txt`?',
    summary: 'Routes port 1 (stdout) and port 2 (stderr) through > and 2> with an explicit prediction step.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'workshop',
    evidenceLabel: 'ASC Week 1 · Quest 2',
    keywords: 'streams redirection stdout stderr 1> 2> noisy_sensor',
    target: { type: 'lesson', lesson: 'streams' },
    related: ['linux-fs', 'ssh-tmux'],
  },
  {
    id: 'ssh-tmux',
    title: 'SSH & tmux',
    shortTitle: 'SSH & tmux',
    category: 'linux',
    kind: 'scenario',
    tone: 'green',
    glyph: 'ssh-tmux',
    question: 'Why does a dropped SSH link stop a plain command, while tmux keeps it running?',
    summary: 'Contrasts losing a foreground SSH shell against detaching and reattaching a tmux session.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'workshop',
    evidenceLabel: 'ASC Week 1 · Quest 2',
    keywords: 'ssh tmux detach reattach disconnect session terminal',
    target: { type: 'lesson', lesson: 'ssh-tmux' },
    related: ['login-nodes', 'asc-hpc', 'streams', 'linux-fs'],
  },
  {
    id: 'pipes-planned',
    title: 'Pipes & command pipelines',
    shortTitle: 'Pipes |',
    category: 'linux',
    kind: 'planned',
    tone: 'green',
    glyph: 'streams',
    question: 'How does `|` wire one process’s port 1 directly into the next process’s stdin?',
    summary: 'Upcoming visual sequel to Streams showing streaming backpressure without temp files.',
    formatLabel: 'Planned Timed Scenario',
    evidenceBasis: 'workshop',
    evidenceLabel: 'Roadmap · Shell composition',
    keywords: 'planned pipes stdin grep awk pipeline',
    target: { type: 'planned' },
    related: ['streams', 'linux-fs'],
  },
  {
    id: 'processes-planned',
    title: 'Processes, signals & permissions',
    shortTitle: 'Signals & modes',
    category: 'linux',
    kind: 'planned',
    tone: 'slate',
    glyph: 'cat-linux',
    question: 'What happens underneath `chmod +x`, `SIGINT`, `SIGHUP`, and `SIGTERM`?',
    summary: 'Upcoming ASC foundation lesson connecting executable bits and OS lifecycle signals.',
    formatLabel: 'Planned Timed Scenario',
    evidenceBasis: 'workshop',
    evidenceLabel: 'Roadmap · Linux foundations',
    keywords: 'planned chmod permissions sigint sighup sigterm kill',
    target: { type: 'planned' },
    related: ['ssh-tmux', 'slurm'],
  },

  // 05. GPU Execution & Scaling
  {
    id: 'gpu-device',
    title: 'GPU & HBM2 memory',
    shortTitle: 'GPU & HBM2',
    category: 'gpu-scaling',
    kind: 'subject',
    tone: 'blue',
    glyph: 'gpu',
    question: 'What makes a GPU’s 24 GB HBM2 distinct from host system RAM?',
    summary: 'Parallel accelerator and dedicated device memory pool inside the A30 node cutaway.',
    formatLabel: 'Hardware Subject · A30 cutaway',
    evidenceBasis: 'published',
    evidenceLabel: '4 × A30 · 24 GB HBM2 (Published)',
    keywords: 'gpu hbm2 cuda device memory a30 v100 volta ampere',
    target: { type: 'scene', scene: 'a30', nodeTopic: 'gpu' },
    related: ['scaling', 'host-to-gpu', 'multi-gpu', 'host-memory', 'pcie-bus'],
  },
  {
    id: 'host-to-gpu',
    title: 'Host to GPU',
    shortTitle: 'Host to GPU',
    category: 'gpu-scaling',
    kind: 'scenario',
    tone: 'blue',
    glyph: 'host-to-gpu',
    question: 'Why doesn’t allocating a GPU automatically move your input or return the result?',
    summary: 'Follows Input and Result tokens across DDR5, PCIe, and GPU 0 with Local vs. Cross-socket comparison.',
    formatLabel: 'Guided Scenario · 6 steps',
    segments: 6,
    evidenceBasis: 'illustrative',
    evidenceLabel: 'Published A30 counts · Illustrative bus',
    keywords: 'host to gpu h2d d2h cuda copy local cross-socket numa',
    target: { type: 'lesson', lesson: 'host-to-gpu' },
    related: ['a30-node', 'multi-gpu', 'numa-locality', 'pcie-bus', 'first-job'],
  },
  {
    id: 'multi-gpu',
    title: 'Multi-GPU & MPI across nodes',
    shortTitle: 'Multi-GPU / MPI',
    category: 'gpu-scaling',
    kind: 'scenario',
    tone: 'blue',
    glyph: 'multi-gpu',
    question: 'What changes when ranks exchange gradients or halos across PHB PCIe links vs. 200G RoCE?',
    summary: 'Follows measured cn01 (×4/×16) vs. cn02 (×8 PHB) peer links, 1-rank-per-GPU binding, Ring All-Reduce 2(p−1)G/p, 200G RoCE hops, and stream overlap.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'published',
    evidenceLabel: 'Measured asc-hpc PHB + HPC4 200G RoCE',
    keywords: 'mpi nccl multi-gpu ddp halo allreduce roce phb topo -m nvlink p2p local_rank',
    target: { type: 'lesson', lesson: 'multi-gpu' },
    related: ['asc-hpc', 'roce-fabric', 'pcie-bus', 'host-to-gpu', 'scaling'],
  },
  {
    id: 'scaling',
    title: 'Power caps, precision & scaling limits',
    shortTitle: 'Scaling & 150W',
    category: 'gpu-scaling',
    kind: 'scenario',
    tone: 'amber',
    glyph: 'scaling',
    question: 'Why does a 150 W cap spare HBM2 streams while throttling GEMM, and why don’t 4× GPUs give 4× speedup?',
    summary: 'Connects measured 778 GB/s HBM2 & 7.84 TF FP64 at 150 W to Volta FP16 vs. Ampere BF16 porting, strong-scaling knees, and ASC GFLOP/W tuning.',
    formatLabel: 'Guided Scenario · 5 steps',
    segments: 5,
    evidenceBasis: 'published',
    evidenceLabel: 'Measured V100 @ 150W · ASC Stage 1–4',
    keywords: 'scaling amdahl gustafson roofline speedup overhead 150w power cap gflop/w volta sm_70 fp16 bf16 ampere',
    target: { type: 'lesson', lesson: 'scaling' },
    related: ['gpu-device', 'asc-hpc', 'multi-gpu', 'cache-tiling', 'host-to-gpu'],
  },
] as const

const newCards = Object.entries(codex).filter(([id]) => !architectureEntries.some(entry => entry.id === id))
export const entries: readonly EntryDef[] = [...architectureEntries, ...newCards.map(([id, card]): EntryDef => ({
  id, title: card.title, shortTitle: card.title, kind: 'subject', category: 'linux',
  glyph: ['standard-streams', 'grep', 'pipe'].includes(id) ? 'streams' : 'cat-linux', tone: 'green',
  question: card.takeaway, summary: card.definition, formatLabel: 'Concept card',
  evidenceBasis: 'workshop', evidenceLabel: 'ASC Linux X-Ray · Workshop',
  keywords: `${id} ${card.lookup}`, target: { type: 'concept', id }, related: [],
}))]

const categoryMap = new Map(categories.map(category => [category.id, category]))
const entryMap = new Map(entries.map(entry => [entry.id, entry]))
const validLessons = new Set<LessonId>([
  'host-to-gpu',
  'ssh-tmux',
  'streams',
  'linux-fs',
  'first-job',
  'module-load',
  'scratch-io',
  'cache-lines',
  'numa-first-touch',
  'cache-tiling',
  'multi-gpu',
  'scaling',
])

export function getCategory(id: CategoryId): CategoryDef {
  return categoryMap.get(id)!
}

export function isCategoryId(value: string | undefined): value is CategoryId {
  return Boolean(value && categoryMap.has(value as CategoryId))
}

export function isLessonId(value: string | undefined): value is LessonId {
  return Boolean(value && validLessons.has(value as LessonId))
}

export function getEntry(id: string): EntryDef | undefined {
  return entryMap.get(id)
}

export function entriesForCategory(category: CategoryId): EntryDef[] {
  return entries.filter(entry => entry.category === category)
}

export function filterEntries(options: {
  query?: string
  kind?: 'all' | 'scene' | 'subject' | 'scenario'
}): EntryDef[] {
  const normalized = (options.query ?? '').trim().toLowerCase()
  const kind = options.kind ?? 'all'
  return entries.filter(entry => {
    if (kind !== 'all') {
      if (kind === 'scenario' && entry.kind !== 'scenario' && !(entry.kind === 'planned' && entry.formatLabel.includes('Scenario'))) return false
      if (kind === 'scene' && entry.kind !== 'scene' && !(entry.kind === 'planned' && entry.formatLabel.includes('Cutaway'))) return false
      if (kind === 'subject' && entry.kind !== 'subject') return false
    }
    if (!normalized) return true
    const haystack = `${entry.title} ${entry.shortTitle} ${entry.question} ${entry.summary} ${entry.keywords} ${entry.evidenceLabel}`.toLowerCase()
    return normalized.split(/\s+/).every(term => haystack.includes(term))
  })
}

export function routeForTarget(target: EntryTarget): string | null {
  switch (target.type) {
    case 'concept':
      return `#atlas/concept/${target.id}`
    case 'planned':
      return null
    case 'lesson':
      return `#lesson/${target.lesson}`
    case 'scene':
      if (target.scene === 'a30') {
        return !target.nodeTopic || target.nodeTopic === 'gpu' ? '#a30' : `#a30/${target.nodeTopic}`
      }
      if (target.scene === 'asc-hpc') {
        return !target.ascTopic || target.ascTopic === 'cn02' ? '#asc-hpc' : `#asc-hpc/${target.ascTopic}`
      }

      return !target.clusterTopic || target.clusterTopic === 'a30' ? '#cluster' : `#cluster/${target.clusterTopic}`
  }
}

/** A subject has a permanent reference page, even if it also has an inspection target. */
export function routeForEntry(entry: EntryDef): string | null {
  return entry.kind === 'subject' ? `#atlas/concept/${entry.id}` : routeForTarget(entry.target)
}

export function normalizeLessonUrl(href: string): string | null {
  const url = new URL(href)
  const raw = url.searchParams.get('lesson')
  if (!raw) return null
  const mapped = raw === 'gpu-copy-sol'
    ? 'host-to-gpu'
    : raw === 'job-walkthrough'
      ? 'first-job'
      : raw === 'lmod'
        ? 'module-load'
        : raw
  if (!isLessonId(mapped)) return null
  url.searchParams.delete('lesson')
  url.hash = `#lesson/${mapped}`
  return url.toString()
}

export function parseRoute(hash: string): ParsedRoute {
  const cleaned = hash.replace(/^#/, '').trim()
  if (!cleaned || cleaned === 'atlas') return { view: 'atlas', mode: 'all' }
  const [head, tail, id] = cleaned.split('/')
  if (head === 'learn') return { view: 'learn' }
  if (head === 'sandbox') return { view: 'practice', sandbox: 'sandbox' }
  if (head === 'kernels') return { view: 'practice', sandbox: 'kernels' }
  if (head === 'practice') {
    if (
      tail === 'sandbox' ||
      tail === 'cluster-onboarding' ||
      tail === 'ws26-cluster-rescue' ||
      tail === 'asc02-numa-roofline' ||
      tail === 'kernels' ||
      tail === 'kernel-roofline'
    ) {
      return { view: 'practice', sandbox: tail }
    }
    if (tail === 'asc02-numa') {
      return { view: 'practice', sandbox: 'asc02-numa-roofline' }
    }
    return Object.hasOwn(missionLessons, tail)
      ? { view: 'practice', mission: Number(tail) }
      : { view: 'practice' }
  }
  if (head === 'weeks') return weeks.some(item => item.id === tail) ? { view: 'weeks', week: tail } : { view: 'weeks' }
  if (head === 'resources') {
    const page = tail && id === undefined ? getResourcePage(tail) : undefined
    return page ? { view: 'resources', detail: page.id } : { view: 'resources' }
  }
  if (head === 'atlas') {
    if (tail === 'concept' && getEntry(id)?.kind === 'subject') return { view: 'concept', id }
    if (tail === 'domains') return { view: 'atlas', mode: 'domains' }
    if (tail === 'all') return { view: 'atlas', mode: 'all' }
    if (isCategoryId(tail)) return { view: 'hub', category: tail }
    return { view: 'atlas', mode: 'all' }
  }
  if (head === 'lesson' && isLessonId(tail)) {
    const parsedStep = id && /^[1-9]\d*$/.test(id) ? Number(id) : undefined
    return parsedStep ? { view: 'lesson', lesson: tail, step: parsedStep } : { view: 'lesson', lesson: tail }
  }
  if (head === 'scenario') {
    if (tail === 'gpu-copy') return { view: 'lesson', lesson: 'host-to-gpu' }
    if (tail === 'first-job') return { view: 'lesson', lesson: 'first-job' }
  }
  if (head === 'a30') {
    return { view: 'workbench', scene: 'a30', nodeTopic: tail as TopicId | undefined }
  }
  if (head === 'asc-hpc') {
    return { view: 'workbench', scene: 'asc-hpc', ascTopic: tail as AscHpcTopicId | undefined }
  }
  if (head === 'cluster') {
    return { view: 'workbench', scene: 'cluster', clusterTopic: tail as ClusterTopicId | undefined }
  }
  return { view: 'atlas', mode: 'all' }
}

export function activeEntryForState(
  route: ParsedRoute,
  sceneState: { scene: SceneId; selected: TopicId; clusterSelected: ClusterTopicId; ascSelected?: AscHpcTopicId },
): EntryDef | undefined {
  if (route.view === 'lesson') return entryMap.get(route.lesson)
  if (route.view === 'concept') return entryMap.get(route.id)
  if (route.view !== 'workbench') return undefined
  if (sceneState.scene === 'a30') {
    const map: Record<TopicId, string> = {
      gpu: 'a30-node',
      cpu: 'cpu-sockets',
      memory: 'host-memory',
      pcie: 'pcie-bus',
      numa: 'numa-locality',
      nic: 'roce-fabric',
      slurm: 'slurm',
    }
    return entryMap.get(map[sceneState.selected])
  }
  if (sceneState.scene === 'asc-hpc') {
    const map: Record<AscHpcTopicId, string> = {
      cn02: 'asc-hpc',
      cn01: 'pcie-bus',
      head: 'login-nodes',
      'volta-power': 'gpu-device',
      storage: 'shared-storage',
      slurm: 'slurm',
    }
    return entryMap.get(map[sceneState.ascSelected ?? 'cn02'])
  }
  const map: Record<ClusterTopicId, string> = {
    a30: 'cluster-overview',
    login: 'login-nodes',
    'cpu-nodes': 'cpu-nodes',
    rtx4090d: 'rtx4090d-nodes',
    'other-gpus': 'other-gpu-nodes',
    fabric: 'roce-fabric',
    storage: 'shared-storage',
    slurm: 'slurm',
    lmod: 'lmod',
    spack: 'spack',
  }
  return entryMap.get(map[sceneState.clusterSelected])
}

export function trailSnapshotForCurrent(
  route: ParsedRoute,
  currentHash: string,
  sceneState: { scene: SceneId; selected: TopicId; clusterSelected: ClusterTopicId; ascSelected?: AscHpcTopicId },
): TrailItem {
  if (route.view === 'learn') return { route: '#learn', label: 'Learn', glyph: 'host-to-gpu', tone: 'blue' }
  if (route.view === 'practice') {
    if (route.sandbox === 'sandbox') {
      return { route: '#practice/sandbox', label: 'Cluster Sandbox', glyph: 'first-job', tone: 'blue' }
    }
    if (route.sandbox === 'cluster-onboarding') {
      return { route: '#practice/cluster-onboarding', label: 'Cluster Onboarding', glyph: 'first-job', tone: 'green' }
    }
    if (route.sandbox === 'ws26-cluster-rescue') {
      return { route: '#practice/ws26-cluster-rescue', label: 'Week 02 Cluster Rescue', glyph: 'first-job', tone: 'green' }
    }
    if (route.sandbox === 'asc02-numa-roofline') {
      return { route: '#practice/asc02-numa-roofline', label: 'ASC02 NUMA & Roofline', glyph: 'numa', tone: 'amber' }
    }
    if (route.sandbox === 'kernels') {
      return { route: '#practice/kernels', label: 'Kernel Arena', glyph: 'cache-lines', tone: 'blue' }
    }
    if (route.sandbox === 'kernel-roofline') {
      return { route: '#practice/kernel-roofline', label: 'GEMM Roofline Lab', glyph: 'cache-lines', tone: 'amber' }
    }
    return route.mission
      ? { route: `#practice/${route.mission}`, label: `Mission ${route.mission}`, glyph: 'linux-fs', tone: 'green' }
      : { route: '#practice', label: 'Practice', glyph: 'linux-fs', tone: 'green' }
  }
  if (route.view === 'weeks') return route.week
    ? { route: `#weeks/${route.week}`, label: weeks.find(w => w.id === route.week)!.title, glyph: 'first-job', tone: 'amber' }
    : { route: '#weeks', label: 'Weeks', glyph: 'first-job', tone: 'amber' }
  if (route.view === 'resources') return {
    route: resourcesRoute(route.detail),
    label: resourcePageTitle(route.detail),
    glyph: 'linux-fs', tone: 'slate',
  }
  if (route.view === 'atlas') {
    return route.mode === 'domains'
      ? { route: '#atlas/domains', label: 'Domains', glyph: 'cluster', tone: 'slate' }
      : { route: '#atlas', label: 'Concept Atlas', glyph: 'cluster', tone: 'slate' }
  }
  if (route.view === 'hub') {
    const cat = getCategory(route.category)
    return { route: `#atlas/${cat.id}`, label: cat.shortName, glyph: cat.glyph, tone: cat.tone }
  }
  const entry = activeEntryForState(route, sceneState)
  if (entry) {
    return { route: currentHash || routeForTarget(entry.target) || '#atlas', label: entry.shortTitle, glyph: entry.glyph, tone: entry.tone }
  }
  return { route: '#atlas', label: 'Concept Atlas', glyph: 'cluster', tone: 'slate' }
}

export function fallbackBackTarget(
  route: ParsedRoute,
  sceneState: { scene: SceneId; selected: TopicId; clusterSelected: ClusterTopicId; ascSelected?: AscHpcTopicId },
): TrailItem | null {
  if (route.view === 'learn') return null
  if (route.view === 'practice') {
    return route.mission || route.sandbox
      ? { route: '#practice', label: 'Practice', glyph: 'linux-fs', tone: 'green' }
      : null
  }
  if (route.view === 'weeks') return route.week ? { route: '#weeks', label: 'Weeks', glyph: 'first-job', tone: 'amber' } : null
  if (route.view === 'resources') return route.detail ? { route: resourcesRoute(), label: 'Resources', glyph: 'linux-fs', tone: 'slate' } : null
  if (route.view === 'atlas') return null
  if (route.view === 'hub') {
    return { route: '#atlas', label: 'Concept Atlas', glyph: 'cluster', tone: 'slate' }
  }
  const entry = activeEntryForState(route, sceneState)
  const cat = getCategory(entry?.category ?? 'nodes')
  return { route: `#atlas/${cat.id}`, label: cat.shortName, glyph: cat.glyph, tone: cat.tone }
}

export function pruneTrailForDestination(stack: readonly TrailItem[], destinationRoute: string): TrailItem[] {
  let end = stack.length
  while (end > 0 && stack[end - 1]!.route === destinationRoute) end--
  return end === stack.length ? [...stack] : stack.slice(0, end)
}

export function pushTrail(stack: readonly TrailItem[], item: TrailItem, destinationRoute: string): TrailItem[] {
  if (item.route === destinationRoute) return pruneTrailForDestination(stack, destinationRoute)
  const filtered = stack.at(-1)?.route === item.route ? [...stack] : [...stack, item]
  return filtered.slice(-12)
}

export function popTrail(stack: readonly TrailItem[]): { target: TrailItem | undefined; rest: TrailItem[] } {
  if (stack.length === 0) return { target: undefined, rest: [] }
  return { target: stack.at(-1), rest: stack.slice(0, -1) }
}
