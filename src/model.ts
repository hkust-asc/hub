export type TopicId = 'gpu' | 'cpu' | 'memory' | 'pcie' | 'numa' | 'nic' | 'slurm'
export type Placement = 'local' | 'remote'
export type LinkId = 'memory-local' | 'memory-remote' | 'socket-link' | 'pcie-link' | 'gpu-link'
export type SceneId = 'cluster' | 'a30' | 'asc-hpc'
export type ClusterTopicId = 'login' | 'cpu-nodes' | 'a30' | 'rtx4090d' | 'other-gpus' | 'fabric' | 'storage' | 'slurm' | 'lmod' | 'spack'
export type AscHpcTopicId = 'head' | 'cn01' | 'cn02' | 'volta-power' | 'storage' | 'slurm'

export interface ClusterTopic {
  name: string
  subtitle: string
  kind: 'Hardware' | 'Software' | 'Concept'
  description: string
  takeaway: string
  properties: [string, string][]
  icon: string
  color: string
}

export const clusterTopics: Record<ClusterTopicId, ClusterTopic> = {
  login: {
    name: 'Login nodes', subtitle: 'The entry point, not the execution target', kind: 'Hardware',
    description: 'An SSH connection opens a shell on a login node. This shared entry point is where you prepare files, choose a software environment, and submit jobs.',
    takeaway: 'Submitting a batch job does not move the shell you already have to a compute node.',
    properties: [['Role', 'Access and preparation'], ['Heavy computation', 'Use a scheduled job'], ['Physical inventory', 'Not yet verified']], icon: 'terminal', color: 'network',
  },
  'cpu-nodes': {
    name: 'CPU compute nodes', subtitle: 'Intel and AMD node families', kind: 'Hardware',
    description: 'HPC4 has Intel Xeon Platinum 8592+ and AMD EPYC 9754 CPU-node families. Jobs use resources assigned by Slurm; the families have different processor and memory configurations.',
    takeaway: 'Multiple compute nodes do not automatically behave like one machine with shared memory.',
    properties: [['Intel family', '128 cores / 512 GB'], ['AMD family', '256 cores / 768 GB'], ['Detailed anatomy', 'Not yet modeled']], icon: 'cpu', color: 'cpu',
  },
  a30: {
    name: 'A30 compute nodes', subtitle: 'The first detailed hardware profile', kind: 'Hardware',
    description: 'This node family combines two host CPU sockets with four NVIDIA A30 accelerators. Its detail scene separates host memory, GPU memory, PCIe, and locality.',
    takeaway: 'The cutaway is one representative profile, not a universal description of every HPC4 node.',
    properties: [['Host processors', '2 x Xeon Gold 6448Y'], ['Accelerators', '4 x A30 / 24 GB each'], ['Host memory', '512 GB DDR5']], icon: 'microchip', color: 'gpu',
  },
  rtx4090d: {
    name: 'RTX 4090D compute nodes', subtitle: 'A contrasting GPU-node family', kind: 'Hardware',
    description: 'The published RTX 4090D profile has six GPUs per node rather than four. It appears in this overview, but its internal anatomy and device affinity have not been modeled.',
    takeaway: 'A shared GPU drawing does not imply shared device capabilities, wiring, or memory characteristics.',
    properties: [['Accelerators', '6 x RTX 4090D'], ['Per GPU', '24 GB GDDR6X'], ['Host memory', '512 GB DDR5']], icon: 'microchip', color: 'gpu',
  },
  'other-gpus': {
    name: 'Other GPU families', subtitle: 'NVIDIA L20 and RTX 5880 Ada', kind: 'Hardware',
    description: 'HPC4 also provides L20 and RTX 5880 Ada node profiles. These are grouped in this overview to keep the system map readable, not because they are identical machines.',
    takeaway: 'Choose a verified hardware profile before making assumptions about an application\'s execution path.',
    properties: [['L20 node', '4 GPUs / 48 GB each'], ['RTX 5880 Ada node', '6 GPUs / 48 GB each'], ['Detailed anatomy', 'Not yet modeled']], icon: 'microchip', color: 'gpu',
  },
  fabric: {
    name: 'Internode fabric', subtitle: 'Published 200 Gbps RoCE connectivity', kind: 'Hardware',
    description: 'The official specification describes a 200 Gbps RoCE fabric connecting HPC4 nodes. The shared line in this drawing represents connectivity, not a measured switch or cable layout.',
    takeaway: 'Physical capability does not establish which transport an MPI application actually selects.',
    properties: [['Technology', 'RDMA over Ethernet'], ['Published rate', '200 Gbps'], ['Switch / port graph', 'Not yet verified']], icon: 'network', color: 'network',
  },
  storage: {
    name: 'Shared storage', subtitle: '/home, /project, and /scratch', kind: 'Hardware',
    description: 'HPC4 exposes shared file systems across its nodes. A file being visible from another node does not mean it was automatically copied into that node\'s RAM.',
    takeaway: 'Shared, persistent, and backed up are different properties. HPC4 /project and /scratch are not backed up.',
    properties: [['/home', 'Backed up / 14-day window'], ['/project', 'Shared / no backup'], ['/scratch', 'Temporary / 60-day policy']], icon: 'hard-drive', color: 'memory',
  },
  slurm: {
    name: 'Slurm', subtitle: 'Scheduling and resource allocation', kind: 'Software',
    description: 'A batch submission gives Slurm a job description. Slurm decides when eligible resources can be assigned and starts the job on compute nodes.',
    takeaway: 'Slurm is not a network hop through which application data travels.',
    properties: [['Input', 'Job description'], ['Output', 'Job ID and allocation'], ['Running program', 'On compute resources']], icon: 'calendar-check', color: 'network',
  },
  lmod: {
    name: 'Lmod', subtitle: 'Selecting a software environment', kind: 'Software',
    description: 'Loading a module changes the current shell environment, such as PATH and library search paths, so an installed software version can be found. It is not a software installation.',
    takeaway: 'Login and batch execution are distinct contexts. A job must establish or inherit the environment it needs.',
    properties: [['Changes', 'Shell environment'], ['Selects', 'Installed software'], ['Does not do', 'Install or schedule']], icon: 'list-filter', color: 'memory',
  },
  spack: {
    name: 'Spack', subtitle: 'Building and managing software', kind: 'Software',
    description: 'Spack resolves software dependencies and manages builds and installations. Module files can expose those installations through Lmod. A build is not a necessary step every time a job runs.',
    takeaway: 'Spack installation and Lmod environment selection are related, but different operations.',
    properties: [['Manages', 'Packages and dependencies'], ['Produces', 'Installed software'], ['Job-time role', 'Use an existing installation']], icon: 'package', color: 'cpu',
  },
}

