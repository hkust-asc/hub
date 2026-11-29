import type {
  SchematicStageFrame,
  SchematicStageSpec,
  StageEntitySpec,
  StagePartInfo,
  StageStepDef,
  StageWireSpec,
} from '../stage/types.ts'

export type NumaVariant = 'serial' | 'parallel'

export type NumaEntity =
  | 'sock0'
  | 'cores0'
  | 'dram0'
  | 'sock1'
  | 'cores1'
  | 'dram1'
  | 'os-policy'
  | 'roof-meter'

export type NumaWire =
  | 'init-0'
  | 'init-1'
  | 'local-0'
  | 'local-1'
  | 'upi-0-to-1'
  | 'upi-1-to-0'

export const numaSteps: readonly StageStepDef[] = [
  { id: 'first-touch', label: 'First-touch init', beatDurationMs: 1150 },
  { id: 'upi-contention', label: '64T contention', beatDurationMs: 1300 },
  { id: 'numactl-probe', label: 'numactl probe', beatDurationMs: 1250 },
  { id: 'parallel-fix', label: 'Parallel + close', beatDurationMs: 1250 },
  { id: 'roofline-shift', label: 'Roofline shift', beatDurationMs: 1200 },
]

const partDetails: Record<NumaEntity, StagePartInfo> = {
  sock0: {
    name: 'CPU Socket 0 · NUMA node 0',
    role: '32 Xeon Gold 6448Y cores + local 8-channel DDR5 controller',
    detail: 'Owns logical CPUs 0–31, a 60 MiB shared L3 cache, and 128 GiB of directly attached DDR5 (~190 GB/s sustained STREAM Triad).',
  },
  cores0: {
    name: 'Socket 0 worker cores (CPUs 0–31)',
    role: 'Master thread T0 + OpenMP workers T0–T31',
    detail: 'Runs serial setup on Core 0 by default, then executes half of a 64-thread OpenMP team at local NUMA distance 10.',
  },
  dram0: {
    name: 'NUMA node 0 DDR5 bank (8 channels)',
    role: 'Socket 0 local DRAM (~190 GB/s)',
    detail: 'Receives 100% of physical pages under serial initialization because Core 0 triggers every initial page fault.',
  },
  sock1: {
    name: 'CPU Socket 1 · NUMA node 1',
    role: '32 Xeon Gold 6448Y cores + second 8-channel DDR5 controller',
    detail: 'Owns logical CPUs 32–63, its own 60 MiB L3, and the other 128 GiB DDR5 (~190 GB/s). Reaching Node 0 RAM costs NUMA distance 21 over UPI.',
  },
  cores1: {
    name: 'Socket 1 worker cores (CPUs 32–63)',
    role: 'OpenMP workers T32–T63',
    detail: 'Starves on cross-socket UPI hops when its stencil rows were first-touched by Core 0 on Socket 0, or streams locally at full speed when initialized in parallel.',
  },
  dram1: {
    name: 'NUMA node 1 DDR5 bank (8 channels)',
    role: 'Socket 1 local DRAM (~190 GB/s)',
    detail: 'Sits completely idle during serial first-touch; contributes the second 190 GB/s memory controller once Threads 32–63 fault their own pages.',
  },
  'os-policy': {
    name: 'Linux page placement & thread affinity',
    role: 'OS virtual-to-physical page table + OpenMP / numactl binding',
    detail: 'malloc() only reserves virtual addresses. Linux chooses a NUMA node on the first write fault (first-touch), unless overridden by numactl --membind or --interleave.',
  },
  'roof-meter': {
    name: 'Stage 1 Roofline ceiling (R ≤ min(P_peak, B · I))',
    role: 'Effective DRAM bandwidth & stencil GFLOP/s',
    detail: 'At N = 4096 (268 MiB > 120 MiB L3), the 5-point stencil sits at I = 0.25 FLOP/B (well below Ridge Ib = 8.26). Doubling active DRAM roofs doubles GFLOP/s.',
  },
}

export const numaEntities: readonly StageEntitySpec<NumaEntity>[] = [
  {
    id: 'sock0',
    kind: 'plinth',
    kicker: 'NUMA NODE 0 · SOCKET 0',
    compactKicker: 'NODE 0 · SOCK 0',
    title: 'Xeon Cores 0–31',
    compactTitle: 'Socket 0 (0–31)',
    wide: { x: 16, y: 14, w: 392, h: 214 },
    compact: { x: 10, y: 8, w: 360, h: 174 },
    part: partDetails.sock0,
  },
  {
    id: 'cores0',
    kind: 'card',
    parent: 'sock0',
    kicker: 'CORES 0–31',
    compactKicker: 'CPUS 0–31',
    title: 'OMP T0–T31',
    compactTitle: 'T0–T31',
    wide: { x: 12, y: 46, w: 164, h: 154 },
    compact: { x: 8, y: 44, w: 162, h: 120 },
    maxRows: 2,
    part: partDetails.cores0,
  },
  {
    id: 'dram0',
    kind: 'card',
    parent: 'sock0',
    kicker: 'NODE 0 · 190 GB/S',
    compactKicker: 'N0 · 190 GB/S',
    title: 'Node 0 DDR5',
    compactTitle: 'Node 0 RAM',
    wide: { x: 216, y: 46, w: 164, h: 154 },
    compact: { x: 190, y: 44, w: 162, h: 120 },
    maxRows: 2,
    part: partDetails.dram0,
  },
  {
    id: 'sock1',
    kind: 'plinth',
    kicker: 'NUMA NODE 1 · SOCKET 1',
    compactKicker: 'NODE 1 · SOCK 1',
    title: 'Xeon Cores 32–63',
    compactTitle: 'Socket 1 (32–63)',
    wide: { x: 492, y: 14, w: 392, h: 214 },
    compact: { x: 10, y: 200, w: 360, h: 174 },
    part: partDetails.sock1,
  },
  {
    id: 'cores1',
    kind: 'card',
    parent: 'sock1',
    kicker: 'CORES 32–63',
    compactKicker: 'CPUS 32–63',
    title: 'OMP T32–T63',
    compactTitle: 'T32–T63',
    wide: { x: 12, y: 46, w: 164, h: 154 },
    compact: { x: 8, y: 44, w: 162, h: 120 },
    maxRows: 2,
    part: partDetails.cores1,
  },
  {
    id: 'dram1',
    kind: 'card',
    parent: 'sock1',
    kicker: 'NODE 1 · 190 GB/S',
    compactKicker: 'N1 · 190 GB/S',
    title: 'Node 1 DDR5',
    compactTitle: 'Node 1 RAM',
    wide: { x: 216, y: 46, w: 164, h: 154 },
    compact: { x: 190, y: 44, w: 162, h: 120 },
    maxRows: 2,
    part: partDetails.dram1,
  },
  {
    id: 'os-policy',
    kind: 'card',
    kicker: 'OS PAGE TABLE & AFFINITY',
    compactKicker: 'PAGE & PIN POLICY',
    title: 'First-touch & binding',
    compactTitle: 'Placement policy',
    wide: { x: 16, y: 244, w: 422, h: 76 },
    compact: { x: 10, y: 386, w: 360, h: 62 },
    maxRows: 1,
    part: partDetails['os-policy'],
  },
  {
    id: 'roof-meter',
    kind: 'card',
    kicker: 'ROOFLINE · I = 0.25 FLOP/B',
    compactKicker: 'ROOFLINE (I=0.25)',
    title: 'Dual-socket 372 GB/s roof',
    compactTitle: '372 GB/s roof',
    wide: { x: 462, y: 244, w: 422, h: 76 },
    compact: { x: 10, y: 456, w: 360, h: 62 },
    maxRows: 1,
    part: partDetails['roof-meter'],
  },
]

