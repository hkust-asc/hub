import type {
  SchematicStageFrame,
  SchematicStageSpec,
  StageEntitySpec,
  StagePartInfo,
  StageStepDef,
  StageWireSpec,
} from '../stage/types.ts'

export type MultiGpuVariant = 'cn01' | 'cn02'

export type MultiGpuEntity =
  | 'node0'
  | 'ranks'
  | 'gpu0'
  | 'gpu1'
  | 'node1'
  | 'peer-gpus'
  | 'peer-nic'
  | 'phb-bus'
  | 'roce-fabric'

export type MultiGpuWire =
  | 'rank-collide'
  | 'rank0-bind'
  | 'rank1-bind'
  | 'gpu0-phb'
  | 'phb-gpu1'
  | 'node0-roce'
  | 'roce-node1'

export const multiGpuSteps: readonly StageStepDef[] = [
  { id: 'topo-verify', label: 'SKU vs. topo -m', beatDurationMs: 1400 },
  { id: 'rank-bind', label: '1 rank / GPU', beatDurationMs: 1400 },
  { id: 'ring-phb', label: 'PHB All-Reduce', beatDurationMs: 1500 },
  { id: 'roce-scale', label: '200G RoCE hop', beatDurationMs: 1500 },
  { id: 'overlap', label: 'Bucket overlap', beatDurationMs: 1400 },
]

const partDetails: Record<MultiGpuEntity, StagePartInfo> = {
  node0: {
    name: 'Compute node (slurm-cn01 / slurm-cn02)',
    role: '2-GPU Volta worker node',
    detail: 'Both asc-hpc compute nodes expose two 32 GB V100 GPUs (~778 GB/s HBM2 each), but differ in PCIe lane allocation (×4/×16 on cn01 vs. ×8/×8 SXM2 risers on cn02).',
  },
  ranks: {
    name: 'MPI / PyTorch DDP rank launcher',
    role: 'Maps LOCAL_RANK to isolated GPUs',
    detail: 'Each process must select its own device via LOCAL_RANK or Slurm --gpus-per-task=1; otherwise all ranks pile onto GPU 0.',
  },
  gpu0: {
    name: 'GPU #0 (32 GB HBM2)',
    role: 'Rank 0 accelerator',
    detail: 'Measured 777 GB/s HBM2 internally, but wired at PCIe Gen3 ×4 (3.35 GB/s H2D) on cn01 versus Gen3 ×8 (6.66 GB/s H2D) on cn02.',
  },
  gpu1: {
    name: 'GPU #1 (32 GB HBM2)',
    role: 'Rank 1 accelerator',
    detail: 'Measured 780 GB/s HBM2 internally; wired at full PCIe Gen3 ×16 (13.12 GB/s pinned H2D) on cn01 and Gen3 ×8 (6.66 GB/s) on cn02.',
  },
  node1: {
    name: 'Second compute node (HPC4 scale-out)',
    role: 'Remote rank host across the cluster fabric',
    detail: 'Once a job spans multiple nodes, processes no longer share host RAM or a PCIe root complex—all exchanges cross the network fabric.',
  },
  'peer-gpus': {
    name: 'Remote node GPUs (Ranks 2–3)',
    role: 'Accelerators on Node 1',
    detail: 'Participate in the same MPI_Allreduce or NCCL Ring All-Reduce collective across nodes.',
  },
  'peer-nic': {
    name: 'Node 1 RDMA network interface',
    role: '200 Gbps RoCE endpoint',
    detail: 'Receives RDMA packets over Converged Ethernet (~25 GB/s line rate—31× slower than in-GPU HBM2).',
  },
  'phb-bus': {
    name: 'PCIe Host Bridge (PHB)',
    role: 'Measured intra-node peer path',
    detail: 'nvidia-smi topo -m reports PHB on both cn01 (3.29 GB/s P2P, clamped by GPU 0 ×4) and cn02 (6.59 GB/s P2P; nvlink -s reports inactive links).',
  },
  'roce-fabric': {
    name: '200 Gbps RoCE internode fabric',
    role: 'HPC4 RDMA network switch fabric',
    detail: 'Connects multi-node jobs on HPC4 (~25 GB/s theoretical wire bandwidth per 200 Gbps port).',
  },
}