export const ascHpcTopics: Record<AscHpcTopicId, ClusterTopic> = {
  cn02: {
    name: 'slurm-cn02 (SXM2 V100 node)',
    subtitle: '2 × V100-SXM2-32GB on PCIe Gen3 ×8 risers (PHB, no NVLink)',
    kind: 'Hardware',
    description: 'Compute node 2 pairs 12 vCPUs and 24 GB host RAM with two higher-clocked (1530 MHz) 32 GB SXM2 Volta GPUs mounted on PCIe Gen3 ×8 risers. nvidia-smi -L reports SXM2, while nvidia-smi topo -m reveals PHB (6.59 GB/s peer copy) and nvlink -s reports inactive links.',
    takeaway: 'Never infer interconnect speed from a GPU SKU name—always check nvidia-smi topo -m. --gres=gpu:v100_sxm2:1 delivers 7.84 TFLOP/s FP64 and 778 GB/s HBM2.',
    properties: [
      ['Host slice', '12 vCPU / 24 GB RAM'],
      ['Accelerators', '2 × V100-SXM2 (32 GB · 1530 MHz)'],
      ['Measured bus', 'PCIe Gen3 ×8 · 6.66 GB/s H2D · PHB'],
      ['Slurm GRES', '--gres=gpu:v100_sxm2:1'],
    ],
    icon: 'microchip',
    color: 'gpu',
  },
  cn01: {
    name: 'slurm-cn01 (PCIe V100 node)',
    subtitle: '2 × V100-PCIE-32GB · Asymmetric Gen3 ×4 vs. ×16 slots',
    kind: 'Hardware',
    description: 'Compute node 1 provides 12 vCPUs, 24 GB RAM, and two water-cooled 32 GB PCIe V100 GPUs (1380 MHz). Because Threadripper PCIe lanes bifurcate across devices, GPU 0 runs at Gen3 ×4 (3.35 GB/s pinned H2D) while GPU 1 runs at full Gen3 ×16 (13.12 GB/s pinned H2D).',
    takeaway: 'In-HBM2 kernels run identically (~778 GB/s, 7.06 TFLOP/s FP64) on both cards, but H2D staging and GPU0↔GPU1 peer copies (3.29 GB/s) track the narrower ×4 link.',
    properties: [
      ['Host slice', '12 vCPU / 24 GB RAM'],
      ['GPU 0 vs. GPU 1', 'Gen3 ×4 (3.35 GB/s) vs ×16 (13.12 GB/s)'],
      ['In-GPU speed', '778 GB/s HBM2 · 7.06 TFLOP/s FP64'],
      ['Slurm GRES', '--gres=gpu:v100_pcie:1'],
    ],
    icon: 'route',
    color: 'gpu',
  },
  head: {
    name: 'slurm-head (Login & controller)',
    subtitle: '4 vCPU · 4 GB RAM · Zero GPUs',
    kind: 'Hardware',
    description: 'Every SSH session lands on slurm-head, a lightweight 4-vCPU, 4-GB entry node running slurmctld (Slurm 24.11 cons_tres) for 40 class accounts. Compiling large C++/CUDA trees or running Python workloads here starves everyone’s shell and scheduler.',
    takeaway: 'Treat slurm-head exactly like HPC4 login nodes: edit scripts, inspect sinfo/squeue, and dispatch all compilation and benchmarks through sbatch or short srun jobs.',
    properties: [
      ['Capacity', '4 vCPU / 4 GB RAM (no GPU)'],
      ['Scheduler', 'Slurm 24.11 (select/cons_tres)'],
      ['Heavy builds / compute', 'Submit via sbatch / srun'],
      ['HPC4 equivalent', 'HPC4 login entry nodes'],
    ],
    icon: 'terminal',
    color: 'network',
  },
  'volta-power': {
    name: 'Volta sm_70 & 150 W power cap',
    subtitle: '7.06–7.84 TFLOP/s FP64 + 778 GB/s HBM2 under a 150 W cap',
    kind: 'Concept',
    description: 'Tesla V100 (Volta sm_70) delivers true 1:2 datacenter FP64 (measured 7.06 TFLOP/s at 108 W on cn01; 7.84 TFLOP/s at 148 W on cn02) and 1st-gen FP16 Tensor Cores, with no native BF16. Capping 250–300 W GPUs at 150 W leaves 778 GB/s HBM2 streams untouched while throttling dense Tensor/GEMM clocks.',
    takeaway: 'Use V100 for true FP64 GEMM/HPL/HPCG and FP16 (+ GradScaler) AMP; switch to BF16 when porting to Ampere A30 on HPC4. The 150 W cap rehearses ASC 3–5 kW power tuning.',
    properties: [
      ['Architecture', 'NVIDIA Volta (sm_70 · 80 SMs)'],
      ['Measured FP64', '7.06 TFLOP/s (cn01) · 7.84 TFLOP/s (cn02)'],
      ['Measured HBM2', '778 GB/s D2D · 150 W cap (vs 250/300 W)'],
      ['HPC4 A30 contrast', 'Ampere sm_80 adds BF16 & TF32'],
    ],
    icon: 'cpu',
    color: 'cpu',
  },
  storage: {
    name: 'Shared /home & /shared mounts',
    subtitle: '458 GiB shared pool (~144 GiB free across 40 accounts)',
    kind: 'Hardware',
    description: 'All three nodes share one 458 GiB storage volume (~144 GiB free, ~3.6 GiB per student) mounted at /home/<user> and /shared. Ten students each downloading a 15 GB checkpoint into ~ fills the entire cluster disk; default 0755 homes also need chmod 700 ~ for privacy.',
    takeaway: 'Run chmod 700 ~ once, read shared datasets/weights from /shared, and purge temporary shards promptly—the exact storage discipline required for HPC4 /home, /project, and /scratch.',
    properties: [
      ['Pool free space', '~144 GiB shared across 40 accounts'],
      ['/home/<user>', 'chmod 700 ~ · scripts & small logs'],
      ['/shared', 'Shared datasets & read-only caches'],
      ['HPC4 mapping', '/home (backup) · /project · /scratch'],
    ],
    icon: 'hard-drive',
    color: 'memory',
  },
  slurm: {
    name: 'Slurm gpu partition & batch flow',
    subtitle: 'cons_tres scheduling · 4 V100 GPUs for 40 accounts (MaxTime 2h)',
    kind: 'Software',
    description: 'Slurm (select/cons_tres) allocates individual V100 GPUs, cores, and RAM across cn01 and cn02 with a 2-hour walltime limit. Four idle interactive srun --pty shells still lock every GPU in the cluster, whereas 15–30 second sbatch jobs cycle dozens of student runs per minute.',
    takeaway: 'Verify scripts in the Hub browser sandbox first, then submit short sbatch bursts with explicit --cpus-per-task, --mem, --gres, and --time.',
    properties: [
      ['Partition', 'gpu (cn01 + cn02 · cons_tres)'],
      ['Max walltime', '02:00:00 (use 5–30m for drills)'],
      ['Contention ratio', '40 accounts / 4 GPUs (batch > pty)'],
      ['Data path', 'Control plane only, never data hop'],
    ],
    icon: 'calendar-check',
    color: 'network',
  },
}