export const numaWires: readonly StageWireSpec<NumaWire, NumaEntity>[] = [
  {
    id: 'init-0',
    kind: 'control',
    tone: 'blue',
    from: { id: 'cores0', port: 'e', offset: -26 },
    to: { id: 'dram0', port: 'w', offset: -26 },
    part: {
      name: 'First-touch page faults · Socket 0',
      role: 'Virtual-to-physical page allocation on Node 0',
      detail: 'Writing u[i] for the first time triggers a minor page fault; Linux backs the 4 KB / 2 MB page with physical DDR5 on the faulting CPU’s local NUMA node.',
    },
  },
  {
    id: 'init-1',
    kind: 'control',
    tone: 'green',
    from: { id: 'cores1', port: 'e', offset: -26 },
    to: { id: 'dram1', port: 'w', offset: -26 },
    part: {
      name: 'First-touch page faults · Socket 1',
      role: 'Parallel initialization faults pages onto Node 1',
      detail: 'When initialization runs inside #pragma omp parallel for, Threads 32–63 touch the upper half of u[] first, placing those pages in Node 1 DDR5.',
    },
  },
  {
    id: 'local-0',
    kind: 'data',
    tone: 'green',
    from: { id: 'dram0', port: 'w', offset: 20 },
    to: { id: 'cores0', port: 'e', offset: 20 },
    part: {
      name: 'Local DDR5 stream · Node 0 → Cores 0–31',
      role: 'NUMA distance 10 (~82 ns, up to 190 GB/s)',
      detail: 'Direct intra-socket path through Socket 0’s integrated 8-channel DDR5 memory controller without touching the inter-socket UPI link.',
    },
  },
  {
    id: 'local-1',
    kind: 'data',
    tone: 'green',
    from: { id: 'dram1', port: 'w', offset: 20 },
    to: { id: 'cores1', port: 'e', offset: 20 },
    part: {
      name: 'Local DDR5 stream · Node 1 → Cores 32–63',
      role: 'NUMA distance 10 (~82 ns, up to 190 GB/s)',
      detail: 'Independent 8-channel DDR5 stream inside Socket 1, doubling aggregate node memory bandwidth to ~372 GB/s when paired with Socket 0.',
    },
  },
  {
    id: 'upi-0-to-1',
    kind: 'fault',
    tone: 'coral',
    from: { id: 'dram0', port: 'e' },
    to: { id: 'cores1', port: 'w' },
    compactVia: [
      [366, 112],
      [366, 191],
      [14, 191],
      [14, 304],
    ],
    part: {
      name: 'Cross-socket UPI hop · Node 0 DDR5 → Socket 1',
      role: 'Remote NUMA stall (distance 21, ~145 ns)',
      detail: 'Socket 1 threads pull cache lines stored in Node 0 RAM across the inter-socket UPI link, colliding with Socket 0’s own memory traffic.',
    },
  },
  {
    id: 'upi-1-to-0',
    kind: 'fault',
    tone: 'coral',
    from: { id: 'dram1', port: 'n' },
    to: { id: 'cores0', port: 'n' },
    wideVia: [
      [785, 6],
      [115, 6],
    ],
    compactVia: [
      [281, 191],
      [99, 191],
    ],
    part: {
      name: 'Forced remote NUMA read · Node 1 DDR5 → Socket 0',
      role: 'numactl --cpunodebind=0 --membind=1 (~88 GB/s cap)',
      detail: 'Diagnostic benchmark binding CPUs to Socket 0 while forcing allocations onto Node 1 DRAM, isolating pure UPI latency and bandwidth ceilings.',
    },
  },
]

function hiddenWires(compact: boolean): Record<NumaWire, { visible: boolean; fromOverride?: { id: string; port: 'n' | 's' | 'e' | 'w' }; toOverride?: { id: string; port: 'n' | 's' | 'e' | 'w' } }> {
  const upi10Compact = compact
    ? {
        fromOverride: { id: 'dram1', port: 'n' as const },
        toOverride: { id: 'cores0', port: 's' as const },
      }
    : {}
  const upi01Compact = compact
    ? {
        fromOverride: { id: 'dram0', port: 's' as const },
        toOverride: { id: 'cores1', port: 'n' as const },
      }
    : {}
  return {
    'init-0': { visible: false },
    'init-1': { visible: false },
    'local-0': { visible: false },
    'local-1': { visible: false },
    'upi-0-to-1': { visible: false, ...upi01Compact },
    'upi-1-to-0': { visible: false, ...upi10Compact },
  }
}