export const multiGpuEntities: readonly StageEntitySpec<MultiGpuEntity>[] = [
  {
    id: 'node0',
    kind: 'plinth',
    kicker: 'INTRA-NODE · 2 × V100',
    compactKicker: 'NODE 0 · 2× V100',
    title: 'Worker node 0',
    compactTitle: 'Node 0',
    wide: { x: 18, y: 18, w: 536, h: 204 },
    compact: { x: 10, y: 10, w: 360, h: 174 },
    part: partDetails.node0,
  },
  {
    id: 'ranks',
    kind: 'card',
    parent: 'node0',
    title: 'Rank processes',
    compactTitle: 'Ranks 0 & 1',
    wide: { x: 14, y: 44, w: 508, h: 72 },
    compact: { x: 10, y: 38, w: 340, h: 64 },
    maxRows: 2,
    part: partDetails.ranks,
  },
  {
    id: 'gpu0',
    kind: 'brick',
    parent: 'node0',
    title: 'GPU #0',
    wide: { x: 14, y: 128, w: 244, h: 60 },
    compact: { x: 10, y: 112, w: 164, h: 48 },
    part: partDetails.gpu0,
  },
  {
    id: 'gpu1',
    kind: 'brick',
    parent: 'node0',
    title: 'GPU #1',
    wide: { x: 278, y: 128, w: 244, h: 60 },
    compact: { x: 186, y: 112, w: 164, h: 48 },
    part: partDetails.gpu1,
  },
  {
    id: 'node1',
    kind: 'plinth',
    kicker: 'INTER-NODE · HPC4',
    compactKicker: 'NODE 1 · PEER',
    title: 'Worker node 1',
    compactTitle: 'Node 1',
    wide: { x: 584, y: 18, w: 298, h: 204 },
    compact: { x: 10, y: 200, w: 360, h: 122 },
    part: partDetails.node1,
  },
  {
    id: 'peer-gpus',
    kind: 'brick',
    parent: 'node1',
    title: 'GPU #2–3',
    wide: { x: 14, y: 50, w: 270, h: 64 },
    compact: { x: 10, y: 42, w: 164, h: 62 },
    part: partDetails['peer-gpus'],
  },
  {
    id: 'peer-nic',
    kind: 'card',
    parent: 'node1',
    title: 'RoCE NIC',
    wide: { x: 14, y: 126, w: 270, h: 62 },
    compact: { x: 186, y: 42, w: 164, h: 62 },
    maxRows: 1,
    part: partDetails['peer-nic'],
  },
  {
    id: 'phb-bus',
    kind: 'card',
    kicker: 'MEASURED TOPO · PHB',
    compactKicker: 'TOPO · PHB',
    title: 'PCIe Host Bridge',
    compactTitle: 'PHB peer bus',
    wide: { x: 18, y: 258, w: 536, h: 104 },
    compact: { x: 10, y: 344, w: 174, h: 108 },
    maxRows: 2,
    part: partDetails['phb-bus'],
  },
  {
    id: 'roce-fabric',
    kind: 'card',
    kicker: 'HPC4 SCALE-OUT',
    compactKicker: 'RDMA FABRIC',
    title: '200 Gbps RoCE',
    compactTitle: '200G RoCE',
    wide: { x: 584, y: 258, w: 298, h: 104 },
    compact: { x: 196, y: 344, w: 174, h: 108 },
    maxRows: 2,
    part: partDetails['roce-fabric'],
  },
]

export const multiGpuWires: readonly StageWireSpec<MultiGpuWire, MultiGpuEntity>[] = [
  {
    id: 'rank-collide',
    kind: 'fault',
    tone: 'coral',
    baseTrack: false,
    from: { id: 'ranks', port: 's', offset: -60 },
    to: { id: 'gpu0', port: 'n', offset: 40 },
  },
  {
    id: 'rank0-bind',
    kind: 'control',
    tone: 'green',
    baseTrack: false,
    from: { id: 'ranks', port: 's', offset: -132 },
    to: { id: 'gpu0', port: 'n' },
    compactVia: [[92, 117]],
  },
  {
    id: 'rank1-bind',
    kind: 'control',
    tone: 'green',
    baseTrack: false,
    from: { id: 'ranks', port: 's', offset: 132 },
    to: { id: 'gpu1', port: 'n' },
    compactVia: [[268, 117]],
  },
  {
    id: 'gpu0-phb',
    kind: 'data',
    tone: 'blue',
    baseTrack: false,
    from: { id: 'gpu0', port: 's' },
    to: { id: 'phb-bus', port: 'n', offset: -132 },
    compactVia: [[102, 190], [5, 190], [5, 398]],
  },
  {
    id: 'phb-gpu1',
    kind: 'data',
    tone: 'blue',
    baseTrack: false,
    from: { id: 'phb-bus', port: 'n', offset: 132 },
    to: { id: 'gpu1', port: 's' },
    compactVia: [[140, 334], [375, 334], [375, 146]],
  },
  {
    id: 'node0-roce',
    kind: 'data',
    tone: 'amber',
    baseTrack: false,
    from: { id: 'phb-bus', port: 'e' },
    to: { id: 'roce-fabric', port: 'w' },
  },
  {
    id: 'roce-node1',
    kind: 'data',
    tone: 'amber',
    baseTrack: false,
    from: { id: 'roce-fabric', port: 'n' },
    to: { id: 'peer-nic', port: 's' },
  },
]