export interface Topic {
  name: string
  eyebrow: string
  subtitle: string
  description: string
  takeaway: string
  properties: [string, string][]
  related: TopicId[]
  icon: string
  color: string
}

export const topics: Record<TopicId, Topic> = {
  gpu: {
    name: 'GPU & device memory',
    eyebrow: '01 / Accelerator',
    subtitle: 'NVIDIA A30',
    description: 'A GPU executes many operations in parallel. Its device memory holds the data used by those operations, separately from the server\'s host RAM.',
    takeaway: 'A GPU allocation does not automatically move your data or make CPU code run on the GPU.',
    properties: [['Per node', '4 GPUs'], ['Per GPU', '24 GB HBM2'], ['Programming platform', 'CUDA']],
    related: ['pcie', 'memory', 'cpu'],
    icon: 'microchip',
    color: 'gpu',
  },
  cpu: {
    name: 'CPU sockets',
    eyebrow: '02 / Host processor',
    subtitle: 'Intel Xeon Gold 6448Y',
    description: 'The host processors run your application, prepare data, and launch GPU work. A socket is one physical processor package, containing many CPU cores.',
    takeaway: 'The CPU still has work to do when your computation runs on a GPU.',
    properties: [['Per node', '2 sockets'], ['Processor', 'Xeon Gold 6448Y'], ['Placement', 'Application / OS policy']],
    related: ['numa', 'memory', 'gpu'],
    icon: 'cpu',
    color: 'cpu',
  },
  memory: {
    name: 'Host memory',
    eyebrow: '03 / System RAM',
    subtitle: '512 GB DDR5 per A30 node',
    description: 'Host RAM stores the data used by CPU processes across two socket-attached DDR5 banks (512 GB = 2 × 256 GB on published HPC4 A30 nodes; 256 GiB = 2 × 128 GiB on the sandbox cpu01 slice). In this example, an input buffer begins here before an explicit copy transfers it into GPU memory.',
    takeaway: 'Host RAM and GPU memory are different pools. Free host RAM does not prevent a GPU out-of-memory error.',
    properties: [['A30 node total', '512 GB DDR5 (2 × 256 GB)'], ['Sandbox cpu01', '256 GiB DDR5 (2 × 128 GiB)'], ['GPU memory', 'Separate allocation']],
    related: ['numa', 'gpu', 'pcie'],
    icon: 'memory-stick',
    color: 'memory',
  },
  pcie: {
    name: 'PCI Express',
    eyebrow: '04 / I/O interconnect',
    subtitle: 'The host-to-device path',
    description: 'PCIe connects devices such as GPUs to the host system. For this explicit-copy example, input data crosses a PCIe path from host memory into GPU memory.',
    takeaway: 'Moving data and computing on it are distinct operations. Keeping reusable data on the GPU can avoid repeated transfers.',
    properties: [['H2D', 'Host to device'], ['D2H', 'Device to host'], ['Lane / switch layout', 'Not yet verified']],
    related: ['gpu', 'numa', 'nic'],
    icon: 'route',
    color: 'gpu',
  },
  numa: {
    name: 'NUMA & locality',
    eyebrow: '05 / Placement concept',
    subtitle: 'Not all memory is equally close',
    description: 'NUMA means non-uniform memory access. Where a process runs and where its memory resides can change the path to a device. The example compares a local path with one crossing an inter-socket link.',
    takeaway: 'A socket is not necessarily one NUMA domain. Real domain boundaries and device affinity must be measured on the node.',
    properties: [['Local placement', 'No inter-socket crossing'], ['Remote placement', 'Crosses socket link'], ['Performance difference', 'Workload-dependent']],
    related: ['cpu', 'memory', 'pcie'],
    icon: 'git-compare-arrows',
    color: 'cpu',
  },
  nic: {
    name: 'Network interface',
    eyebrow: '06 / Beyond the node',
    subtitle: 'Connection to the cluster fabric',
    description: 'A network interface connects a compute node to other systems. HPC4\'s published specification describes a 200 Gbps RoCE internode fabric, supporting RDMA over Ethernet.',
    takeaway: 'An installed network capability does not prove that an application uses RDMA or a particular data path.',
    properties: [['Published fabric', '200 Gbps RoCE'], ['Role', 'Inter-node communication'], ['NIC / port wiring', 'Not yet verified']],
    related: ['pcie', 'cpu', 'gpu'],
    icon: 'network',
    color: 'network',
  },
  slurm: {
    name: 'Slurm allocation',
    eyebrow: '07 / Resource management',
    subtitle: 'Permission to use resources',
    description: 'Slurm schedules a job and allocates resources such as CPUs and GPUs. It does not turn your program into a GPU program or carry your application data through the cluster.',
    takeaway: 'An allocation describes what your job may use. The application determines what it actually does with it.',
    properties: [['Schedules', 'Jobs'], ['Allocates', 'CPU / GPU resources'], ['Program execution', 'Application-controlled']],
    related: ['cpu', 'gpu', 'memory'],
    icon: 'calendar-check',
    color: 'network',
  },
}