export function evaluateNumaFrame(
  stepIndex: number,
  beatProgress: number,
  variant: NumaVariant,
  compact: boolean,
): SchematicStageFrame<NumaEntity, NumaWire, never> {
  const isParallel = variant === 'parallel'
  const baseWires = hiddenWires(compact)
  const prog = Math.max(0, Math.min(1, beatProgress))
  const inFlight = prog > 0.04 && prog < 0.98

  if (stepIndex === 0) {
    return {
      eyebrow: 'Step 01 · Linux lazy page allocation',
      title: isParallel
        ? 'Parallel initialization faults half of the grid onto each socket'
        : 'Serial initialization on Core 0 traps 100% of pages on Socket 0',
      body: isParallel
        ? 'malloc() only reserves virtual addresses. Running initialization inside #pragma omp parallel for with OMP_PROC_BIND=close lets Threads 0–31 fault lower rows into Node 0 DDR5 and Threads 32–63 fault upper rows into Node 1 DDR5.'
        : 'malloc(268 MB) assigns zero physical DRAM until each page is written. When main() initializes u[] in a plain C loop on Core 0 before OpenMP starts, Linux faults every single page onto Socket 0’s NUMA node 0.',
      panel: {
        label: isParallel ? 'Parallel first-touch init (C + OpenMP)' : 'Serial init trap on Core 0',
        command: isParallel
          ? '#pragma omp parallel for schedule(static)\nfor (size_t i = 0; i < N*N; i++) { u[i] = 1.0; u_next[i] = 0.0; }'
          : 'double *u = malloc(bytes); // virtual only!\nfor (size_t i = 0; i < N*N; i++) u[i] = 1.0; // Core 0 faults all 268 MiB',
        lines: [
          {
            text: isParallel
              ? 'Node 0 DDR5: 134 MiB (rows 0..2047) · Node 1 DDR5: 134 MiB (rows 2048..4095)'
              : 'Node 0 DDR5: 268 MiB (100% of pages) · Node 1 DDR5: 0 MiB (unused!)',
            tone: isParallel ? 'green' : 'amber',
          },
        ],
      },
      changes: isParallel
        ? [
            { kind: 'add', text: 'Threads 0–31 faulted 134 MiB onto local Node 0 DDR5' },
            { kind: 'add', text: 'Threads 32–63 faulted 134 MiB onto local Node 1 DDR5' },
          ]
        : [
            { kind: 'add', text: 'Core 0 wrote every page first → 268 MiB mapped to Node 0 DDR5' },
            { kind: 'change', text: 'Socket 1’s 8-channel DDR5 bank holds 0% of the stencil arrays' },
          ],
      hud: [
        { label: 'Init policy', value: isParallel ? 'Parallel (#pragma omp)' : 'Serial (Core 0 only)', tone: isParallel ? 'good' : 'warn' },
        { label: 'Node 0 pages', value: isParallel ? '50% (134 MiB)' : '100% (268 MiB)', tone: isParallel ? 'good' : 'warn' },
        { label: 'Node 1 pages', value: isParallel ? '50% (134 MiB)' : '0% (empty)', tone: isParallel ? 'good' : 'bad' },
      ],
      entities: {
        sock0: { tone: isParallel ? 'green' : 'amber', emphasis: true, led: 'active', subtitle: 'Node 0 · dist 10' },
        cores0: {
          tone: isParallel ? 'green' : 'amber',
          emphasis: true,
          badge: isParallel ? '32T INIT' : 'CORE 0',
          rows: [
            { kind: 'kv', key: 'Active', value: isParallel ? 'T0–T31' : 'Core 0 only', tone: isParallel ? 'green' : 'amber' },
            { kind: 'kv', key: 'Touches', value: isParallel ? 'Rows 0..2047' : 'All 4096 rows', tone: isParallel ? 'green' : 'amber' },
          ],
        },
        dram0: {
          tone: isParallel ? 'green' : 'amber',
          emphasis: true,
          badge: isParallel ? '50%' : '100%',
          rows: [
            { kind: 'kv', key: 'Faulted', value: isParallel ? '134 MiB' : '268 MiB', tone: isParallel ? 'green' : 'amber', highlight: true },
            { kind: 'meter', value: isParallel ? 0.5 : 1.0, tone: isParallel ? 'green' : 'amber' },
          ],
        },
        sock1: { tone: isParallel ? 'green' : 'slate', dimmed: !isParallel, led: isParallel ? 'active' : 'off', subtitle: 'Node 1 · dist 21' },
        cores1: {
          tone: isParallel ? 'green' : 'slate',
          dimmed: !isParallel,
          badge: isParallel ? '32T INIT' : 'IDLE',
          rows: [
            { kind: 'kv', key: 'Active', value: isParallel ? 'T32–T63' : 'Not spawned', tone: isParallel ? 'green' : 'slate' },
            { kind: 'kv', key: 'Touches', value: isParallel ? 'Rows 2048..4095' : '0 pages', tone: isParallel ? 'green' : 'slate' },
          ],
        },
        dram1: {
          tone: isParallel ? 'green' : 'slate',
          dimmed: !isParallel,
          dashed: !isParallel,
          badge: isParallel ? '50%' : '0%',
          rows: [
            { kind: 'kv', key: 'Faulted', value: isParallel ? '134 MiB' : '0 MiB', tone: isParallel ? 'green' : 'muted', highlight: isParallel },
            { kind: 'meter', value: isParallel ? 0.5 : 0.02, tone: isParallel ? 'green' : 'slate' },
          ],
        },
        'os-policy': {
          tone: isParallel ? 'green' : 'amber',
          rows: [
            {
              kind: 'code',
              text: compact
                ? (isParallel ? 'First-touch: 50% N0 · 50% N1' : 'First-touch: 100% trapped on N0')
                : (isParallel ? 'Page table: T0–31 → Node 0 · T32–63 → Node 1' : 'Page table: Core 0 faulted 100% of pages → Node 0'),
              tone: isParallel ? 'green' : 'amber',
            },
          ],
        },
        'roof-meter': {
          tone: 'slate',
          rows: [
            { kind: 'kv', key: 'Ready IMCs', value: isParallel ? '2 / 2 sockets (16ch DDR5)' : '1 / 2 sockets (8ch only)', tone: isParallel ? 'green' : 'amber' },
          ],
        },
      },
      wires: {
        ...baseWires,
        'init-0': { visible: true, active: true, tone: isParallel ? 'green' : 'amber', drawProgress: prog },
        'init-1': { visible: isParallel, active: isParallel, tone: 'green', drawProgress: prog },
      },
      packets: inFlight
        ? [
            { id: 'p-ft0', wire: 'init-0', badge: 'fault', tone: isParallel ? 'green' : 'amber', progress: prog },
            ...(isParallel ? [{ id: 'p-ft1', wire: 'init-1' as const, badge: 'fault', tone: 'green' as const, progress: prog }] : []),
          ]
        : [],
      pins: isParallel
        ? [{ id: 'pin-bal', target: 'os-policy', label: '50/50 socket split', tone: 'green', align: 'top-right' }]
        : [{ id: 'pin-trap', target: 'os-policy', label: 'All pages on Node 0!', tone: 'amber', align: 'top-right' }],
    }
  }

  if (stepIndex === 1) {
    return {
      eyebrow: 'Step 02 · 64-thread stencil sweep',
      title: isParallel
        ? 'Both sockets stream local DDR5 in parallel at 363 GB/s'
        : 'Socket 1 starves across UPI while all 64 cores hammer Node 0',
      body: isParallel
        ? 'When the 5-point stencil runs across 64 pinned threads, T0–T31 read Node 0 DDR5 and T32–T63 read Node 1 DDR5 simultaneously—unlocking all 16 DDR5 channels with zero cross-socket traffic.'
        : 'Spawning 64 OpenMP threads does not move already-allocated pages! Threads 32–63 on Socket 1 pull every 64-byte line from Node 0 across the UPI link, saturating Node 0’s memory controller to 140 GB/s—slower than 32 local threads alone.',
      panel: {
        label: '64-thread OpenMP compute loop (N = 4096, 268 MiB > LLC)',
        command: isParallel
          ? 'OMP_NUM_THREADS=64 OMP_PROC_BIND=close ./stencil --n 4096 --init parallel'
          : 'OMP_NUM_THREADS=64 ./stencil --n 4096 --init serial',
        lines: [
          {
            text: isParallel
              ? 'bandwidth_gbps=363.2 · gflops=90.80 · bottleneck="2-socket DRAM"'
              : 'bandwidth_gbps=140.1 · gflops=35.03 · bottleneck="1-socket DRAM" (UPI contention)',
            tone: isParallel ? 'green' : 'coral',
          },
        ],
      },
      changes: isParallel
        ? [
            { kind: 'add', text: 'Socket 0 + Socket 1 stream 16 DDR5 channels locally (~363 GB/s)' },
            { kind: 'remove', text: 'Eliminated cross-socket UPI remote DRAM stalls' },
          ]
        : [
            { kind: 'add', text: 'Threads 32–63 stall on remote UPI hops (distance 21) to Node 0' },
            { kind: 'change', text: '64 threads run slower (140 GB/s) than 1 clean socket (186 GB/s)' },
          ],
      hud: [
        { label: 'Sustained BW', value: isParallel ? '363.2 GB/s' : '140.1 GB/s', tone: isParallel ? 'good' : 'bad' },
        { label: 'UPI traffic', value: isParallel ? '0% (local)' : '50% remote stall', tone: isParallel ? 'good' : 'bad' },
        { label: 'Active IMCs', value: isParallel ? '2 / 2 sockets' : '1 / 2 congested', tone: isParallel ? 'good' : 'warn' },
      ],
      entities: {
        sock0: { tone: isParallel ? 'green' : 'amber', emphasis: true, led: isParallel ? 'active' : 'warn', subtitle: isParallel ? '182 GB/s local' : 'IMC saturated!' },
        cores0: {
          tone: 'green',
          badge: '32T LOCAL',
          rows: [
            { kind: 'kv', key: 'Source', value: 'Node 0 (dist 10)', tone: 'green' },
            { kind: 'kv', key: 'State', value: isParallel ? 'Full stream' : 'Queue contention', tone: isParallel ? 'green' : 'amber' },
          ],
        },
        dram0: {
          tone: isParallel ? 'green' : 'coral',
          emphasis: true,
          badge: isParallel ? 'LOCAL' : 'HOTSPOT',
          rows: [
            { kind: 'kv', key: 'Consumers', value: isParallel ? '32 local cores' : 'All 64 cores!', tone: isParallel ? 'green' : 'coral', highlight: true },
            { kind: 'meter', value: 0.98, tone: isParallel ? 'green' : 'coral' },
          ],
        },
        sock1: { tone: isParallel ? 'green' : 'coral', emphasis: true, led: isParallel ? 'active' : 'warn', subtitle: isParallel ? '182 GB/s local' : 'UPI stalled!' },
        cores1: {
          tone: isParallel ? 'green' : 'coral',
          emphasis: true,
          badge: isParallel ? 'LOCAL' : 'STALLED',
          rows: [
            { kind: 'kv', key: 'Source', value: isParallel ? 'Node 1 (dist 10)' : 'Node 0 via UPI!', tone: isParallel ? 'green' : 'coral' },
            { kind: 'kv', key: 'Latency', value: isParallel ? '~82 ns local' : '~145 ns remote', tone: isParallel ? 'green' : 'coral' },
          ],
        },
        dram1: {
          tone: isParallel ? 'green' : 'slate',
          dimmed: !isParallel,
          dashed: !isParallel,
          badge: isParallel ? 'LOCAL' : 'IDLE',
          rows: [
            { kind: 'kv', key: 'Load', value: isParallel ? '32 local cores' : 'Idle (0 pages)', tone: isParallel ? 'green' : 'muted' },
            { kind: 'meter', value: isParallel ? 0.98 : 0.02, tone: isParallel ? 'green' : 'slate' },
          ],
        },
        'os-policy': {
          tone: isParallel ? 'green' : 'coral',
          rows: [
            {
              kind: 'code',
              text: compact
                ? (isParallel ? 'OMP_PROC_BIND=close · 0 UPI hops' : 'Pages stuck on N0 · T32–63 cross UPI')
                : (isParallel ? 'OMP_PROC_BIND=close keeps T0–31 on N0 & T32–63 on N1' : 'Pages never migrate automatically when T32–63 start'),
              tone: isParallel ? 'green' : 'coral',
            },
          ],
        },
        'roof-meter': {
          tone: isParallel ? 'green' : 'coral',
          meter: { value: isParallel ? 0.97 : 0.38, tone: isParallel ? 'green' : 'coral' },
          rows: [
            { kind: 'kv', key: 'Attained', value: isParallel ? '363.2 / 372 GB/s (90.8 GF/s)' : '140.1 / 372 GB/s (35.0 GF/s)', tone: isParallel ? 'green' : 'coral', highlight: true },
          ],
        },
      },
      wires: {
        ...baseWires,
        'local-0': { visible: true, active: true, tone: isParallel ? 'green' : 'amber', drawProgress: prog },
        'local-1': { visible: isParallel, active: isParallel, tone: 'green', drawProgress: prog },
        'upi-0-to-1': { visible: !isParallel, active: !isParallel, faultMark: !isParallel, tone: 'coral', drawProgress: prog },
      },
      packets: inFlight
        ? isParallel
          ? [
              { id: 'p-l0', wire: 'local-0', badge: '182 GB/s', tone: 'green', progress: prog },
              { id: 'p-l1', wire: 'local-1', badge: '182 GB/s', tone: 'green', progress: prog },
            ]
          : [
              { id: 'p-l0', wire: 'local-0', badge: 'local', tone: 'amber', progress: prog },
              { id: 'p-upi', wire: 'upi-0-to-1', badge: 'UPI dist 21', tone: 'coral', progress: prog },
            ]
        : [],
      pins: isParallel
        ? [{ id: 'pin-2s', target: 'roof-meter', label: 'Both IMCs active', tone: 'green', align: 'top-right' }]
        : [{ id: 'pin-upi', target: 'roof-meter', label: 'Remote UPI bottleneck', tone: 'coral', align: 'top-right' }],
    }
  }

  if (stepIndex === 2) {
    const isLocalBind = isParallel
    return {
      eyebrow: 'Step 03 · Isolating socket distance with numactl',
      title: isLocalBind
        ? 'numactl --membind=0 proves 1-socket local DDR5 reaches 186 GB/s'
        : 'numactl --membind=1 exposes the 86 GB/s cross-socket UPI ceiling',
      body: isLocalBind
        ? 'Binding both CPUs and memory to Node 0 (--cpunodebind=0 --membind=0) saturates one 8-channel DDR5 controller cleanly at 186 GB/s—2.1× faster than remote Node 1 reads, and still half of a full 2-socket node.'
        : 'Before editing C source, verify hardware locality directly with numactl + perf stat: pinning CPUs to Node 0 while forcing DRAM onto Node 1 (--cpunodebind=0 --membind=1) routes 100% of LLC misses over UPI and caps throughput at 86 GB/s.',
      panel: {
        label: isLocalBind ? 'Single-socket local baseline (dist 10)' : 'Forced cross-socket remote hop (dist 21)',
        command: isLocalBind
          ? 'numactl --cpunodebind=0 --membind=0 perf stat -e LLC-load-misses ./stencil 4096'
          : 'numactl --cpunodebind=0 --membind=1 perf stat -e LLC-load-misses ./stencil 4096',
        lines: [
          {
            text: isLocalBind
              ? 'bandwidth_gbps=185.7 · gflops=46.43 · bottleneck="1-socket DRAM"'
              : 'bandwidth_gbps=86.0 · gflops=21.50 · bottleneck="remote NUMA hop"',
            tone: isLocalBind ? 'amber' : 'coral',
          },
        ],
      },
      changes: isLocalBind
        ? [
            { kind: 'change', text: 'membind=0 keeps all 32 Socket 0 threads on local Node 0 DDR5 (186 GB/s)' },
            { kind: 'change', text: 'Socket 1 stays idle → capped at 50% of dual-socket bandwidth' },
          ]
        : [
            { kind: 'add', text: 'membind=1 forces all pages onto Node 1 while CPUs stay on Node 0' },
            { kind: 'change', text: 'Every LLC miss crosses UPI (distance 21), cutting bandwidth to 86 GB/s' },
          ],
      hud: [
        { label: 'numactl policy', value: isLocalBind ? '-N 0 -m 0 (local)' : '-N 0 -m 1 (remote)', tone: isLocalBind ? 'warn' : 'bad' },
        { label: 'NUMA distance', value: isLocalBind ? '10 (~82 ns)' : '21 (~145 ns)', tone: isLocalBind ? 'good' : 'bad' },
        { label: 'Measured BW', value: isLocalBind ? '185.7 GB/s (1S)' : '86.0 GB/s (UPI)', tone: isLocalBind ? 'warn' : 'bad' },
      ],
      entities: {
        sock0: { tone: isLocalBind ? 'amber' : 'coral', emphasis: true, led: 'active', subtitle: 'cpunodebind=0' },
        cores0: {
          tone: isLocalBind ? 'amber' : 'coral',
          emphasis: true,
          badge: 'CPUBIND=0',
          rows: [
            { kind: 'kv', key: 'Workers', value: '32T on Node 0', tone: isLocalBind ? 'amber' : 'coral' },
            { kind: 'kv', key: 'Reads', value: isLocalBind ? 'Node 0 (local)' : 'Node 1 via UPI!', tone: isLocalBind ? 'green' : 'coral' },
          ],
        },
        dram0: {
          tone: isLocalBind ? 'green' : 'slate',
          dimmed: !isLocalBind,
          badge: isLocalBind ? 'MEMBIND=0' : 'BYPASSED',
          rows: [
            { kind: 'kv', key: 'Rate', value: isLocalBind ? '185.7 GB/s' : '0 GB/s', tone: isLocalBind ? 'green' : 'muted', highlight: isLocalBind },
            { kind: 'meter', value: isLocalBind ? 0.96 : 0.02, tone: isLocalBind ? 'amber' : 'slate' },
          ],
        },
        sock1: { tone: isLocalBind ? 'slate' : 'coral', dimmed: isLocalBind, led: isLocalBind ? 'off' : 'warn', subtitle: isLocalBind ? 'Idle socket' : 'membind=1 target' },
        cores1: {
          tone: 'slate',
          dimmed: true,
          badge: 'MASKED OFF',
          rows: [
            { kind: 'kv', key: 'Workers', value: '0 threads', tone: 'muted' },
            { kind: 'kv', key: 'Mask', value: 'cpunodebind=0', tone: 'slate' },
          ],
        },
        dram1: {
          tone: isLocalBind ? 'slate' : 'coral',
          dimmed: isLocalBind,
          emphasis: !isLocalBind,
          badge: isLocalBind ? 'UNUSED' : 'MEMBIND=1',
          rows: [
            { kind: 'kv', key: 'Rate', value: isLocalBind ? '0 GB/s' : '86.0 GB/s → UPI', tone: isLocalBind ? 'muted' : 'coral', highlight: !isLocalBind },
            { kind: 'meter', value: isLocalBind ? 0.02 : 0.46, tone: isLocalBind ? 'slate' : 'coral' },
          ],
        },
        'os-policy': {
          tone: isLocalBind ? 'amber' : 'coral',
          rows: [
            {
              kind: 'code',
              text: compact
                ? (isLocalBind ? 'numactl -N 0 -m 0 (1-socket ceiling)' : 'numactl -N 0 -m 1 (100% remote UPI)')
                : (isLocalBind ? 'numactl --cpunodebind=0 --membind=0 (1-socket DRAM roof)' : 'numactl --cpunodebind=0 --membind=1 (pure remote hop)'),
              tone: isLocalBind ? 'amber' : 'coral',
            },
          ],
        },
        'roof-meter': {
          tone: isLocalBind ? 'amber' : 'coral',
          meter: { value: isLocalBind ? 0.5 : 0.23, tone: isLocalBind ? 'amber' : 'coral' },
          rows: [
            { kind: 'kv', key: 'Attained', value: isLocalBind ? '185.7 / 372 GB/s (1-socket cap)' : '86.0 / 372 GB/s (UPI cap)', tone: isLocalBind ? 'amber' : 'coral', highlight: true },
          ],
        },
      },
      wires: {
        ...baseWires,
        'local-0': { visible: isLocalBind, active: isLocalBind, tone: 'amber', drawProgress: prog },
        'upi-1-to-0': { visible: !isLocalBind, active: !isLocalBind, faultMark: !isLocalBind, tone: 'coral', drawProgress: prog },
      },
      packets: inFlight
        ? isLocalBind
          ? [{ id: 'p-m0', wire: 'local-0', badge: '186 GB/s', tone: 'amber', progress: prog }]
          : [{ id: 'p-m1', wire: 'upi-1-to-0', badge: '86 GB/s UPI', tone: 'coral', progress: prog }]
        : [],
      pins: isLocalBind
        ? [{ id: 'pin-1s', target: 'roof-meter', label: '1-socket roof (190 GB/s)', tone: 'amber', align: 'top-right' }]
        : [{ id: 'pin-rem', target: 'roof-meter', label: 'Forced remote DRAM', tone: 'coral', align: 'top-right' }],
    }
  }

  if (stepIndex === 3) {
    return {
      eyebrow: 'Step 04 · Matching page placement to thread pinning',
      title: 'Parallel first-touch + OMP_PROC_BIND=close locks threads to home pages',
      body: isParallel
        ? 'Two rules unlock both sockets: (1) parallelize array initialization with the exact same static schedule as the compute loop, and (2) set OMP_PROC_BIND=close OMP_PLACES=cores so Linux never migrates threads away from the pages they faulted.'
        : 'Even with parallel first-touch, leaving OMP_PROC_BIND unset lets the OS scheduler drift threads across sockets (~305 GB/s), while numactl --interleave=all spreads pages 50/50 but still sends half of reads over UPI (~282 GB/s). Switch to Parallel + close to lock locality.',
      panel: {
        label: isParallel ? 'Production dual-socket fix (First-Touch + Pinning)' : 'Partial workarounds (interleave / unpinned drift)',
        command: isParallel
          ? 'OMP_NUM_THREADS=64 OMP_PROC_BIND=close OMP_PLACES=cores \\\n  ./stencil --n 4096 --init parallel'
          : 'numactl --interleave=all OMP_NUM_THREADS=64 ./stencil --n 4096 --init serial',
        lines: [
          {
            text: isParallel
              ? '100% local reads on both sockets · 363.2 GB/s (2.59× over serial init)'
              : 'interleave=all: ~282 GB/s (both IMCs active, but 50% reads still cross UPI)',
            tone: isParallel ? 'green' : 'amber',
          },
        ],
      },
      changes: isParallel
        ? [
            { kind: 'add', text: 'Static #pragma omp parallel for aligns init tiles with stencil tiles' },
            { kind: 'add', text: 'OMP_PROC_BIND=close prevents OS thread migration across timesteps' },
          ]
        : [
            { kind: 'change', text: 'interleave=all wakes Node 1 DDR5 (282 GB/s) without source edits' },
            { kind: 'change', text: '50% remote UPI reads still leave ~81 GB/s on the table vs. parallel init' },
          ],
      hud: [
        { label: 'Page layout', value: isParallel ? 'Static tile match' : 'Round-robin 50/50', tone: isParallel ? 'good' : 'warn' },
        { label: 'OMP_PROC_BIND', value: isParallel ? 'close (pinned)' : 'unset / interleave', tone: isParallel ? 'good' : 'warn' },
        { label: 'Sustained BW', value: isParallel ? '363.2 GB/s' : '281.6 GB/s', tone: isParallel ? 'good' : 'warn' },
      ],
      entities: {
        sock0: { tone: 'green', emphasis: true, led: 'active', subtitle: isParallel ? 'Pinned T0–T31' : 'Interleaved N0' },
        cores0: {
          tone: 'green',
          badge: isParallel ? 'PINNED N0' : '32T MIXED',
          rows: [
            { kind: 'kv', key: 'Bind', value: isParallel ? 'Cores 0–31' : 'Unpinned / 50% UPI', tone: isParallel ? 'green' : 'amber' },
            { kind: 'kv', key: 'Local hit', value: isParallel ? '100% Node 0' : '50% N0 · 50% N1', tone: isParallel ? 'green' : 'amber' },
          ],
        },
        dram0: {
          tone: 'green',
          badge: '50% PAGES',
          rows: [
            { kind: 'kv', key: 'Tiles', value: isParallel ? 'Rows 0..2047' : 'Even 4 KB pages', tone: 'green' },
            { kind: 'meter', value: isParallel ? 0.98 : 0.76, tone: isParallel ? 'green' : 'amber' },
          ],
        },
        sock1: { tone: 'green', emphasis: true, led: 'active', subtitle: isParallel ? 'Pinned T32–T63' : 'Interleaved N1' },
        cores1: {
          tone: 'green',
          badge: isParallel ? 'PINNED N1' : '32T MIXED',
          rows: [
            { kind: 'kv', key: 'Bind', value: isParallel ? 'Cores 32–63' : 'Unpinned / 50% UPI', tone: isParallel ? 'green' : 'amber' },
            { kind: 'kv', key: 'Local hit', value: isParallel ? '100% Node 1' : '50% N1 · 50% N0', tone: isParallel ? 'green' : 'amber' },
          ],
        },
        dram1: {
          tone: 'green',
          badge: '50% PAGES',
          rows: [
            { kind: 'kv', key: 'Tiles', value: isParallel ? 'Rows 2048..4095' : 'Odd 4 KB pages', tone: 'green' },
            { kind: 'meter', value: isParallel ? 0.98 : 0.76, tone: isParallel ? 'green' : 'amber' },
          ],
        },
        'os-policy': {
          tone: isParallel ? 'green' : 'amber',
          rows: [
            {
              kind: 'code',
              text: compact
                ? (isParallel ? '--init parallel + OMP_PROC_BIND=close' : 'numactl --interleave=all (50% UPI)')
                : (isParallel ? 'Schedule-matched parallel init + OMP_PROC_BIND=close' : 'numactl --interleave=all wakes both IMCs (50% UPI hops)'),
              tone: isParallel ? 'green' : 'amber',
            },
          ],
        },
        'roof-meter': {
          tone: isParallel ? 'green' : 'amber',
          meter: { value: isParallel ? 0.97 : 0.76, tone: isParallel ? 'green' : 'amber' },
          rows: [
            { kind: 'kv', key: 'Attained', value: isParallel ? '363.2 / 372 GB/s (97.6% roof)' : '281.6 / 372 GB/s (75.7% roof)', tone: isParallel ? 'green' : 'amber', highlight: true },
          ],
        },
      },
      wires: {
        ...baseWires,
        'local-0': { visible: true, active: true, tone: 'green', drawProgress: prog },
        'local-1': { visible: true, active: true, tone: 'green', drawProgress: prog },
        'upi-0-to-1': { visible: !isParallel, active: !isParallel, dashed: true, tone: 'amber', drawProgress: prog },
      },
      packets: inFlight
        ? [
            { id: 'p-f0', wire: 'local-0', badge: isParallel ? '182 GB/s' : 'local', tone: 'green', progress: prog },
            { id: 'p-f1', wire: 'local-1', badge: isParallel ? '182 GB/s' : 'local', tone: 'green', progress: prog },
            ...(!isParallel ? [{ id: 'p-fupi', wire: 'upi-0-to-1' as const, badge: '50% UPI', tone: 'amber' as const, progress: prog }] : []),
          ]
        : [],
      pins: [
        {
          id: 'pin-fix',
          target: isParallel ? 'os-policy' : 'roof-meter',
          label: isParallel ? 'Zero UPI hops' : '76% of 2-socket roof',
          tone: isParallel ? 'green' : 'amber',
          align: 'top-right',
        },
      ],
    }
  }

  return {
    eyebrow: 'Step 05 · M04 Roofline diagnosis',
    title: 'At I = 0.25 FLOP/B, lifting the DRAM roof 2.6× lifts GFLOP/s 2.6×',
    body: 'On the Roofline chart (R ≤ min(P_peak, B · I)), a 4096² 5-point stencil performs 6 FLOPs per 24 DRAM bytes (I = 0.25 FLOP/B, 33× left of Ridge Ib = 8.26). SIMD vector lanes cannot help until First-Touch + pinning raises the active memory slope B from 140 GB/s to 363 GB/s.',
    panel: {
      label: 'Roofline comparison at fixed I = 0.250 FLOP/B (Peak = 3072 GFLOP/s)',
      command: 'OMP_NUM_THREADS=64 OMP_PROC_BIND=close stream && ./stencil --n 4096 --init parallel',
      lines: [
        {
          text: isParallel
            ? '2-socket local roof: B = 363.2 GB/s × 0.25 = 90.8 GFLOP/s (2.59× speedup ✓)'
            : 'Serial first-touch: B = 140.1 GB/s × 0.25 = 35.0 GFLOP/s (UPI + 1-IMC bound)',
          tone: isParallel ? 'green' : 'amber',
        },
      ],
    },
    changes: [
      { kind: 'change', text: 'Intensity stays I = 0.25 FLOP/B (< Ib = 8.26) → strictly memory-bandwidth bound' },
      { kind: 'add', text: 'Shifting from 1-socket/UPI slope to 2-socket DDR5 roof raises stencil 35.0 → 90.8 GFLOP/s' },
    ],
    hud: [
      { label: 'Intensity I', value: '0.25 FLOP/B (< 8.26)', tone: 'neutral' },
      { label: 'Active roof B', value: isParallel ? '372 GB/s (2-socket)' : '190 GB/s (1-socket)', tone: isParallel ? 'good' : 'warn' },
      { label: 'Stencil speed', value: isParallel ? '90.8 GFLOP/s (2.6×)' : '35.0 GFLOP/s (1.0×)', tone: isParallel ? 'good' : 'warn' },
    ],
    entities: {
      sock0: { tone: isParallel ? 'green' : 'amber', emphasis: true, led: 'active', subtitle: isParallel ? 'Roof B0: 186 GB/s' : 'Bottleneck IMC' },
      cores0: {
        tone: isParallel ? 'green' : 'amber',
        badge: isParallel ? '45.4 GF/s' : 'STALLED',
        rows: [
          { kind: 'kv', key: 'Peak', value: '1536 GF/s SIMD', tone: 'slate' },
          { kind: 'kv', key: 'Fed at', value: isParallel ? '45.4 GF/s (B·I)' : '17.5 GF/s', tone: isParallel ? 'green' : 'amber' },
        ],
      },
      dram0: {
        tone: isParallel ? 'green' : 'amber',
        badge: isParallel ? '182 GB/s' : '140 GB/s',
        rows: [
          { kind: 'kv', key: 'Slope', value: '8ch DDR5-4800', tone: isParallel ? 'green' : 'amber' },
          { kind: 'meter', value: isParallel ? 0.96 : 0.74, tone: isParallel ? 'green' : 'amber' },
        ],
      },
      sock1: { tone: isParallel ? 'green' : 'coral', emphasis: isParallel, led: isParallel ? 'active' : 'warn', subtitle: isParallel ? 'Roof B1: 186 GB/s' : 'Starved over UPI' },
      cores1: {
        tone: isParallel ? 'green' : 'coral',
        badge: isParallel ? '45.4 GF/s' : 'UPI BOUND',
        rows: [
          { kind: 'kv', key: 'Peak', value: '1536 GF/s SIMD', tone: 'slate' },
          { kind: 'kv', key: 'Fed at', value: isParallel ? '45.4 GF/s (B·I)' : '17.5 GF/s', tone: isParallel ? 'green' : 'coral' },
        ],
      },
      dram1: {
        tone: isParallel ? 'green' : 'slate',
        dimmed: !isParallel,
        badge: isParallel ? '182 GB/s' : '0 GB/s',
        rows: [
          { kind: 'kv', key: 'Slope', value: isParallel ? '+8ch DDR5-4800' : 'Unallocated', tone: isParallel ? 'green' : 'muted' },
          { kind: 'meter', value: isParallel ? 0.96 : 0.02, tone: isParallel ? 'green' : 'slate' },
        ],
      },
      'os-policy': {
        tone: 'blue',
        rows: [
          {
            kind: 'code',
            text: compact
              ? 'Next lever after NUMA: cache blocking ↑ I'
              : 'Next lever once at 372 GB/s roof: tile in L2/L3 to raise I toward Ib=8.26',
            tone: 'blue',
          },
        ],
      },
      'roof-meter': {
        tone: isParallel ? 'green' : 'amber',
        emphasis: true,
        meter: { value: isParallel ? 0.97 : 0.38, tone: isParallel ? 'green' : 'amber' },
        rows: [
          {
            kind: 'kv',
            key: 'R = B · I',
            value: isParallel ? '90.8 GF/s (2-socket DRAM)' : '35.0 GF/s (1-socket / UPI)',
            tone: isParallel ? 'green' : 'amber',
            highlight: true,
          },
        ],
      },
    },
    wires: {
      ...baseWires,
      'local-0': { visible: true, active: true, tone: isParallel ? 'green' : 'amber', drawProgress: 1 },
      'local-1': { visible: isParallel, active: true, tone: 'green', drawProgress: 1 },
      'upi-0-to-1': { visible: !isParallel, active: !isParallel, faultMark: !isParallel, tone: 'coral', drawProgress: 1 },
    },
    packets: [],
    pins: [
      {
        id: 'pin-roof',
        target: 'roof-meter',
        label: isParallel ? '2.59× Roofline jump' : 'Toggle Parallel + close ↑',
        tone: isParallel ? 'green' : 'amber',
        align: 'top-right',
      },
    ],
  }
}

export const numaStageSpec: SchematicStageSpec<NumaEntity, NumaWire, never, NumaVariant> = {
  id: 'numa-first-touch',
  svgTitle: 'Dual-socket NUMA First-Touch, UPI contention, and Roofline bandwidth ceilings',
  svgDesc:
    'Interactive schematic comparing serial Core 0 page initialization and cross-socket UPI stalls against parallel First-Touch + OMP_PROC_BIND=close across two 32-core Xeon NUMA domains.',
  wideSize: { w: 900, h: 334 },
  compactSize: { w: 380, h: 526 },
  entities: numaEntities,
  wires: numaWires,
  maxPackets: ['p-ft0', 'p-ft1', 'p-l0', 'p-l1', 'p-upi', 'p-m0', 'p-m1', 'p-f0', 'p-f1', 'p-fupi'],
  maxPins: ['pin-bal', 'pin-trap', 'pin-2s', 'pin-upi', 'pin-1s', 'pin-rem', 'pin-fix', 'pin-roof'],
  evaluate: evaluateNumaFrame,
}
