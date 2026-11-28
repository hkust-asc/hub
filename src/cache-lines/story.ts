import type {
  SchematicStageFrame,
  SchematicStageSpec,
  StageEntitySpec,
  StagePartInfo,
  StageStepDef,
  StageWireSpec,
} from '../stage/types.ts'

export type CacheVariant = 'ijk' | 'ikj'

export type CacheEntity =
  | 'dram'
  | 'line-b0'
  | 'line-b1'
  | 'line-b2'
  | 'cpu'
  | 'l1-slot'
  | 'reg-a'
  | 'fma-unit'

export type CacheWire =
  | 'bus-b0'
  | 'bus-b1'
  | 'bus-b2'
  | 'l1-to-fma'
  | 'reg-to-fma'

export const cacheSteps: readonly StageStepDef[] = [
  { id: 'layout', label: 'Row-major 64B', beatDurationMs: 1100 },
  { id: 'first-load', label: 'First miss', beatDurationMs: 1200 },
  { id: 'next-iter', label: 'Next step', beatDurationMs: 1350 },
  { id: 'eviction', label: 'Reuse vs evict', beatDurationMs: 1300 },
  { id: 'roofline', label: '8× traffic gap', beatDurationMs: 1250 },
]

const partDetails: Record<CacheEntity, StagePartInfo> = {
  dram: {
    name: 'Host DDR5 memory (row-major B)',
    role: 'Off-chip main memory',
    detail: 'C stores 2D arrays row by row. Every off-chip read bursts a fixed 64-byte cache line (8 contiguous FP64 doubles), never a lone 8-byte element.',
  },
  'line-b0': {
    name: 'Cache line 0 · B[0][0..7]',
    role: '64-byte row slice (8 × FP64)',
    detail: 'Contains B[0][0] through B[0][7] at contiguous 8-byte offsets (+0 B to +56 B). Touching B[0][0] fetches all eight values together.',
  },
  'line-b1': {
    name: 'Cache line 1 · B[1][0..7]',
    role: 'Next matrix row (+N doubles away)',
    detail: 'Starts N doubles after B[0][0] (16 KB away when N = 2048). Column stride (ijk) jumps here on k = 1 while 7 doubles of Line 0 sit unused.',
  },
  'line-b2': {
    name: 'Cache line 2 · B[2][0..7]',
    role: 'Row k = 2 (+2N doubles away)',
    detail: 'Another 64-byte burst triggered on k = 2 under column stride. Row stream (ikj) leaves k = 1 and k = 2 untouched until row k = 0 finishes.',
  },
  cpu: {
    name: 'CPU core · L1d + registers + FMA',
    role: 'On-die execution & cache hierarchy',
    detail: 'Arithmetic units run in picoseconds when operands hit 32 KB L1 data cache or registers, and stall hundreds of cycles on off-chip DRAM misses.',
  },
  'l1-slot': {
    name: '32 KB L1 data cache slot',
    role: '64-byte line buffer',
    detail: 'Holds recently fetched 64-byte lines. Unit-stride j loops score 7 L1 hits after 1 miss; large stride-N k loops evict lines before column j + 1 returns.',
  },
  'reg-a': {
    name: 'Scalar register (A[i][k])',
    role: 'Zero-latency operand reuse',
    detail: 'In ikj order, a = A[i][k] is loaded once into a CPU register and broadcast across the entire inner j loop without rereading memory.',
  },
  'fma-unit': {
    name: 'SIMD FMA pipeline (C[i][j] += A·B)',
    role: 'Fused multiply-add execution',
    detail: 'Computes identical 2N³ FLOPs in both loop orders, but only approaches peak GFLOP/s when unit-stride L1 hits keep its vector lanes fed.',
  },
}