export interface AppState {
  selected: TopicId
  scene: SceneId
  clusterSelected: ClusterTopicId
  ascSelected: AscHpcTopicId
  placement: Placement
  exploded: boolean
}

export type Action =
  | { type: 'select'; topic: TopicId }
  | { type: 'navigate'; scene: SceneId }
  | { type: 'browse'; scene: 'cluster'; topic?: ClusterTopicId }
  | { type: 'browse'; scene: 'a30'; topic?: TopicId }
  | { type: 'browse'; scene: 'asc-hpc'; topic?: AscHpcTopicId }
  | { type: 'cluster-select'; topic: ClusterTopicId }
  | { type: 'asc-select'; topic: AscHpcTopicId }
  | { type: 'placement'; placement: Placement }
  | { type: 'explode' }
  | { type: 'reset-view' }
  | { type: 'reset' }

export const initialState: AppState = {
  selected: 'gpu',
  scene: 'cluster',
  clusterSelected: 'a30',
  ascSelected: 'cn02',
  placement: 'local',
  exploded: false,
}

export function updateState(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'select':
      return { ...state, selected: action.topic }
    case 'navigate':
      return { ...state, scene: action.scene }
    case 'browse':
      if (action.scene === 'cluster') {
        return { ...state, scene: 'cluster', clusterSelected: action.topic ?? 'a30' }
      }
      if (action.scene === 'asc-hpc') {
        return { ...state, scene: 'asc-hpc', ascSelected: action.topic ?? 'cn02' }
      }
      return { ...state, scene: 'a30', selected: action.topic ?? state.selected }
    case 'cluster-select':
      return { ...state, clusterSelected: action.topic }
    case 'asc-select':
      return { ...state, ascSelected: action.topic }
    case 'placement':
      return { ...state, placement: action.placement }
    case 'explode':
      return { ...state, exploded: !state.exploded }
    case 'reset-view':
      return { ...state, placement: 'local', exploded: false }
    case 'reset':
      return { ...initialState, scene: state.scene }
  }
}