const noMultiWires: Record<MultiGpuWire, { visible: boolean }> = {
  'rank-collide': { visible: false },
  'rank0-bind': { visible: false },
  'rank1-bind': { visible: false },
  'gpu0-phb': { visible: false },
  'phb-gpu1': { visible: false },
  'node0-roce': { visible: false },
  'roce-node1': { visible: false },
}

export function evaluateMultiGpuStep(
  stepIndex: number,
  beatProgress: number,
  variant: MultiGpuVariant = 'cn02',
  compact = false,
): SchematicStageFrame<MultiGpuEntity, MultiGpuWire> {
  const p = Math.max(0, Math.min(1, beatProgress))
  const isCn01 = variant === 'cn01'
  const peerRate = isCn01 ? '3.29 GB/s' : '6.59 GB/s'
  const g0Sub = isCn01 ? 'Gen3 ×4 · 3.35 GB/s' : 'Gen3 ×8 · 6.66 GB/s'
  const g1Sub = isCn01 ? 'Gen3 ×16 · 13.1 GB/s' : 'Gen3 ×8 · 6.66 GB/s'
  const nodeLabel = isCn01 ? 'slurm-cn01' : 'slurm-cn02'

  const compactRank0 = compact
    ? { fromOverride: { id: 'ranks', port: 's' as const, offset: -88 }, toOverride: { id: 'gpu0', port: 'n' as const }, compactViaOverride: [] as const }
    : {}
  const compactRank1 = compact
    ? { fromOverride: { id: 'ranks', port: 's' as const, offset: 88 }, toOverride: { id: 'gpu1', port: 'n' as const }, compactViaOverride: [] as const }
    : {}
  const compactCollide = compact
    ? { fromOverride: { id: 'ranks', port: 's' as const, offset: -88 }, toOverride: { id: 'gpu0', port: 'n' as const } }
    : {}
  const compactGpu0Phb = compact
    ? { fromOverride: { id: 'gpu0', port: 'w' as const }, toOverride: { id: 'phb-bus', port: 'w' as const }, compactViaOverride: [[4, 146], [4, 398]] as const }
    : {}
  const compactPhbGpu1 = compact
    ? { fromOverride: { id: 'phb-bus', port: 'n' as const, offset: 40 }, toOverride: { id: 'gpu1', port: 'e' as const }, compactViaOverride: [[137, 332], [375, 332], [375, 146]] as const }
    : {}

  switch (stepIndex) {
    case 0: {
      const checked = p >= 0.62
      return {
        title: 'Never trust the GPU SKU name—verify links with nvidia-smi topo -m',
        body: isCn01
          ? 'On slurm-cn01, both GPUs are V100-PCIE-32GB (778 GB/s HBM2), yet PCIe bifurcation wires GPU 0 at Gen3 ×4 (3.35 GB/s) and GPU 1 at Gen3 ×16 (13.12 GB/s) across PHB.'
          : 'On slurm-cn02, nvidia-smi -L prints Tesla V100-SXM2-32GB—yet both modules sit on Gen3 ×8 risers with NVLink inactive, so topo -m reports PHB (6.59 GB/s, not 300 GB/s NVLink).',
        panel: {
          label: `Measured on ${nodeLabel}`,
          command: '$ srun -p gpu --gres=gpu:2 nvidia-smi topo -m',
          lines: [
            { text: 'GPU0 <-> GPU1 : PHB  (nvlink -s: all links are inActive)', tone: 'amber' },
            {
              text: isCn01
                ? 'GPU 0 = Gen3 ×4 (3.35 GB/s) | GPU 1 = Gen3 ×16 (13.12 GB/s)'
                : 'GPU 0 & GPU 1 = Gen3 ×8 risers (6.66 GB/s H2D, 6.59 GB/s P2P)',
              tone: 'blue',
            },
          ],
        },
        changes: [
          { kind: 'add', text: `Inspected ${nodeLabel} matrix: GPU0 <-> GPU1 traverses PHB (${peerRate})` },
          {
            kind: 'change',
            text: isCn01
              ? 'Exposed 3.9× H2D asymmetry between GPU 0 (×4) and GPU 1 (×16)'
              : 'Confirmed SXM2 riser cards use PCIe Gen3 ×8 rather than NVLink',
          },
        ],
        hud: [
          { label: 'Active node', value: nodeLabel, tone: 'neutral' },
          { label: 'topo -m', value: 'PHB (no NVLink)', tone: 'warn' },
          { label: 'Measured P2P', value: peerRate, tone: isCn01 ? 'warn' : 'good' },
        ],
        entities: {
          node0: { emphasis: true, tone: 'blue', led: 'on', subtitle: nodeLabel },
          ranks: {
            tone: 'slate',
            badge: 'probe',
            rows: compact
              ? [{ kind: 'code', text: 'nvidia-smi topo -m', tone: 'blue' }]
              : [
                  { kind: 'code', text: '$ nvidia-smi topo -m && nvidia-smi nvlink -s', tone: 'blue' },
                  { kind: 'code', text: 'In-GPU HBM2 = 778 GB/s on every V100', tone: 'muted' },
                ],
          },
          gpu0: {
            emphasis: isCn01,
            tone: isCn01 ? 'amber' : 'blue',
            subtitle: compact ? (isCn01 ? '×4 · 3.3 GB/s' : '×8 · 6.7 GB/s') : g0Sub,
          },
          gpu1: {
            tone: 'blue',
            subtitle: compact ? (isCn01 ? '×16 · 13.1 GB/s' : '×8 · 6.7 GB/s') : g1Sub,
          },
          node1: { dimmed: true, led: 'off', subtitle: 'Single-node probe' },
          'peer-gpus': { dimmed: true, dashed: true, subtitle: 'Idle' },
          'peer-nic': {
            dimmed: true,
            rows: [{ kind: 'code', text: 'Unused (1 node)', tone: 'muted' }],
          },
          'phb-bus': {
            emphasis: checked,
            tone: isCn01 ? 'amber' : 'blue',
            badge: `PHB · ${peerRate}`,
            rows: compact
              ? [{ kind: 'code', text: `P2P: ${peerRate}`, tone: isCn01 ? 'amber' : 'blue' }]
              : [
                  { kind: 'kv', key: 'Peer link', value: `PHB · ${peerRate}`, tone: isCn01 ? 'amber' : 'blue', highlight: true },
                  { kind: 'code', text: 'NVLink inactive on PCIe/riser host', tone: 'muted' },
                ],
          },
          'roce-fabric': {
            dimmed: true,
            rows: [{ kind: 'code', text: compact ? 'Multi-node RDMA' : 'HPC4 multi-node fabric', tone: 'muted' }],
          },
        },
        wires: {
          ...noMultiWires,
          'gpu0-phb': { visible: true, tone: isCn01 ? 'amber' : 'blue', drawProgress: Math.min(1, p * 1.8), ...compactGpu0Phb },
          'phb-gpu1': { visible: true, tone: 'blue', drawProgress: Math.min(1, p * 1.8), ...compactPhbGpu1 },
        },
        packets: [],
      }
    }

    case 1: {
      const bound = p >= 0.58
      return {
        title: 'Bind each rank to its own LOCAL_RANK or --gpus-per-task=1',
        body: 'Launching 2 MPI/DDP tasks without per-rank device binding defaults both ranks onto cuda:0—halving compute and overflowing 32 GB HBM2 while GPU #1 sits at 0%.',
        panel: {
          label: '1 rank per GPU binding',
          command: 'srun -n 2 --gres=gpu:2 python3 train.py  # set_device(LOCAL_RANK)',
          lines: [
            { text: 'Before fix: Rank 0 & Rank 1 collide on GPU #0 (GPU #1 = 0% idle)', tone: 'coral' },
            { text: 'After fix: Rank 0 -> GPU #0, Rank 1 -> GPU #1 (2 × 778 GB/s HBM2)', tone: 'green' },
          ],
        },
        changes: [
          { kind: 'remove', text: 'Stopped Rank 0 & Rank 1 colliding on cuda:0' },
          { kind: 'add', text: 'Bound Rank 0 -> GPU #0 and Rank 1 -> GPU #1 via LOCAL_RANK' },
        ],
        hud: [
          { label: 'Rank mapping', value: bound ? '1 rank / GPU ✓' : 'colliding on #0!', tone: bound ? 'good' : 'bad' },
          { label: 'Active HBM2', value: bound ? '2 × 32 GB (64 GB)' : '1 × 32 GB (contested)', tone: bound ? 'good' : 'bad' },
          { label: 'GPU #1 state', value: bound ? 'active (Rank 1)' : '0% idle', tone: bound ? 'good' : 'warn' },
        ],
        entities: {
          node0: { emphasis: true, tone: bound ? 'green' : 'coral', led: bound ? 'active' : 'warn', subtitle: bound ? '2 GPUs active' : 'Rank collision' },
          ranks: {
            emphasis: true,
            tone: bound ? 'green' : 'coral',
            badge: bound ? 'LOCAL_RANK' : 'BOTH -> :0',
            rows: compact
              ? [
                  { kind: 'code', text: bound ? 'R0->#0  R1->#1' : 'R0,R1 -> cuda:0!', tone: bound ? 'green' : 'coral' },
                ]
              : [
                  { kind: 'code', text: bound ? 'torch.cuda.set_device(local_rank)' : 'Default cuda:0 -> both ranks collide!', tone: bound ? 'green' : 'coral' },
                  { kind: 'code', text: 'Or Slurm: --ntasks=2 --gpus-per-task=1', tone: 'slate' },
                ],
          },
          gpu0: {
            emphasis: true,
            tone: bound ? 'blue' : 'coral',
            subtitle: bound ? (compact ? 'R0 · 778 GB/s' : 'Rank 0 · 778 GB/s') : 'R0 + R1 thrash!',
          },
          gpu1: {
            emphasis: bound,
            dimmed: !bound,
            tone: bound ? 'blue' : 'slate',
            subtitle: bound ? (compact ? 'R1 · 778 GB/s' : 'Rank 1 · 778 GB/s') : '0% util · Idle',
          },
          node1: { dimmed: true, led: 'off', subtitle: 'Idle' },
          'peer-gpus': { dimmed: true, dashed: true, subtitle: 'Idle' },
          'peer-nic': { dimmed: true, rows: [{ kind: 'code', text: 'Idle', tone: 'muted' }] },
          'phb-bus': {
            dimmed: true,
            rows: [{ kind: 'code', text: compact ? 'Ready for sync' : 'Ready for gradient sync', tone: 'muted' }],
          },
          'roce-fabric': { dimmed: true, rows: [{ kind: 'code', text: 'Idle', tone: 'muted' }] },
        },
        wires: bound
          ? {
              ...noMultiWires,
              'rank0-bind': { visible: true, active: true, tone: 'green', drawProgress: 1, ...compactRank0 },
              'rank1-bind': { visible: true, active: true, tone: 'green', drawProgress: 1, ...compactRank1 },
            }
          : {
              ...noMultiWires,
              'rank-collide': { visible: true, active: true, faultMark: true, tone: 'coral', drawProgress: 1, ...compactCollide },
            },
        packets: [],
      }
    }

    case 2: {
      return {
        title: 'Ring All-Reduce moves 2(p−1)G/p bytes over the slowest peer link',
        body: isCn01
          ? 'Syncing G = 1.0 GB of gradients across p = 2 GPUs sends 1.0 GB across PHB. On slurm-cn01, GPU 0’s Gen3 ×4 slot clamps P2P to 3.29 GB/s (~304 ms vs. 152 ms on cn02)!'
          : 'Syncing G = 1.0 GB of gradients across p = 2 GPUs sends 2(1)/2 · G = 1.0 GB across PHB. At slurm-cn02’s symmetric 6.59 GB/s, All-Reduce takes ~152 ms (2× faster than cn01).',
        panel: {
          label: `Ring All-Reduce on ${nodeLabel} (p = 2, G = 1 GB)`,
          command: 'T_comm ≈ 2(p - 1)/p · G / B_peer',
          lines: [
            { text: 'cn01 (×4/×16 PHB = 3.29 GB/s): 1.0 GB / 3.29 ≈ 304 ms', tone: isCn01 ? 'amber' : 'muted' },
            { text: 'cn02 (×8/×8  PHB = 6.59 GB/s): 1.0 GB / 6.59 ≈ 152 ms', tone: isCn01 ? 'muted' : 'green' },
          ],
        },
        changes: [
          { kind: 'add', text: `Exchanged 2(p−1)G/p = 1.0 GB across ${nodeLabel} PHB (${peerRate})` },
          {
            kind: 'change',
            text: isCn01
              ? 'Narrowest link (GPU 0 ×4 = 3.29 GB/s) doubles collective wait to ~304 ms'
              : 'Symmetric ×8 risers sustain 6.59 GB/s (~152 ms per 1 GB sync)',
          },
        ],
        hud: [
          { label: 'Formula', value: '2(p−1)G / p', tone: 'neutral' },
          { label: 'PHB rate', value: peerRate, tone: isCn01 ? 'warn' : 'good' },
          { label: '1 GB sync', value: isCn01 ? '~304 ms (×4 cap)' : '~152 ms (×8 PHB)', tone: isCn01 ? 'warn' : 'good' },
        ],
        entities: {
          node0: { emphasis: true, tone: 'blue', led: 'active', subtitle: 'All-Reduce sync' },
          ranks: {
            tone: 'blue',
            badge: 'NCCL RING',
            rows: compact
              ? [{ kind: 'code', text: 'dist.all_reduce(grad)', tone: 'blue' }]
              : [
                  { kind: 'code', text: 'dist.all_reduce(grad)  # G = 1.0 GB', tone: 'blue' },
                  { kind: 'code', text: 'Reduce-Scatter + All-Gather = 2(p-1)G/p', tone: 'muted' },
                ],
          },
          gpu0: {
            emphasis: true,
            tone: isCn01 ? 'amber' : 'blue',
            subtitle: isCn01 ? '×4 bottleneck' : 'Send/Recv 1 GB',
          },
          gpu1: {
            emphasis: true,
            tone: 'blue',
            subtitle: 'Send/Recv 1 GB',
          },
          node1: { dimmed: true, led: 'off', subtitle: 'Idle' },
          'peer-gpus': { dimmed: true, dashed: true, subtitle: 'Idle' },
          'peer-nic': { dimmed: true, rows: [{ kind: 'code', text: 'Idle', tone: 'muted' }] },
          'phb-bus': {
            emphasis: true,
            tone: isCn01 ? 'amber' : 'blue',
            badge: peerRate,
            rows: compact
              ? [{ kind: 'code', text: isCn01 ? '3.29 GB/s (~304ms)' : '6.59 GB/s (~152ms)', tone: isCn01 ? 'amber' : 'blue' }]
              : [
                  { kind: 'kv', key: 'Traffic', value: '1.0 GB / GPU', tone: 'blue' },
                  { kind: 'kv', key: 'Sync time', value: isCn01 ? '~304 ms (×4 cap)' : '~152 ms (×8 PHB)', tone: isCn01 ? 'amber' : 'green', highlight: true },
                ],
          },
          'roce-fabric': { dimmed: true, rows: [{ kind: 'code', text: 'Idle', tone: 'muted' }] },
        },
        wires: {
          ...noMultiWires,
          'gpu0-phb': { visible: true, active: true, tone: isCn01 ? 'amber' : 'blue', drawProgress: 1, ...compactGpu0Phb },
          'phb-gpu1': { visible: true, active: true, tone: 'blue', drawProgress: 1, ...compactPhbGpu1 },
        },
        packets:
          p < 0.78
            ? [
                { id: 'r0', wire: 'gpu0-phb', badge: 'GRAD', tone: isCn01 ? 'amber' : 'blue', progress: p / 0.78 },
                { id: 'r1', wire: 'phb-gpu1', badge: 'GRAD', tone: 'blue', progress: p / 0.78 },
              ]
            : [],
      }
    }

    case 3: {
      return {
        title: 'Multi-node jobs cross 200 Gbps RoCE (~25 GB/s vs. 778 GB/s HBM2)',
        body: 'Scaling to p = 4 GPUs across two HPC4 nodes sends 2(3)/4 · G = 1.5 GB per rank across 200 Gbps RoCE (~25 GB/s RDMA)—31× slower than local 778 GB/s HBM2.',
        panel: {
          label: 'HPC4 multi-node scale-out (p = 4 across 2 nodes)',
          command: 'srun --nodes=2 --ntasks-per-node=2 --gpus-per-task=1 ./solver_mpi',
          lines: [
            { text: 'Intra-GPU HBM2: ~778 GB/s | HPC4 200G RoCE: ~25 GB/s | PCIe ×8: 6.6 GB/s', tone: 'amber' },
            { text: 'Keep 2D/3D halo surfaces compact; avoid all-to-all chatty syncs', tone: 'slate' },
          ],
        },
        changes: [
          { kind: 'add', text: 'Activated Node 1 (Ranks 2–3) over HPC4 200 Gbps RoCE RDMA fabric' },
          { kind: 'change', text: 'Collective volume grows to 2(3)/4 · G = 1.5 GB across inter-node links' },
        ],
        hud: [
          { label: 'Nodes × GPUs', value: '2 nodes · 4 GPUs', tone: 'good' },
          { label: 'Internode link', value: '200G RoCE (~25 GB/s)', tone: 'warn' },
          { label: 'HBM2 : RoCE', value: '31 : 1 gap', tone: 'warn' },
        ],
        entities: {
          node0: { emphasis: true, tone: 'blue', led: 'active', subtitle: 'Ranks 0–1' },
          ranks: {
            tone: 'blue',
            badge: '4 RANKS',
            rows: compact
              ? [{ kind: 'code', text: 'Ranks 0–1 <-> 2–3', tone: 'blue' }]
              : [
                  { kind: 'code', text: 'World size p = 4 across 2 nodes', tone: 'blue' },
                  { kind: 'code', text: 'Halo / Ring crosses RoCE NICs', tone: 'amber' },
                ],
          },
          gpu0: { tone: 'blue', subtitle: compact ? 'R0 · 778 GB/s' : 'Rank 0 · 778 GB/s' },
          gpu1: { tone: 'blue', subtitle: compact ? 'R1 · 778 GB/s' : 'Rank 1 · 778 GB/s' },
          node1: { emphasis: true, tone: 'blue', led: 'active', subtitle: 'Ranks 2–3' },
          'peer-gpus': { emphasis: true, tone: 'blue', subtitle: compact ? 'Ranks 2–3' : 'Ranks 2–3 active' },
          'peer-nic': {
            emphasis: true,
            tone: 'amber',
            badge: 'RDMA',
            rows: [{ kind: 'code', text: compact ? '~25 GB/s RDMA' : '200 Gbps (~25 GB/s)', tone: 'amber' }],
          },
          'phb-bus': {
            tone: 'blue',
            rows: compact
              ? [{ kind: 'code', text: 'Local PCIe -> NIC', tone: 'blue' }]
              : [{ kind: 'code', text: 'Local PCIe feeds node RoCE NIC', tone: 'blue' }],
          },
          'roce-fabric': {
            emphasis: true,
            tone: 'amber',
            badge: '25 GB/s',
            rows: compact
              ? [{ kind: 'code', text: '1.5 GB / rank', tone: 'amber' }]
              : [
                  { kind: 'kv', key: 'Wire rate', value: '~25 GB/s RDMA', tone: 'amber', highlight: true },
                  { kind: 'code', text: '31× slower than HBM2', tone: 'muted' },
                ],
          },
        },
        wires: {
          ...noMultiWires,
          'gpu0-phb': { visible: true, tone: 'blue', drawProgress: 1, ...compactGpu0Phb },
          'phb-gpu1': { visible: true, tone: 'blue', drawProgress: 1, ...compactPhbGpu1 },
          'node0-roce': { visible: true, active: true, tone: 'amber', drawProgress: Math.min(1, p * 1.8) },
          'roce-node1': { visible: true, active: true, tone: 'amber', drawProgress: Math.min(1, p * 1.8) },
        },
        packets:
          p < 0.72
            ? [
                { id: 'net1', wire: 'node0-roce', badge: 'RDMA', tone: 'amber', progress: p / 0.72 },
                { id: 'net2', wire: 'roce-node1', badge: 'HALO', tone: 'amber', progress: p / 0.72 },
              ]
            : [],
      }
    }

    default: {
      const overlapped = p >= 0.58
      return {
        title: 'Overlap gradient buckets & MPI_Isend with backward compute',
        body: 'Instead of leaving GPUs idle until all gradients finish, PyTorch DDP buckets (~25 MB) and non-blocking MPI_Isend stream earlier layers across PHB/RoCE while SMs compute remaining layers.',
        panel: {
          label: 'Compute-communication overlap',
          command: 'MPI_Isend(halo) -> compute_interior() -> MPI_Waitall()',
          lines: [
            { text: 'DDP fires 25 MB All-Reduce buckets on a separate CUDA stream during backward()', tone: 'green' },
            { text: 'Step time ≈ max(T_compute, T_comm) instead of T_compute + T_comm', tone: 'blue' },
          ],
        },
        changes: [
          { kind: 'add', text: 'Pipelined 25 MB communication buckets concurrently with GPU compute' },
          { kind: 'change', text: 'Hid PHB / RoCE transfer latency behind active GEMM / interior stencil math' },
        ],
        hud: [
          { label: 'Schedule', value: 'overlapped streams', tone: 'good' },
          { label: 'Step time', value: 'max(T_comp, T_comm)', tone: 'good' },
          { label: 'SM occupancy', value: overlapped ? '92% sustained ✓' : 'pipelining…', tone: 'good' },
        ],
        entities: {
          node0: { emphasis: true, tone: 'green', led: 'active', subtitle: 'Compute + comm' },
          ranks: {
            tone: 'green',
            badge: 'OVERLAP ✓',
            rows: compact
              ? [{ kind: 'code', text: 'CUDA stream1 || stream2', tone: 'green' }]
              : [
                  { kind: 'code', text: 'Stream A: backward GEMM / interior grid', tone: 'blue' },
                  { kind: 'code', text: 'Stream B: async 25 MB NCCL / MPI_Isend', tone: 'green' },
                ],
          },
          gpu0: { emphasis: true, tone: 'green', subtitle: compact ? '92% · Active' : '92% · Computing' },
          gpu1: { emphasis: true, tone: 'green', subtitle: compact ? '92% · Active' : '92% · Computing' },
          node1: { emphasis: true, tone: 'green', led: 'active', subtitle: 'Compute + comm' },
          'peer-gpus': { emphasis: true, tone: 'green', subtitle: compact ? '92% · Active' : '92% · Computing' },
          'peer-nic': {
            tone: 'green',
            badge: 'ASYNC',
            rows: [{ kind: 'code', text: compact ? '25 MB buckets' : 'Streaming 25 MB buckets', tone: 'green' }],
          },
          'phb-bus': {
            tone: 'green',
            badge: 'PIPELINED',
            rows: [{ kind: 'code', text: compact ? 'Hidden by math' : 'Hidden under backward math', tone: 'green' }],
          },
          'roce-fabric': {
            tone: 'green',
            badge: 'PIPELINED',
            rows: [{ kind: 'code', text: compact ? 'max(T_c, T_m)' : 'T_step ≈ max(T_comp, T_comm)', tone: 'green' }],
          },
        },
        wires: {
          ...noMultiWires,
          'rank0-bind': { visible: true, tone: 'green', drawProgress: 1, ...compactRank0 },
          'rank1-bind': { visible: true, tone: 'green', drawProgress: 1, ...compactRank1 },
          'gpu0-phb': { visible: true, active: true, tone: 'green', drawProgress: 1, ...compactGpu0Phb },
          'node0-roce': { visible: true, active: true, tone: 'green', drawProgress: 1 },
          'roce-node1': { visible: true, active: true, tone: 'green', drawProgress: 1 },
        },
        packets:
          p < 0.65
            ? [
                { id: 'b1', wire: 'node0-roce', badge: '25MB', tone: 'green', progress: p / 0.65 },
                { id: 'b2', wire: 'roce-node1', badge: '25MB', tone: 'green', progress: p / 0.65 },
              ]
            : [],
      }
    }
  }
}

export const multiGpuStageSpec: SchematicStageSpec<MultiGpuEntity, MultiGpuWire, never, MultiGpuVariant> = {
  id: 'multi-gpu',
  svgTitle: 'Multi-GPU PHB topology, rank binding, and 200 Gbps RoCE collectives',
  svgDesc:
    'Compares slurm-cn01 asymmetric PCIe x4/x16 and slurm-cn02 x8 PHB peer links, 1-rank-per-GPU binding, Ring All-Reduce 2(p-1)G/p, 200 Gbps RoCE scale-out, and bucketed compute-communication overlap.',
  wideSize: { w: 900, h: 380 },
  compactSize: { w: 380, h: 468 },
  entities: multiGpuEntities,
  wires: multiGpuWires,
  maxPackets: ['r0', 'r1', 'net1', 'net2', 'b1', 'b2'],
  evaluate: evaluateMultiGpuStep,
}