export const cacheEntities: readonly StageEntitySpec<CacheEntity>[] = [
  {
    id: 'dram',
    kind: 'plinth',
    kicker: 'OFF-CHIP · DDR5',
    compactKicker: 'DDR5',
    title: 'Row-major B',
    wide: { x: 16, y: 16, w: 344, h: 288 },
    compact: { x: 10, y: 8, w: 360, h: 214 },
    part: partDetails.dram,
  },
  {
    id: 'line-b0',
    kind: 'card',
    parent: 'dram',
    title: 'Line 0 · B[0][0..7]',
    compactTitle: 'B[0][0..7]',
    wide: { x: 14, y: 48, w: 316, h: 68 },
    compact: { x: 10, y: 40, w: 328, h: 50 },
    maxRows: 1,
    part: partDetails['line-b0'],
  },
  {
    id: 'line-b1',
    kind: 'card',
    parent: 'dram',
    title: 'Line 1 · B[1][0..7]',
    compactTitle: 'B[1][0..7]',
    wide: { x: 14, y: 126, w: 316, h: 68 },
    compact: { x: 10, y: 96, w: 328, h: 50 },
    maxRows: 1,
    part: partDetails['line-b1'],
  },
  {
    id: 'line-b2',
    kind: 'card',
    parent: 'dram',
    title: 'Line 2 · B[2][0..7]',
    compactTitle: 'B[2][0..7]',
    wide: { x: 14, y: 204, w: 316, h: 68 },
    compact: { x: 10, y: 152, w: 328, h: 50 },
    maxRows: 1,
    part: partDetails['line-b2'],
  },
  {
    id: 'cpu',
    kind: 'plinth',
    kicker: 'ON-DIE · CORE 0',
    compactKicker: 'CORE 0',
    title: 'L1d + SIMD FMA',
    compactTitle: 'L1d + FMA',
    wide: { x: 452, y: 16, w: 432, h: 288 },
    compact: { x: 10, y: 244, w: 360, h: 192 },
    part: partDetails.cpu,
  },
  {
    id: 'l1-slot',
    kind: 'card',
    parent: 'cpu',
    kicker: 'L1 DATA CACHE',
    compactKicker: 'L1 CACHE',
    title: '64 B line slot',
    compactTitle: '64 B line',
    wide: { x: 14, y: 48, w: 196, h: 144 },
    compact: { x: 8, y: 40, w: 174, h: 138 },
    maxRows: 3,
    part: partDetails['l1-slot'],
  },
  {
    id: 'reg-a',
    kind: 'brick',
    parent: 'cpu',
    title: 'Reg A[i][k]',
    compactTitle: 'Reg A',
    wide: { x: 14, y: 210, w: 196, h: 58 },
    compact: { x: 192, y: 40, w: 160, h: 46 },
    part: partDetails['reg-a'],
  },
  {
    id: 'fma-unit',
    kind: 'card',
    parent: 'cpu',
    kicker: 'FMA PIPELINE',
    compactKicker: 'FMA LANE',
    title: 'C[i][j] += A·B',
    compactTitle: 'C += A·B',
    wide: { x: 232, y: 68, w: 186, h: 168 },
    compact: { x: 192, y: 94, w: 160, h: 84 },
    maxRows: 2,
    part: partDetails['fma-unit'],
  },
]

export const cacheWires: readonly StageWireSpec<CacheWire, CacheEntity>[] = [
  {
    id: 'bus-b0',
    kind: 'data',
    tone: 'green',
    from: { id: 'line-b0', port: 'e' },
    to: { id: 'l1-slot', port: 'w', offset: -26 },
    part: {
      name: 'DDR5 burst · Line 0 (64 B)',
      role: 'Memory controller transfer',
      detail: 'Moves 64 contiguous bytes (B[0][0..7]) across the memory bus whenever B[0][0] misses in cache.',
    },
  },
  {
    id: 'bus-b1',
    kind: 'data',
    tone: 'amber',
    from: { id: 'line-b1', port: 'e' },
    to: { id: 'l1-slot', port: 'w' },
    part: {
      name: 'DDR5 burst · Line 1 (64 B)',
      role: 'Stride-N cache miss',
      detail: 'Triggered immediately on k = 1 in column-stride ijk order because B[1][0] lies N doubles past B[0][0].',
    },
  },
  {
    id: 'bus-b2',
    kind: 'data',
    tone: 'amber',
    from: { id: 'line-b2', port: 'e' },
    to: { id: 'l1-slot', port: 'w', offset: 26 },
    part: {
      name: 'DDR5 burst · Line 2 (64 B)',
      role: 'Repeated stride-N miss',
      detail: 'Each inner k step in ijk pulls another 64 B line for one 8 B scalar, saturating memory bandwidth.',
    },
  },
  {
    id: 'l1-to-fma',
    kind: 'data',
    tone: 'green',
    from: { id: 'l1-slot', port: 'e' },
    to: { id: 'fma-unit', port: 'w', offset: -14 },
    part: {
      name: 'L1d → FMA operand feed',
      role: 'On-die cache read (~4–5 cycles)',
      detail: 'Feeds B[i/k][j] from L1 cache into the FMA units. In ikj order, 1 DRAM fill powers 8 consecutive L1 reads.',
    },
  },
  {
    id: 'reg-to-fma',
    kind: 'control',
    tone: 'blue',
    from: { id: 'reg-a', port: 'e' },
    to: { id: 'fma-unit', port: 's' },
    part: {
      name: 'Register A[i][k] broadcast',
      role: 'Scalar register feed (0 DRAM bytes)',
      detail: 'Holds A[0][0] in a core register across j = 0..7 in ikj order, instead of advancing k every step.',
    },
  },
]

function compactBusOverrides(channelX: number, startY: number) {
  return {
    toOverride: { id: 'l1-slot', port: 'n' as const },
    compactViaOverride: [
      [channelX, startY],
      [channelX, 232],
      [105, 232],
    ] as const,
  }
}