export function transferPath(step: number, placement: Placement): LinkId[] {
  return step === 2 || step === 4 ? copyPath(step === 2 ? 'h2d' : 'd2h', placement) : []
}

export function copyPath(direction: 'h2d' | 'd2h', placement: Placement): LinkId[] {
  const path: LinkId[] = placement === 'local'
    ? ['memory-local', 'pcie-link', 'gpu-link']
    : ['memory-remote', 'socket-link', 'pcie-link', 'gpu-link']
  return direction === 'd2h' ? path.toReversed() : path
}

export interface HardwareProfile {
  readonly id: SceneId
  readonly profile: string
  readonly referenceLabel: string
  readonly viewLabel: string
  readonly verified: string
  readonly published: readonly string[]
  readonly illustrative: readonly string[]
}

export const hardwareProfiles: Readonly<Record<SceneId, HardwareProfile>> = {
  cluster: {
    id: 'cluster',
    profile: 'HPC4 / Cluster overview',
    referenceLabel: 'HPC4 · Production reference',
    viewLabel: 'Connectivity schematic',
    verified: '2026-10-19',
    published: [
      'Distinct login, Intel/AMD CPU, A30, RTX 4090D, L20, and RTX 5880 Ada node families',
      '200 Gbps RoCE internode fabric',
      'Shared /home (14-day backup), /project (shared), and /scratch (60-day purge)',
    ],
    illustrative: [
      'Cluster-family glyphs and connectivity, not an inventory or switch graph',
      'Storage-network wiring and file-transfer timing are not modeled',
    ],
  },
  a30: {
    id: 'a30',
    profile: 'HPC4 / A30 GPU node',
    referenceLabel: 'HPC4 · A30 node profile',
    viewLabel: 'Isometric anatomy',
    verified: '2026-10-19',
    published: [
      '2 Intel Xeon Gold 6448Y sockets',
      '4 NVIDIA A30 GPUs, 24 GB HBM2 each',
      '512 GB DDR5 host memory',
      '200 Gbps RoCE internode fabric',
    ],
    illustrative: [
      'Component positions and memory-module counts',
      'GPU / CPU / NIC affinity and PCIe wiring',
      'Two socket-locality regions, not measured NUMA domains',
      'Transfer timing and animated markers',
    ],
  },
  'asc-hpc': {
    id: 'asc-hpc',
    profile: 'ASC teaching cluster (asc-hpc)',
    referenceLabel: 'ASC-HPC · Measured 4× V100 profile',
    viewLabel: 'Transfer profile schematic',
    verified: '2026-11-30',
    published: [
      'slurm-head: 4 vCPU, 4 GiB RAM, 0 GPUs, Slurm 24.11.5 (select/cons_tres)',
      'slurm-cn01: 12 vCPU, 23.5 GiB RAM, 2 × V100-PCIE-32GB (Gen3 ×4 3.35 GB/s & ×16 13.12 GB/s H2D, PHB 3.29 GB/s P2P, 7.06 TFLOP/s FP64)',
      'slurm-cn02: 12 vCPU, 23.5 GiB RAM, 2 × V100-SXM2-32GB on Gen3 ×8 risers (6.66 GB/s H2D, PHB 6.59 GB/s P2P, NVLink inactive, 7.84 TFLOP/s FP64)',
      '778 GB/s HBM2 D2D; 150 W software power cap per V100; 458 GiB shared /home & /shared pool (~144 GiB free across 40 accounts)',
    ],
    illustrative: [
      'Logical node & GRES schematic; physical host containerization and LAN wiring are abstracted',
      'Shared /home and /shared mount lines represent namespace visibility, not dedicated fabric cables',
    ],
  },
}

export const evidence = {
  profile: hardwareProfiles.a30.profile,
  hardwareSource: 'https://itso.hkust.edu.hk/services/academic-teaching-support/high-performance-computing/hpc4',
  storageSource: 'https://itso.hkust.edu.hk/services/academic-teaching-support/high-performance-computing/hpc4/fileandstorage',
  handbook: 'https://hkust-hpc-docs.readthedocs.io/latest/',
  verified: hardwareProfiles.a30.verified,
  published: [...hardwareProfiles.a30.published],
  illustrative: [
    ...hardwareProfiles.cluster.illustrative,
    ...hardwareProfiles.a30.illustrative,
  ],
}