export function evaluateCacheFrame(
  stepIndex: number,
  beatProgress: number,
  variant: CacheVariant,
  compact: boolean,
): SchematicStageFrame<CacheEntity, CacheWire, never> {
  const isIkj = variant === 'ikj'
  const bus0Compact = compact ? compactBusOverrides(364, 73) : {}
  const bus1Compact = compact ? compactBusOverrides(359, 129) : {}
  const bus2Compact = compact ? compactBusOverrides(354, 185) : {}
  const l1FmaCompact = compact
    ? {
        fromOverride: { id: 'l1-slot', port: 'e' as const, offset: 28 },
        toOverride: { id: 'fma-unit', port: 'w' as const },
      }
    : {}
  const regFmaCompact = compact
    ? {
        fromOverride: { id: 'reg-a', port: 's' as const },
        toOverride: { id: 'fma-unit', port: 'n' as const },
      }
    : {}

  if (stepIndex === 0) {
    return {
      title: 'C stores rows contiguously in 64-byte cache lines',
      body: 'In C/C++, B[k][j] lays out each row sequentially in DDR5. Memory controllers never fetch a lone 8-byte double—every off-chip read bursts a 64-byte cache line holding 8 adjacent FP64 values.',
      panel: {
        label: isIkj ? 'Reordered C loop (ikj)' : 'Naive C loop (ijk)',
        command: isIkj
          ? 'memset(C, 0, bytes); for (i) for (k) { a = A[i*N+k]; for (j) C[i*N+j] += a * B[k*N+j]; }'
          : 'for (i) for (j) { sum = 0; for (k) sum += A[i*N+k] * B[k*N+j]; C[i*N+j] = sum; }',
        lines: [
          {
            text: isIkj
              ? 'Inner j steps B[k*N + j] by +1 double (+8 B contiguous)'
              : 'Inner k steps B[k*N + j] by +N doubles (+16 KB jump at N=2048)',
            tone: isIkj ? 'green' : 'amber',
          },
        ],
      },
      changes: [
        { kind: 'add', text: 'Each DDR5 row slice packs 8 contiguous FP64 values (64 B)' },
        { kind: 'change', text: 'Both ijk and ikj execute identical 2N³ FLOPs—only access order differs' },
      ],
      hud: [
        { label: 'Loop order', value: isIkj ? 'ikj (row stream)' : 'ijk (col stride)', tone: isIkj ? 'good' : 'warn' },
        { label: 'Cache line', value: '64 B (8 × FP64)', tone: 'neutral' },
        { label: 'Inner stride', value: isIkj ? '+1 (+8 B)' : '+N (+16 KB)', tone: isIkj ? 'good' : 'warn' },
      ],
      entities: {
        dram: {
          tone: 'blue',
          emphasis: true,
          subtitle: '64 B / line',
        },
        'line-b0': {
          tone: 'blue',
          emphasis: true,
          badge: '64 B',
          rows: [
            {
              kind: 'code',
              text: compact ? '8 × FP64 · row k=0' : '8 × FP64 contiguous (+0 .. +56 B)',
              tone: 'blue',
            },
          ],
        },
        'line-b1': {
          tone: 'slate',
          badge: '64 B',
          rows: [
            {
              kind: 'code',
              text: compact ? '+N doubles · row k=1' : 'Starts +N doubles away (row k=1)',
              tone: 'slate',
            },
          ],
        },
        'line-b2': {
          tone: 'slate',
          badge: '64 B',
          rows: [
            {
              kind: 'code',
              text: compact ? '+2N doubles · row k=2' : 'Starts +2N doubles away (row k=2)',
              tone: 'slate',
            },
          ],
        },
        cpu: {
          tone: 'slate',
          led: 'off',
          subtitle: isIkj ? 'ikj order' : 'ijk order',
        },
        'l1-slot': {
          tone: 'slate',
          rows: [
            { kind: 'kv', key: 'State', value: 'Cold (empty)', tone: 'slate' },
            { kind: 'kv', key: 'Line size', value: '8 × FP64', tone: 'slate' },
          ],
        },
        'reg-a': {
          tone: 'slate',
          subtitle: isIkj ? 'a = A[0][0]' : 'A[0][k]',
        },
        'fma-unit': {
          tone: 'slate',
          rows: [
            { kind: 'kv', key: 'Inner', value: isIkj ? 'j = 0..N-1' : 'k = 0..N-1', tone: isIkj ? 'green' : 'amber' },
            { kind: 'kv', key: 'Stride', value: isIkj ? 'B +1 (8 B)' : 'B +N (row jump)', tone: isIkj ? 'green' : 'amber' },
          ],
        },
      },
      wires: {
        'bus-b0': { visible: false, ...bus0Compact },
        'bus-b1': { visible: false, ...bus1Compact },
        'bus-b2': { visible: false, ...bus2Compact },
        'l1-to-fma': { visible: false, ...l1FmaCompact },
        'reg-to-fma': { visible: false, ...regFmaCompact },
      },
      packets: [],
      pins: [],
    }
  }

  if (stepIndex === 1) {
    return {
      title: 'First read of B[0][0] pulls all 64 bytes into L1d',
      body: 'Requesting B[0][0] misses the cold L1 data cache. The memory controller transfers the entire 64-byte line B[0][0..7] onto the core, so B[0][1..7] now sit beside it in L1d for free.',
      panel: {
        label: 'First iteration (i=0, k=0, j=0)',
        command: 'C[0] += A[0] * B[0]; // cold miss fetches B[0..7]',
        lines: [
          { text: 'DDR5 → L1d: 64 B transferred (B[0][0] through B[0][7])', tone: 'green' },
        ],
      },
      changes: [
        { kind: 'add', text: 'Fetched Line 0 (B[0][0..7], 64 B) from DDR5 into 32 KB L1d' },
        { kind: 'add', text: 'Loaded A[0][0] into scalar register and ran first FMA' },
      ],
      hud: [
        { label: 'DRAM bursts', value: '1 × 64 B', tone: 'good' },
        { label: 'Line 0 used', value: '1 / 8 FP64', tone: 'neutral' },
        { label: 'Waiting in L1d', value: 'B[0][1..7] ready', tone: 'good' },
      ],
      entities: {
        dram: { tone: 'green', subtitle: '1 × 64 B read' },
        'line-b0': {
          tone: 'green',
          emphasis: true,
          badge: 'MISS → 64 B',
          rows: [
            {
              kind: 'kv',
              key: 'Burst',
              value: compact ? 'B[0][0..7] → L1' : 'All 8 doubles B[0][0..7] → L1d',
              tone: 'green',
              highlight: true,
            },
          ],
        },
        'line-b1': {
          tone: 'slate',
          dimmed: true,
          badge: 'idle',
          rows: [{ kind: 'code', text: 'Untouched on first read', tone: 'slate' }],
        },
        'line-b2': {
          tone: 'slate',
          dimmed: true,
          badge: 'idle',
          rows: [{ kind: 'code', text: 'Untouched on first read', tone: 'slate' }],
        },
        cpu: { tone: 'green', led: 'active', subtitle: '1 miss' },
        'l1-slot': {
          tone: 'green',
          emphasis: true,
          badge: 'Line 0',
          rows: [
            { kind: 'kv', key: 'Cached', value: 'B[0][0..7]', tone: 'green', highlight: true },
            { kind: 'meter', value: 0.125, label: '1 / 8 used so far', tone: 'blue' },
          ],
        },
        'reg-a': {
          tone: 'blue',
          subtitle: 'A[0][0]',
          meter: { value: 1, tone: 'blue' },
        },
        'fma-unit': {
          tone: 'green',
          rows: [
            { kind: 'code', text: 'A[0][0] * B[0][0]', tone: 'green' },
            { kind: 'kv', key: 'Ready', value: 'B[0][1..7] in L1', tone: 'blue' },
          ],
        },
      },
      wires: {
        'bus-b0': { visible: true, active: true, tone: 'green', drawProgress: beatProgress, ...bus0Compact },
        'bus-b1': { visible: false, ...bus1Compact },
        'bus-b2': { visible: false, ...bus2Compact },
        'l1-to-fma': { visible: true, active: true, tone: 'green', ...l1FmaCompact },
        'reg-to-fma': { visible: true, active: true, tone: 'blue', ...regFmaCompact },
      },
      packets: beatProgress < 1
        ? [{ id: 'pkt-b0', wire: 'bus-b0', progress: beatProgress, badge: '64 B · B[0][0..7]', tone: 'green' }]
        : [],
      pins: [],
    }
  }

  if (stepIndex === 2) {
    if (!isIkj) {
      return {
        title: 'Column stride (ijk): k = 1, 2 jumps +N and misses every time',
        body: 'Because k is the inner loop, the next read asks for B[1][0], then B[2][0]—each N doubles further in memory. Every step misses L1 and bursts another 64-byte line just to extract 1 double.',
        panel: {
          label: 'Stride-N inner loop (k = 0..2)',
          command: 'sum += A[k] * B[k * N + 0]; // jumps +N doubles each k',
          lines: [
            { text: '3 consecutive L1 misses: 192 B moved for only 24 B of math', tone: 'amber' },
          ],
        },
        changes: [
          { kind: 'add', text: 'Fetched Line 1 (k=1) and Line 2 (k=2) across DDR5 bus (192 B total)' },
          { kind: 'change', text: '21 of 24 fetched FP64 values sit unused while FMA waits on DRAM' },
        ],
        hud: [
          { label: 'DRAM bursts', value: '3 × 64 B (192 B)', tone: 'warn' },
          { label: 'Line used', value: '1 / 8 (12.5%)', tone: 'warn' },
          { label: 'FMA lane', value: 'Stalled on DDR5', tone: 'warn' },
        ],
        entities: {
          dram: { tone: 'amber', emphasis: true, subtitle: '3 × 64 B bursts' },
          'line-b0': {
            tone: 'amber',
            badge: '1/8 used',
            rows: [
              {
                kind: 'kv',
                key: 'k=0',
                value: compact ? 'B[0][0] · 7 unused' : 'Used B[0][0] only · 7 unused',
                tone: 'amber',
                highlight: true,
              },
            ],
          },
          'line-b1': {
            tone: 'amber',
            emphasis: true,
            badge: '1/8 used',
            rows: [
              {
                kind: 'kv',
                key: 'k=1',
                value: compact ? 'B[1][0] · +N miss' : 'Stride +N miss · 7 unused',
                tone: 'amber',
                highlight: true,
              },
            ],
          },
          'line-b2': {
            tone: 'amber',
            emphasis: true,
            badge: '1/8 used',
            rows: [
              {
                kind: 'kv',
                key: 'k=2',
                value: compact ? 'B[2][0] · +N miss' : 'Stride +N miss · 7 unused',
                tone: 'amber',
                highlight: true,
              },
            ],
          },
          cpu: { tone: 'amber', led: 'warn', subtitle: '3 misses / 3 FMAs' },
          'l1-slot': {
            tone: 'amber',
            emphasis: true,
            badge: '12.5%',
            rows: [
              { kind: 'kv', key: 'Stride', value: '+N doubles', tone: 'amber', highlight: true },
              { kind: 'meter', value: 0.125, label: '1 / 8 FP64 used', tone: 'amber' },
            ],
          },
          'reg-a': {
            tone: 'amber',
            subtitle: 'k = 0→1→2',
            meter: { value: 0.35, tone: 'amber' },
          },
          'fma-unit': {
            tone: 'amber',
            rows: [
              { kind: 'kv', key: 'State', value: 'Waiting on DRAM', tone: 'amber', highlight: true },
              { kind: 'code', text: '192 B for 3 FMAs', tone: 'amber' },
            ],
          },
        },
        wires: {
          'bus-b0': { visible: true, active: false, tone: 'amber', ...bus0Compact },
          'bus-b1': { visible: true, active: true, tone: 'amber', drawProgress: beatProgress, ...bus1Compact },
          'bus-b2': { visible: true, active: true, tone: 'amber', drawProgress: beatProgress, ...bus2Compact },
          'l1-to-fma': { visible: true, active: true, tone: 'amber', ...l1FmaCompact },
          'reg-to-fma': { visible: true, active: true, tone: 'amber', ...regFmaCompact },
        },
        packets: beatProgress < 1
          ? [
              { id: 'pkt-b1', wire: 'bus-b1', progress: beatProgress, badge: '64 B (k=1)', tone: 'amber' },
              { id: 'pkt-b2', wire: 'bus-b2', progress: Math.max(0, beatProgress * 0.9), badge: '64 B (k=2)', tone: 'amber' },
            ]
          : [],
        pins: [],
      }
    }

    return {
      title: 'Row stream (ikj): j = 1..7 hits L1 seven times in a row',
      body: 'With k fixed at 0, scalar a = A[0][0] stays pinned in a register while inner j walks B[0][1], B[0][2], … B[0][7]. Every element is already waiting in L1d—zero new DRAM bursts.',
      panel: {
        label: 'Unit-stride inner loop (j = 0..7)',
        command: 'for (int j = 0; j < 8; j++) C[j] += a * B[j];',
        lines: [
          { text: '1 DRAM miss + 7 L1 hits = 64 B moved for 8 FMAs', tone: 'green' },
        ],
      },
      changes: [
        { kind: 'change', text: '7 consecutive L1 hits consume all 8 doubles of Line 0 (0 new DRAM bytes)' },
        { kind: 'change', text: 'Scalar A[0][0] reused from register across j = 0..7' },
      ],
      hud: [
        { label: 'DRAM bursts', value: 'Still 1 × 64 B', tone: 'good' },
        { label: 'Line 0 used', value: '8 / 8 (100%)', tone: 'good' },
        { label: 'FMA lane', value: 'Fed from L1d', tone: 'good' },
      ],
      entities: {
        dram: { tone: 'slate', subtitle: '0 new bursts' },
        'line-b0': {
          tone: 'green',
          badge: '8/8 used',
          rows: [
            {
              kind: 'kv',
              key: 'k=0',
              value: compact ? '1 fill → 8 FMAs' : 'Fetched once → serves j=0..7',
              tone: 'green',
              highlight: true,
            },
          ],
        },
        'line-b1': {
          tone: 'slate',
          dimmed: true,
          badge: 'quiet',
          rows: [{ kind: 'code', text: 'Waits for outer k=1', tone: 'slate' }],
        },
        'line-b2': {
          tone: 'slate',
          dimmed: true,
          badge: 'quiet',
          rows: [{ kind: 'code', text: 'Waits for outer k=2', tone: 'slate' }],
        },
        cpu: { tone: 'green', led: 'active', subtitle: '7 L1 hits!' },
        'l1-slot': {
          tone: 'green',
          emphasis: true,
          badge: '100%',
          rows: [
            { kind: 'kv', key: 'j=1..7', value: '7 L1 hits (0 DRAM)', tone: 'green', highlight: true },
            { kind: 'meter', value: 1, label: '8 / 8 FP64 used', tone: 'green' },
          ],
        },
        'reg-a': {
          tone: 'blue',
          emphasis: true,
          subtitle: 'Pinned A[0][0]',
          meter: { value: 1, tone: 'blue' },
        },
        'fma-unit': {
          tone: 'green',
          emphasis: true,
          rows: [
            { kind: 'kv', key: 'Feed', value: 'L1 + SIMD stream', tone: 'green', highlight: true },
            { kind: 'code', text: '64 B for 8 FMAs', tone: 'green' },
          ],
        },
      },
      wires: {
        'bus-b0': { visible: true, active: false, tone: 'green', ...bus0Compact },
        'bus-b1': { visible: false, ...bus1Compact },
        'bus-b2': { visible: false, ...bus2Compact },
        'l1-to-fma': { visible: true, active: true, tone: 'green', drawProgress: beatProgress, ...l1FmaCompact },
        'reg-to-fma': { visible: true, active: true, tone: 'blue', ...regFmaCompact },
      },
      packets: beatProgress < 1
        ? [{ id: 'pkt-l1-hits', wire: 'l1-to-fma', progress: beatProgress, badge: '7 L1 hits', tone: 'green' }]
        : [],
      pins: [],
    }
  }

  if (stepIndex === 3) {
    if (!isIkj) {
      return {
        title: 'Why L1 cannot save B[0][1..7] for the next column j = 1',
        body: 'At N = 2048, one column sweep touches 2048 cache lines (128 KB)—four times larger than a 32 KB L1d cache. Line 0 is evicted from L1d long before k finishes, so column j = 1 must reload Line 0 from slower cache/DRAM levels (and off-chip DDR5 once sweeps exceed lower caches).',
        panel: {
          label: 'Column j = 1 starts over',
          command: 'for (k = 0; k < 2048; k++) sum += A[k] * B[k*2048 + 1];',
          lines: [
            { text: 'B[0][1] misses L1d again—its earlier 64 B line was evicted', tone: 'coral' },
          ],
        },
        changes: [
          { kind: 'remove', text: 'Evicted Line 0 from 32 KB L1d before column j=0 finished 2048 rows' },
          { kind: 'add', text: 'Reloaded Line 0 into L1d on j=1 (8× L1 fills; DDR5 misses when sweeps exceed lower caches)' },
        ],
        hud: [
          { label: 'Col footprint', value: '128 KB > 32 KB L1d', tone: 'bad' },
          { label: 'Line 0 fate', value: 'Evicted < j=1', tone: 'bad' },
          { label: 'L1 line fills', value: '8× reloaded', tone: 'bad' },
        ],
        entities: {
          dram: { tone: 'coral', emphasis: true, subtitle: 'Re-fetched on j=1' },
          'line-b0': {
            tone: 'coral',
            emphasis: true,
            badge: 'RE-FETCH',
            rows: [
              {
                kind: 'kv',
                key: 'j=1',
                value: compact ? 'Fetched again!' : 'Evicted! Fetched again for B[0][1]',
                tone: 'coral',
                highlight: true,
              },
            ],
          },
          'line-b1': {
            tone: 'amber',
            badge: 'RE-FETCH',
            rows: [{ kind: 'code', text: compact ? 'k=0..2047 > 32 KB' : '2048 lines = 128 KB > 32 KB L1d', tone: 'amber' }],
          },
          'line-b2': {
            tone: 'amber',
            badge: 'RE-FETCH',
            rows: [{ kind: 'code', text: compact ? '8× total reads' : 'Every column j reloads Line 0..N', tone: 'amber' }],
          },
          cpu: { tone: 'coral', led: 'warn', subtitle: 'Capacity miss' },
          'l1-slot': {
            tone: 'coral',
            emphasis: true,
            dashed: true,
            badge: 'EVICTED',
            rows: [
              { kind: 'kv', key: 'Line 0', value: 'Pushed out < j=1', tone: 'coral', highlight: true },
              { kind: 'meter', value: 0.125, label: '7 doubles lost', tone: 'coral' },
            ],
          },
          'reg-a': {
            tone: 'amber',
            subtitle: 'Reloads A[0][k]',
            meter: { value: 0.25, tone: 'amber' },
          },
          'fma-unit': {
            tone: 'coral',
            rows: [
              { kind: 'kv', key: 'Penalty', value: '8× B traffic', tone: 'coral', highlight: true },
              { kind: 'code', text: 'B[0][1] misses again', tone: 'coral' },
            ],
          },
        },
        wires: {
          'bus-b0': { visible: true, active: true, tone: 'coral', faultMark: true, drawProgress: beatProgress, ...bus0Compact },
          'bus-b1': { visible: true, active: false, tone: 'amber', ...bus1Compact },
          'bus-b2': { visible: true, active: false, tone: 'amber', ...bus2Compact },
          'l1-to-fma': { visible: true, active: false, tone: 'coral', ...l1FmaCompact },
          'reg-to-fma': { visible: true, active: false, tone: 'amber', ...regFmaCompact },
        },
        packets: beatProgress < 1
          ? [{ id: 'pkt-refetch', wire: 'bus-b0', progress: beatProgress, badge: 'Re-fetch Line 0', tone: 'coral' }]
          : [],
        pins: [],
      }
    }

    return {
      title: 'Outer k = 1 advances cleanly with C[0][0..7] hot in L1',
      body: 'Only after Line 0 is 100% used does k advance to 1, streaming Line 1 (B[1][0..7]) sequentially while C[0][0..7] accumulates in L1 cache without off-chip write thrashing.',
      panel: {
        label: 'Next k slice (k = 1)',
        command: 'double a = A[0*N + 1]; for (j) C[j] += a * B[1*N + j];',
        lines: [
          { text: 'Line 0 retired at 8/8 efficiency; Line 1 streams next', tone: 'green' },
        ],
      },
      changes: [
        { kind: 'change', text: 'Retired Line 0 after using all 8 FP64 values (0 wasted bytes)' },
        { kind: 'add', text: 'Streamed Line 1 (B[1][0..7]) while keeping C[0][0..7] hot in L1d' },
      ],
      hud: [
        { label: 'Eviction waste', value: '0 bytes lost', tone: 'good' },
        { label: 'Accumulator', value: 'C[0][0..7] in L1d', tone: 'good' },
        { label: 'B reads / row', value: '1× (no re-fetch)', tone: 'good' },
      ],
      entities: {
        dram: { tone: 'green', subtitle: 'Sequential rows' },
        'line-b0': {
          tone: 'green',
          badge: 'DONE 8/8',
          rows: [
            {
              kind: 'kv',
              key: 'k=0',
              value: compact ? '100% consumed' : 'All 8 doubles used before eviction',
              tone: 'green',
            },
          ],
        },
        'line-b1': {
          tone: 'green',
          emphasis: true,
          badge: 'NEXT 64 B',
          rows: [
            {
              kind: 'kv',
              key: 'k=1',
              value: compact ? 'Streams B[1][0..7]' : 'Outer k=1 now streams B[1][0..7]',
              tone: 'green',
              highlight: true,
            },
          ],
        },
        'line-b2': {
          tone: 'slate',
          dimmed: true,
          badge: 'queued',
          rows: [{ kind: 'code', text: 'Hardware prefetcher ready', tone: 'slate' }],
        },
        cpu: { tone: 'green', led: 'active', subtitle: 'C[0][0..7] in L1' },
        'l1-slot': {
          tone: 'green',
          emphasis: true,
          badge: 'REUSED',
          rows: [
            { kind: 'kv', key: 'Row C', value: 'C[0][0..7] stays hot', tone: 'green', highlight: true },
            { kind: 'meter', value: 1, label: 'Zero wasted bytes', tone: 'green' },
          ],
        },
        'reg-a': {
          tone: 'blue',
          subtitle: 'Next: A[0][1]',
          meter: { value: 1, tone: 'blue' },
        },
        'fma-unit': {
          tone: 'green',
          emphasis: true,
          rows: [
            { kind: 'kv', key: 'Traffic', value: '1× B reads', tone: 'green', highlight: true },
            { kind: 'code', text: 'C[0][j] += a*B[1][j]', tone: 'green' },
          ],
        },
      },
      wires: {
        'bus-b0': { visible: false, ...bus0Compact },
        'bus-b1': { visible: true, active: true, tone: 'green', drawProgress: beatProgress, ...bus1Compact },
        'bus-b2': { visible: false, ...bus2Compact },
        'l1-to-fma': { visible: true, active: true, tone: 'green', ...l1FmaCompact },
        'reg-to-fma': { visible: true, active: true, tone: 'blue', ...regFmaCompact },
      },
      packets: beatProgress < 1
        ? [{ id: 'pkt-k1', wire: 'bus-b1', progress: beatProgress, badge: '64 B · B[1][0..7]', tone: 'green' }]
        : [],
      pins: [],
    }
  }

  // Step 4: Roofline & traffic summary
  if (!isIkj) {
    return {
      title: 'Memory wall: same 2N³ FLOPs, 8× the cache-line traffic',
      body: 'Naive ijk loads 64 bytes into L1d for every single 8-byte B double, wasting 7 of 8 values per fill; once sweeps overflow lower caches too, FMA units stall under the DRAM bandwidth roof. Switch to Row stream (ikj) above to compare.',
      panel: {
        label: 'Compare against ikj locally',
        command: 'gcc -O3 -std=c11 gemm.c -o gemm && ./gemm --order ijk',
        lines: [
          { text: 'Toggle "Row stream (ikj)" in the stage toolbar to see the fix', tone: 'blue' },
        ],
      },
      changes: [
        { kind: 'change', text: 'Only 12.5% of each 64 B B-line fill feeds FMA; hierarchy/DRAM bandwidth caps GFLOP/s' },
        { kind: 'change', text: 'Switch Loop order to Row stream (ikj) to compare identical 2N³ math' },
      ],
      hud: [
        { label: 'Total math', value: '2N³ FLOPs', tone: 'neutral' },
        { label: 'Line efficiency', value: '12.5% (1 / 8)', tone: 'warn' },
        { label: 'Roofline', value: 'Memory-bound', tone: 'warn' },
      ],
      entities: {
        dram: { tone: 'amber', emphasis: true, subtitle: 'Memory-bound' },
        'line-b0': {
          tone: 'amber',
          badge: '8 B / 64 B',
          rows: [{ kind: 'kv', key: 'Cost', value: compact ? '64 B per 1 FMA' : '64 B line fill per 1 B[k][j]', tone: 'amber', highlight: true }],
        },
        'line-b1': {
          tone: 'amber',
          badge: '8 B / 64 B',
          rows: [{ kind: 'code', text: '7 / 8 bytes wasted (87.5%)', tone: 'amber' }],
        },
        'line-b2': {
          tone: 'amber',
          badge: '8 B / 64 B',
          rows: [{ kind: 'code', text: 'Toggle Row stream (ikj) ↑', tone: 'blue' }],
        },
        cpu: { tone: 'amber', emphasis: true, led: 'warn', subtitle: 'FMA starved' },
        'l1-slot': {
          tone: 'amber',
          badge: '12.5%',
          rows: [
            { kind: 'kv', key: 'Bound', value: 'DRAM bandwidth', tone: 'amber', highlight: true },
            { kind: 'meter', value: 0.125, label: '1 / 8 line efficiency', tone: 'amber' },
          ],
        },
        'reg-a': {
          tone: 'amber',
          subtitle: 'Scalar dot-prod',
          meter: { value: 0.3, tone: 'amber' },
        },
        'fma-unit': {
          tone: 'amber',
          rows: [
            { kind: 'kv', key: 'FLOPs', value: 'Same 2N³ math', tone: 'slate' },
            { kind: 'kv', key: 'Speed', value: 'Stalled on DDR5', tone: 'amber', highlight: true },
          ],
        },
      },
      wires: {
        'bus-b0': { visible: true, active: true, tone: 'amber', ...bus0Compact },
        'bus-b1': { visible: true, active: true, tone: 'amber', ...bus1Compact },
        'bus-b2': { visible: true, active: true, tone: 'amber', ...bus2Compact },
        'l1-to-fma': { visible: true, active: false, tone: 'amber', ...l1FmaCompact },
        'reg-to-fma': { visible: true, active: false, tone: 'amber', ...regFmaCompact },
      },
      packets: [],
      pins: [],
    }
  }

  return {
    title: 'Roofline payoff: 8× fewer B line fills unlock SIMD compute',
    body: 'Reordering two loop headers keeps the exact same 2N³ FLOPs and FP64 result while cutting B-matrix L1 line fills by 8× (streaming sequentially from DRAM) and letting -O3 vectorize the contiguous j loop.',
    panel: {
      label: 'Measure locally on Stage 1',
      command: 'gcc -O3 -std=c11 gemm.c -o gemm && ./gemm --order ikj',
      lines: [
        { text: 'Verify max |C_ikj - C_ijk| < 1e-12 alongside GFLOP/s', tone: 'green' },
      ],
    },
    changes: [
      { kind: 'change', text: '100% cache-line utilization cuts B-matrix L1 line fills by 8×' },
      { kind: 'add', text: 'Contiguous j loop unlocks compiler SIMD vectorization (-O3)' },
    ],
    hud: [
      { label: 'Total math', value: '2N³ FLOPs', tone: 'neutral' },
      { label: 'Line efficiency', value: '100% (8 / 8)', tone: 'good' },
      { label: 'Wall speedup', value: '5–10× faster', tone: 'good' },
    ],
    entities: {
      dram: { tone: 'green', emphasis: true, subtitle: 'Sequential stream' },
      'line-b0': {
        tone: 'green',
        badge: '64 B / 64 B',
        rows: [{ kind: 'kv', key: 'Cost', value: compact ? '64 B per 8 FMAs' : '64 B line fill feeds 8 B[k][j]', tone: 'green', highlight: true }],
      },
      'line-b1': {
        tone: 'green',
        badge: '64 B / 64 B',
        rows: [{ kind: 'code', text: 'Sequential prefetch friendly', tone: 'green' }],
      },
      'line-b2': {
        tone: 'green',
        badge: '64 B / 64 B',
        rows: [{ kind: 'code', text: 'Vectorizes inner j loop (SIMD)', tone: 'green' }],
      },
      cpu: { tone: 'green', emphasis: true, led: 'on', subtitle: 'Compute-fed' },
      'l1-slot': {
        tone: 'green',
        badge: '100%',
        rows: [
          { kind: 'kv', key: 'Hits', value: '7 / 8 from L1d', tone: 'green', highlight: true },
          { kind: 'meter', value: 1, label: '8 / 8 line efficiency', tone: 'green' },
        ],
      },
      'reg-a': {
        tone: 'blue',
        subtitle: 'Broadcast A[i][k]',
        meter: { value: 1, tone: 'blue' },
      },
      'fma-unit': {
        tone: 'green',
        rows: [
          { kind: 'kv', key: 'FLOPs', value: 'Same 2N³ math', tone: 'slate' },
          { kind: 'kv', key: 'Speed', value: '5–10× faster wall', tone: 'green', highlight: true },
        ],
      },
    },
    wires: {
      'bus-b0': { visible: true, active: true, tone: 'green', ...bus0Compact },
      'bus-b1': { visible: false, ...bus1Compact },
      'bus-b2': { visible: false, ...bus2Compact },
      'l1-to-fma': { visible: true, active: true, tone: 'green', ...l1FmaCompact },
      'reg-to-fma': { visible: true, active: true, tone: 'blue', ...regFmaCompact },
    },
    packets: [],
    pins: [],
  }
}

export const cacheStageSpec: SchematicStageSpec<CacheEntity, CacheWire, never, CacheVariant> = {
  id: 'cache-lines',
  svgTitle: '64-byte cache lines and matrix loop order',
  svgDesc: 'Compares column-stride ijk versus unit-stride ikj matrix multiplication across 64-byte DDR5 cache lines, L1 data cache, scalar registers, and SIMD FMA lanes.',
  wideSize: { w: 900, h: 320 },
  compactSize: { w: 380, h: 444 },
  entities: cacheEntities,
  wires: cacheWires,
  maxPackets: ['pkt-b0', 'pkt-b1', 'pkt-b2', 'pkt-l1-hits', 'pkt-refetch', 'pkt-k1'],
  maxPins: [],
  evaluate: evaluateCacheFrame,
}
