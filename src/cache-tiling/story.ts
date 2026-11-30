import type {
  SchematicStageFrame,
  SchematicStageSpec,
  StageEntitySpec,
  StagePartInfo,
  StageStepDef,
  StageWireSpec,
} from '../stage/types.ts'

export type TilingVariant = 'unblocked' | 'tiled'

export type TilingEntity =
  | 'mem-hier'
  | 'dram-mat'
  | 'l2-bank'
  | 'core'
  | 'l1d-cache'
  | 'simd-fma'
  | 'tile-policy'
  | 'roof-ridge'

export type TilingWire =
  | 'ddr-to-l2'
  | 'l2-to-l1d'
  | 'l1d-spill'
  | 'l1d-to-simd'

export const tilingSteps: readonly StageStepDef[] = [
  { id: 'ikj-spill', label: 'ikj capacity wall', beatDurationMs: 1150 },
  { id: 'tile-b32', label: 'Tile B = 32 fit', beatDurationMs: 1250 },
  { id: 'tile-goldilocks', label: 'B = 128 spill vs 32', beatDurationMs: 1250 },
  { id: 'cross-ridge', label: 'Crossing Ridge I*', beatDurationMs: 1200 },
  { id: 'simd128-peak', label: 'SIMD128 vector peak', beatDurationMs: 1200 },
]

const partDetails: Record<TilingEntity, StagePartInfo> = {
  'mem-hier': {
    name: 'Off-core memory hierarchy · DDR5 & 2 MiB L2',
    role: 'Backing matrices A, B, C & L1d capacity overflow path',
    detail: 'At N ≥ 256 (3 × 256² × 8 B = 1.5 MiB; 96 MiB at N = 2048), full FP64 matrices exceed the 48 KiB L1d cache. Every L1d capacity eviction refetches 64 B lines from L2 (~12–14 cycles) or DDR5 (~82 ns).',
  },
  'dram-mat': {
    name: 'Full N×N matrices A, B, C (FP64 / FP32)',
    role: 'Row-major storage in DDR5 / outer memory',
    detail: 'Unblocked ikj sweeps all N² elements of B per row of A. Loop tiling partitions A, B, and C into B×B submatrices so each submatrix is reused B times before advancing.',
  },
  'l2-bank': {
    name: 'Per-core 2 MiB L2 cache',
    role: 'Backing cache (~12–14 cycle latency)',
    detail: 'Catches L1d capacity spills when unblocked rows or oversized tiles (e.g. Tile B = 128 → 384 KiB > 48 KiB L1d) overflow L1d, throttling vector FMA feed.',
  },
  core: {
    name: 'CPU Core · 48 KiB L1d + v128 SIMD FMA',
    role: 'On-die cache blocking & packed vector execution',
    detail: 'Xeon Gold 6448Y cores (and modern desktop cores) pair a 48 KiB L1d cache (~4–5 cycles) with packed SIMD FMA pipelines (modeled in the browser via freestanding Wasm SIMD128 v128 lanes).',
  },
  'l1d-cache': {
    name: '48 KiB L1 data cache (tile working set)',
    role: 'Target residency window: 3 × B² × s ≤ 48 KiB',
    detail: 'At Tile B = 32 in FP64, three 32×32 tiles (A_tile + B_tile + C_tile) occupy 3 × 1024 × 8 B = 24 KiB (12 KiB in FP32)—comfortably inside 48 KiB L1d with room for prefetching.',
  },
  'simd-fma': {
    name: '8 × v128 register tile & SIMD128 FMA lanes',
    role: 'Packed f64x2 (2 lanes) & f32x4 (4 lanes) compute roof',
    detail: 'Accumulates a 4×4 (FP64) or 4×8 (FP32) micro-tile in 8 × 128-bit registers across k. Vector lanes only reach peak GFLOP/s once L1d tiling pushes operational intensity I past Ridge Point I*.',
  },
  'tile-policy': {
    name: 'Loop nest & tile footprint (3 × B² × 8 B)',
    role: '6-loop cache blocking (kk, ii, jj) + register micro-kernel',
    detail: 'Controls reuse factor B: unblocked ikj streams all of B every row (I ≈ 1.0 FLOP/B); Tile B = 32 reuses each L1d element 32×; Tile B = 128 (384 KiB) overflows 48 KiB L1d.',
  },
  'roof-ridge': {
    name: 'Stage 1 Roofline · Lever 2 (pushing I past Ridge I*)',
    role: 'R ≤ min(P_peak, B_mem · I) where I* = P_peak / B_mem',
    detail: 'Lab 1 lifted the memory ceiling B_mem for a fixed-I stencil (0.25 FLOP/B). Lab 2 holds B_mem fixed and uses L1d tiling to push GEMM intensity I rightward past I* into the compute-bound regime.',
  },
}

export const tilingEntities: readonly StageEntitySpec<TilingEntity>[] = [
  {
    id: 'mem-hier',
    kind: 'plinth',
    kicker: 'BACKING · DDR5 & 2 MIB L2',
    compactKicker: 'DDR5 & 2 MIB L2',
    title: 'Matrices & L2 Backing',
    compactTitle: 'DDR5 & L2',
    wide: { x: 16, y: 14, w: 392, h: 214 },
    compact: { x: 10, y: 8, w: 360, h: 174 },
    part: partDetails['mem-hier'],
  },
  {
    id: 'dram-mat',
    kind: 'card',
    parent: 'mem-hier',
    kicker: 'MATRICES A, B',
    compactKicker: 'DDR5 A, B',
    title: 'N×N panels',
    compactTitle: 'N×N panels',
    wide: { x: 12, y: 46, w: 176, h: 154 },
    compact: { x: 8, y: 44, w: 166, h: 120 },
    maxRows: 2,
    part: partDetails['dram-mat'],
  },
  {
    id: 'l2-bank',
    kind: 'card',
    parent: 'mem-hier',
    kicker: '2 MIB L2',
    compactKicker: '2 MIB L2',
    title: 'L2 cache',
    compactTitle: 'L2 cache',
    wide: { x: 204, y: 46, w: 176, h: 154 },
    compact: { x: 186, y: 44, w: 166, h: 120 },
    maxRows: 2,
    part: partDetails['l2-bank'],
  },
  {
    id: 'core',
    kind: 'plinth',
    kicker: 'CORE · 48 KIB L1D + SIMD128',
    compactKicker: 'CORE · L1D + SIMD',
    title: 'L1d Tile & Vector FMA',
    compactTitle: '48K L1d & SIMD',
    wide: { x: 492, y: 14, w: 392, h: 214 },
    compact: { x: 10, y: 200, w: 360, h: 174 },
    part: partDetails.core,
  },
  {
    id: 'l1d-cache',
    kind: 'card',
    parent: 'core',
    kicker: '48 KIB L1D',
    compactKicker: '48K L1D',
    title: 'L1d tiles',
    compactTitle: 'L1d tiles',
    wide: { x: 12, y: 46, w: 176, h: 154 },
    compact: { x: 8, y: 44, w: 166, h: 120 },
    maxRows: 2,
    part: partDetails['l1d-cache'],
  },
  {
    id: 'simd-fma',
    kind: 'card',
    parent: 'core',
    kicker: 'SIMD128',
    compactKicker: 'SIMD128',
    title: 'v128 + FMA',
    compactTitle: 'v128 + FMA',
    wide: { x: 204, y: 46, w: 176, h: 154 },
    compact: { x: 186, y: 44, w: 166, h: 120 },
    maxRows: 2,
    part: partDetails['simd-fma'],
  },
  {
    id: 'tile-policy',
    kind: 'card',
    kicker: 'TILE FOOTPRINT · 3 × B² × 8 B',
    compactKicker: 'TILE FOOTPRINT',
    title: 'Blocking & reuse',
    compactTitle: 'Tile geometry',
    wide: { x: 16, y: 244, w: 422, h: 76 },
    compact: { x: 10, y: 386, w: 360, h: 62 },
    maxRows: 1,
    part: partDetails['tile-policy'],
  },
  {
    id: 'roof-ridge',
    kind: 'card',
    kicker: 'ROOFLINE LEVER 2 · SHIFT I > I*',
    compactKicker: 'ROOFLINE (I VS I*)',
    title: 'Ridge Point I* & roof',
    compactTitle: 'Ridge Point I*',
    wide: { x: 462, y: 244, w: 422, h: 76 },
    compact: { x: 10, y: 456, w: 360, h: 62 },
    maxRows: 1,
    part: partDetails['roof-ridge'],
  },
]

export const tilingWires: readonly StageWireSpec<TilingWire, TilingEntity>[] = [
  {
    id: 'ddr-to-l2',
    kind: 'data',
    tone: 'amber',
    from: { id: 'dram-mat', port: 'e' },
    to: { id: 'l2-bank', port: 'w' },
    part: {
      name: 'DDR5 → L2 matrix fill',
      role: 'Off-chip 64-byte cache-line stream',
      detail: 'Fetches submatrix rows from DDR5 into L2. Unblocked ikj re-streams all N² doubles of B for every row i of A; Tile B = 32 cuts off-chip B reloads by 32×.',
    },
  },
  {
    id: 'l2-to-l1d',
    kind: 'data',
    tone: 'green',
    from: { id: 'l2-bank', port: 'e', offset: -18 },
    to: { id: 'l1d-cache', port: 'w', offset: -18 },
    compactVia: [
      [279, 191],
      [101, 191],
    ],
    part: {
      name: 'L2 → 48 KiB L1d tile load',
      role: 'Stages 32×32 submatrices (24 KiB FP64)',
      detail: 'Loads A_tile and B_tile into the 48 KiB L1d cache once per kk step, then serves 32× inner-loop hits without returning to L2.',
    },
  },
  {
    id: 'l1d-spill',
    kind: 'fault',
    tone: 'coral',
    from: { id: 'l1d-cache', port: 'w', offset: 22 },
    to: { id: 'l2-bank', port: 'e', offset: 22 },
    compactVia: [
      [133, 195],
      [247, 195],
    ],
    part: {
      name: 'L1d capacity eviction (> 48 KiB)',
      role: 'Working-set overflow into L2 / DDR5',
      detail: 'Occurs when unblocked ikj sweeps all N² doubles of B (512 KiB at N = 256; 32 MiB at N = 2048) or when oversized Tile B = 128 (384 KiB) exceeds 48 KiB L1d.',
    },
  },
  {
    id: 'l1d-to-simd',
    kind: 'data',
    tone: 'green',
    from: { id: 'l1d-cache', port: 'e' },
    to: { id: 'simd-fma', port: 'w' },
    part: {
      name: '48 KiB L1d → v128 SIMD FMA feed',
      role: '4-cycle on-die operand stream (32× reuse)',
      detail: 'Streams contiguous B_tile rows and splatted A_tile scalars straight from L1d into 8 × v128 vector accumulators so SIMD FMA units run without memory stalls.',
    },
  },
]

function baseTilingWires(compact: boolean): Record<
  TilingWire,
  {
    visible: boolean
    fromOverride?: { id: string; port: 'n' | 's' | 'e' | 'w'; offset?: number }
    toOverride?: { id: string; port: 'n' | 's' | 'e' | 'w'; offset?: number }
  }
> {
  const l2ToL1Compact = compact
    ? {
        fromOverride: { id: 'l2-bank', port: 's' as const },
        toOverride: { id: 'l1d-cache', port: 'n' as const },
      }
    : {}
  const spillCompact = compact
    ? {
        fromOverride: { id: 'l1d-cache', port: 'n' as const, offset: 32 },
        toOverride: { id: 'l2-bank', port: 's' as const, offset: -32 },
      }
    : {}
  return {
    'ddr-to-l2': { visible: false },
    'l2-to-l1d': { visible: false, ...l2ToL1Compact },
    'l1d-spill': { visible: false, ...spillCompact },
    'l1d-to-simd': { visible: false },
  }
}

export function evaluateTilingFrame(
  stepIndex: number,
  beatProgress: number,
  variant: TilingVariant,
  compact: boolean,
): SchematicStageFrame<TilingEntity, TilingWire, never> {
  const isTiled = variant === 'tiled'
  const baseWires = baseTilingWires(compact)
  const prog = Math.max(0, Math.min(1, beatProgress))
  const inFlight = prog > 0.04 && prog < 0.98

  if (stepIndex === 0) {
    return {
      eyebrow: 'Step 01 · Why unit-stride ikj still hits a capacity wall',
      title: isTiled
        ? 'Preview: 32×32 blocking stops full-matrix B sweeps from evicting L1d'
        : 'Unblocked ikj streams all of B (512 KiB–32 MiB) through 48 KiB L1d every row',
      body: isTiled
        ? 'Instead of marching k across all N rows of B before advancing i, blocking cuts A, B, and C into 32×32 tiles (24 KiB total) so B_tile stays inside 48 KiB L1d across 32 rows of A.'
        : 'Reordering ijk → ikj fixes spatial locality (100% of each 64 B line is used), yet as N grows (N = 256 → 512 KiB B; N = 2048 → 32 MiB B), sweeping k = 0..N−1 flushes the 48 KiB L1d cache 10–680× before row i + 1 can reuse B[0][j].',
      panel: {
        label: isTiled ? 'Blocked 6-loop preview (B = 32)' : 'Unblocked reordered_ikj capacity thrash',
        command: isTiled
          ? 'for (ii=0; ii<N; ii+=32) for (kk=0; kk<N; kk+=32) for (jj=0; jj<N; jj+=32) /* 24 KiB */'
          : 'for (i=0; i<N; i++) for (k=0; k<N; k++) for (j=0; j<N; j++) C[i][j] += A[i][k]*B[k][j];',
        lines: [
          {
            text: isTiled
              ? 'Working set: 3 × 32² × 8 B = 24.0 KiB ≤ 48 KiB L1d (zero capacity spills)'
              : 'N = 256: B is 512 KiB (> 10× L1d) · N = 2048: B is 32 MiB → I stuck near ~1.0 FLOP/B',
            tone: isTiled ? 'green' : 'coral',
          },
        ],
      },
      changes: isTiled
        ? [
            { kind: 'add', text: '32×32 sub-blocks bound active footprint to 24 KiB inside 48 KiB L1d' },
            { kind: 'remove', text: 'Eliminated full-matrix B eviction between consecutive i rows' },
          ]
        : [
            { kind: 'change', text: 'Unit-stride j uses full 64 B lines, yet full B (N²×8 B) overflows 48 KiB L1d' },
            { kind: 'add', text: 'Every i-row re-streams B from L2/DDR5, trapping GEMM at I ≈ 1.0 FLOP/B (< I*)' },
          ],
      hud: [
        { label: 'Loop nest', value: isTiled ? 'Tiled (B = 32)' : 'Unblocked ikj', tone: isTiled ? 'good' : 'warn' },
        { label: 'Active footprint', value: isTiled ? '24 KiB (≤ 48 KiB)' : '512 KiB–32 MiB', tone: isTiled ? 'good' : 'bad' },
        { label: 'B reuse in L1d', value: isTiled ? '32× per load' : '1× (evicted!)', tone: isTiled ? 'good' : 'bad' },
      ],
      entities: {
        'mem-hier': { tone: isTiled ? 'green' : 'coral', emphasis: true, led: isTiled ? 'active' : 'warn', subtitle: isTiled ? 'Tile loads' : 'Re-streamed!' },
        'dram-mat': {
          tone: isTiled ? 'green' : 'amber',
          badge: isTiled ? 'TILES' : 'N×N',
          rows: [
            { kind: 'kv', key: 'Size B', value: isTiled ? '8 KiB tile' : '≥512 KiB', tone: isTiled ? 'green' : 'coral', highlight: !isTiled },
            { kind: 'kv', key: 'Sweeps', value: isTiled ? 'N/32 passes' : 'Every i row', tone: isTiled ? 'green' : 'amber' },
          ],
        },
        'l2-bank': {
          tone: isTiled ? 'slate' : 'coral',
          emphasis: !isTiled,
          badge: isTiled ? 'QUIET' : 'SPILL',
          rows: [
            { kind: 'kv', key: 'Flow', value: isTiled ? 'Cold tiles' : 'Full B loop', tone: isTiled ? 'green' : 'coral' },
            { kind: 'meter', value: isTiled ? 0.18 : 0.94, tone: isTiled ? 'green' : 'coral' },
          ],
        },
        core: { tone: isTiled ? 'green' : 'amber', emphasis: true, led: 'active', subtitle: '48 KiB L1d' },
        'l1d-cache': {
          tone: isTiled ? 'green' : 'coral',
          emphasis: true,
          badge: isTiled ? '24 KIB' : 'SPILL',
          rows: [
            { kind: 'kv', key: 'Load', value: isTiled ? '24 / 48 KiB' : '>10× cap!', tone: isTiled ? 'green' : 'coral', highlight: true },
            { kind: 'meter', value: isTiled ? 0.5 : 1.0, tone: isTiled ? 'green' : 'coral' },
          ],
        },
        'simd-fma': {
          tone: isTiled ? 'green' : 'amber',
          badge: isTiled ? 'FED' : 'IDLE',
          rows: [
            { kind: 'kv', key: 'Keep', value: isTiled ? '3 tiles hot' : 'C[i] only', tone: isTiled ? 'green' : 'amber' },
            { kind: 'kv', key: 'Wait', value: isTiled ? '~4 cyc L1d' : 'L2 / DRAM', tone: isTiled ? 'green' : 'coral' },
          ],
        },
        'tile-policy': {
          tone: isTiled ? 'green' : 'coral',
          rows: [
            {
              kind: 'code',
              text: compact
                ? (isTiled ? '3×32²×8B = 24 KiB ≤ 48 KiB' : 'ikj: N²×8B > 48 KiB L1d')
                : (isTiled ? '3 × 32² × 8 B = 24 KiB fits 48 KiB L1d' : 'ikj sweeps full B (N²×8 B) → evicts L1d'),
              tone: isTiled ? 'green' : 'coral',
            },
          ],
        },
        'roof-ridge': {
          tone: isTiled ? 'green' : 'amber',
          rows: [
            { kind: 'kv', key: 'Regime', value: isTiled ? 'Shifts I → I*' : 'I ≈ 1.0 (< I*)', tone: isTiled ? 'green' : 'amber' },
          ],
        },
      },
      wires: {
        ...baseWires,
        'ddr-to-l2': { visible: true, active: !isTiled, tone: isTiled ? 'green' : 'amber', drawProgress: prog },
        'l2-to-l1d': { ...baseWires['l2-to-l1d'], visible: true, active: true, tone: isTiled ? 'green' : 'amber', drawProgress: prog },
        'l1d-spill': { ...baseWires['l1d-spill'], visible: !isTiled, active: !isTiled, faultMark: !isTiled, tone: 'coral', drawProgress: prog },
        'l1d-to-simd': { visible: true, active: isTiled, tone: isTiled ? 'green' : 'amber', drawProgress: prog },
      },
      packets: inFlight
        ? isTiled
          ? [
              { id: 'p-load', wire: 'l2-to-l1d', badge: '24 KiB', tone: 'green', progress: prog },
              { id: 'p-fma', wire: 'l1d-to-simd', badge: '32× hit', tone: 'green', progress: prog },
            ]
          : [
              { id: 'p-ddr', wire: 'ddr-to-l2', badge: 'full B', tone: 'amber', progress: prog },
              { id: 'p-spill', wire: 'l1d-spill', badge: 'evict!', tone: 'coral', progress: prog },
            ]
        : [],
      pins: [
        {
          id: 'pin-s1',
          target: 'tile-policy',
          label: isTiled ? '24 KiB fits 48 KiB L1d' : 'Full B evicts 48 KiB L1d!',
          tone: isTiled ? 'green' : 'coral',
          align: 'top-right',
        },
      ],
    }
  }

  if (stepIndex === 1) {
    return {
      eyebrow: 'Step 02 · Sizing Tile B for the 48 KiB L1d budget',
      title: isTiled
        ? 'Tile B = 32 (3 × 32² × 8 B = 24 KiB) locks A, B, and C tiles in L1d'
        : 'Compare: without B = 32 blocking, only 1 row of C stays in L1d',
      body: isTiled
        ? 'Three 32×32 FP64 tiles (A_tile + B_tile + C_tile) need 3 × 1024 × 8 B = 24 KiB (12 KiB in FP32)—half of the 48 KiB L1d cache, leaving headroom for stack, prefetchers, and set associativity while reusing every scalar 32 times.'
        : 'Without submatrix blocking, ikj holds one row C[i][0..N) in L1d while streaming B[k][0..N) past it once. Toggle Tiled B = 32 above to stage 8 KiB A_tile + 8 KiB B_tile + 8 KiB C_tile = 24 KiB inside 48 KiB L1d.',
      panel: {
        label: 'L1d cache capacity inequality (FP64 = 8 B, FP32 = 4 B)',
        command: '3 × B² × sizeof(double) = 3 × 32² × 8 B = 24,576 B (24 KiB ≤ 48 KiB L1d)',
        lines: [
          {
            text: isTiled
              ? '2 × 32³ = 65,536 FLOPs executed per 24 KiB tile trio before advancing kk!'
              : 'Unblocked ikj: 2 FLOPs per streamed B[k][j] double → 16×–32× more L1d misses',
            tone: isTiled ? 'green' : 'amber',
          },
        ],
      },
      changes: isTiled
        ? [
            { kind: 'add', text: 'Staged A_tile (8 KiB) + B_tile (8 KiB) + C_tile (8 KiB) = 24 KiB in L1d' },
            { kind: 'change', text: 'Each loaded FP64 element participates in 32 FMAs before eviction' },
          ]
        : [
            { kind: 'change', text: 'Row strip 1×N fails to bound B’s k-dimension footprint inside 48 KiB' },
            { kind: 'add', text: 'Toggle Tiled B = 32 to apply the 3 × B² × 8 B ≤ 48 KiB working-set rule' },
          ],
      hud: [
        { label: 'Formula 3·B²·8B', value: isTiled ? '24.0 KiB (B = 32)' : 'Unbounded (ikj)', tone: isTiled ? 'good' : 'warn' },
        { label: 'L1d occupancy', value: isTiled ? '50% of 48 KiB' : '>100% (spills)', tone: isTiled ? 'good' : 'bad' },
        { label: 'Tile FLOPs', value: isTiled ? '65,536 / tile trio' : 'No k-block reuse', tone: isTiled ? 'good' : 'warn' },
      ],
      entities: {
        'mem-hier': { tone: isTiled ? 'slate' : 'amber', dimmed: isTiled, led: isTiled ? 'on' : 'warn', subtitle: isTiled ? '1 load / 32×' : 'Streaming B' },
        'dram-mat': {
          tone: isTiled ? 'slate' : 'amber',
          dimmed: isTiled,
          badge: isTiled ? '32×32' : '1×N',
          rows: [
            { kind: 'kv', key: 'Patch', value: isTiled ? '32×32 (8K)' : '1×N strip', tone: isTiled ? 'green' : 'amber' },
            { kind: 'kv', key: 'Step', value: isTiled ? 'kk += 32' : 'k += 1', tone: isTiled ? 'green' : 'amber' },
          ],
        },
        'l2-bank': {
          tone: isTiled ? 'slate' : 'coral',
          dimmed: isTiled,
          badge: isTiled ? 'CALM' : 'BUSY',
          rows: [
            { kind: 'kv', key: 'Misses', value: isTiled ? 'Cold edges' : 'Every B row', tone: isTiled ? 'green' : 'coral' },
            { kind: 'meter', value: isTiled ? 0.14 : 0.88, tone: isTiled ? 'green' : 'coral' },
          ],
        },
        core: { tone: 'green', emphasis: true, led: 'active', subtitle: isTiled ? '24 KiB hot' : 'Toggle B=32 ↑' },
        'l1d-cache': {
          tone: isTiled ? 'green' : 'amber',
          emphasis: true,
          badge: isTiled ? '24 KIB' : 'NO TILE',
          rows: [
            { kind: 'kv', key: '3 tiles', value: isTiled ? '24 / 48 KiB' : 'B > 48 KiB', tone: isTiled ? 'green' : 'coral', highlight: true },
            { kind: 'meter', value: isTiled ? 0.5 : 1.0, tone: isTiled ? 'green' : 'coral' },
          ],
        },
        'simd-fma': {
          tone: isTiled ? 'green' : 'amber',
          emphasis: isTiled,
          badge: isTiled ? '32× HIT' : '1× READ',
          rows: [
            { kind: 'kv', key: 'FLOPs', value: isTiled ? '65.5k / tile' : '2N / row', tone: isTiled ? 'green' : 'amber' },
            { kind: 'kv', key: 'Feed', value: isTiled ? '~4 cyc L1d' : '~14 cyc L2', tone: isTiled ? 'green' : 'amber' },
          ],
        },
        'tile-policy': {
          tone: isTiled ? 'green' : 'amber',
          rows: [
            {
              kind: 'code',
              text: compact
                ? 'FP64: 24 KiB · FP32: 12 KiB (≤ 48K)'
                : 'Tile B = 32 → 24 KiB FP64 / 12 KiB FP32 (≤ 48 KiB L1d)',
              tone: isTiled ? 'green' : 'amber',
            },
          ],
        },
        'roof-ridge': {
          tone: isTiled ? 'green' : 'amber',
          rows: [
            { kind: 'kv', key: 'Traffic', value: isTiled ? '16×–32× fewer misses' : 'Toggle Tiled B = 32 ↑', tone: isTiled ? 'green' : 'amber', highlight: isTiled },
          ],
        },
      },
      wires: {
        ...baseWires,
        'l2-to-l1d': { ...baseWires['l2-to-l1d'], visible: true, active: !isTiled, tone: isTiled ? 'green' : 'amber', drawProgress: prog },
        'l1d-spill': { ...baseWires['l1d-spill'], visible: !isTiled, active: !isTiled, faultMark: !isTiled, tone: 'coral', drawProgress: prog },
        'l1d-to-simd': { visible: true, active: true, tone: isTiled ? 'green' : 'amber', drawProgress: prog },
      },
      packets: inFlight
        ? isTiled
          ? [{ id: 'p-fma', wire: 'l1d-to-simd', badge: '24 KiB hot', tone: 'green', progress: prog }]
          : [
              { id: 'p-load', wire: 'l2-to-l1d', badge: 'miss', tone: 'amber', progress: prog },
              { id: 'p-spill', wire: 'l1d-spill', badge: 'evict', tone: 'coral', progress: prog },
            ]
        : [],
      pins: [
        {
          id: 'pin-s2',
          target: 'tile-policy',
          label: isTiled ? '3 × 32² × 8B = 24 KiB ✓' : 'Toggle Tiled B = 32 ↑',
          tone: isTiled ? 'green' : 'amber',
          align: 'top-right',
        },
      ],
    }
  }

  if (stepIndex === 2) {
    return {
      eyebrow: 'Step 03 · Goldilocks tile sizing (B = 128 overflow vs. B = 32 fit)',
      variantLabels: {
        unblocked: 'Spill B = 128 (384 KiB)',
        tiled: 'Fit B = 32 (24 KiB)',
      },
      title: isTiled
        ? 'Tile B = 32 stays inside 48 KiB L1d and avoids L2 capacity thrashing'
        : 'Oversized Tile B = 128 (384 KiB) overflows 48 KiB L1d by 8× and spills to L2',
      body: isTiled
        ? 'Shrinking B from 128 back to 32 drops the 3-tile footprint 16× (384 KiB → 24 KiB). All three tiles stay hot inside 48 KiB L1d, eliminating L2 capacity misses—the exact inflection you measure in the GEMM Roofline Lab.'
        : 'Bigger tiles are not monotonically faster! Setting Tile B = 128 balloons the three FP64 tiles to 3 × 128² × 8 B = 384 KiB—8× larger than 48 KiB L1d—so tiles evict each other into L2 (~14 cycles) mid-loop. Toggle Fit B = 32 (24 KiB) to compare.',
      panel: {
        label: isTiled ? 'Goldilocks L1d tile (B = 32 → 24.0 KiB)' : 'Oversized tile regression (B = 128 → 384.0 KiB > 48 KiB L1d)',
        command: isTiled
          ? 'gemm_bench -k tiled_b32 --tile 32 --n 256 /* 24.0 KiB ≤ 48 KiB L1d ✓ */'
          : 'gemm_bench -k tiled_b32 --tile 128 --n 256 /* 384.0 KiB > 48 KiB L1d → L2 spill! */',
        lines: [
          {
            text: isTiled
              ? 'locality="l1-tiled-block" · 24.0 KiB fits 48 KiB L1d → high sustained GFLOP/s'
              : 'locality="l1-spill-to-l2" · 384.0 KiB spills 48 KiB L1d → throughput regresses!',
            tone: isTiled ? 'green' : 'coral',
          },
        ],
      },
      changes: isTiled
        ? [
            { kind: 'remove', text: 'Eliminated 384 KiB → L2 capacity thrashing by sizing B = 32 (24 KiB)' },
            { kind: 'add', text: 'Restored ~4-cycle L1d hit rate across the entire kk×ii×jj tile loop' },
          ]
        : [
            { kind: 'add', text: 'Tile B = 128 demands 384 KiB (8× over the 48 KiB L1d ceiling)' },
            { kind: 'change', text: 'Capacity misses spill back to 2 MiB L2, throttling FMA operand delivery' },
          ],
      hud: [
        { label: 'Tile knob B', value: isTiled ? 'B = 32 (optimal)' : 'B = 128 (too big)', tone: isTiled ? 'good' : 'bad' },
        { label: '3-tile bytes', value: isTiled ? '24.0 KiB (≤ 48 KiB)' : '384.0 KiB (8× L1d!)', tone: isTiled ? 'good' : 'bad' },
        { label: 'Backing hit', value: isTiled ? 'L1d (~4 cycles)' : 'L2 spill (~14 cyc)', tone: isTiled ? 'good' : 'warn' },
      ],
      entities: {
        'mem-hier': { tone: isTiled ? 'slate' : 'coral', emphasis: !isTiled, led: isTiled ? 'on' : 'warn', subtitle: isTiled ? 'L2 idle' : '384K in L2!' },
        'dram-mat': {
          tone: 'slate',
          dimmed: true,
          badge: 'N≥256',
          rows: [
            { kind: 'kv', key: 'Total', value: '1.5 MiB', tone: 'slate' },
            { kind: 'kv', key: 'Tile B', value: isTiled ? '32×32' : '128×128', tone: isTiled ? 'green' : 'coral' },
          ],
        },
        'l2-bank': {
          tone: isTiled ? 'slate' : 'coral',
          emphasis: !isTiled,
          badge: isTiled ? 'CLEAN' : 'SPILL',
          rows: [
            { kind: 'kv', key: 'Spill', value: isTiled ? '0 KiB' : '384 KiB!', tone: isTiled ? 'green' : 'coral', highlight: !isTiled },
            { kind: 'meter', value: isTiled ? 0.12 : 0.85, tone: isTiled ? 'green' : 'coral' },
          ],
        },
        core: { tone: isTiled ? 'green' : 'coral', emphasis: true, led: isTiled ? 'active' : 'warn', subtitle: isTiled ? 'Fits 48K L1d' : 'L1d thrash!' },
        'l1d-cache': {
          tone: isTiled ? 'green' : 'coral',
          emphasis: true,
          badge: isTiled ? '50%' : '8× CAP',
          rows: [
            { kind: 'kv', key: 'Used', value: isTiled ? '24 / 48 KiB' : '384 KiB!', tone: isTiled ? 'green' : 'coral', highlight: true },
            { kind: 'meter', value: isTiled ? 0.5 : 1.0, tone: isTiled ? 'green' : 'coral' },
          ],
        },
        'simd-fma': {
          tone: isTiled ? 'green' : 'amber',
          badge: isTiled ? 'FAST' : 'SLOW',
          rows: [
            { kind: 'kv', key: 'From', value: isTiled ? '48 KiB L1d' : '2 MiB L2', tone: isTiled ? 'green' : 'coral' },
            { kind: 'kv', key: 'Rate', value: isTiled ? 'Peak tile' : 'Regresses', tone: isTiled ? 'green' : 'amber' },
          ],
        },
        'tile-policy': {
          tone: isTiled ? 'green' : 'coral',
          rows: [
            {
              kind: 'code',
              text: compact
                ? (isTiled ? 'B=32: 24 KiB ≤ 48 KiB ✓' : 'B=128: 384 KiB > 48 KiB ✗')
                : (isTiled ? 'Goldilocks rule: 3·B²·s ≤ 0.5–0.75 × L1d' : 'B = 128 → 384 KiB overflows 48 KiB L1d!'),
              tone: isTiled ? 'green' : 'coral',
            },
          ],
        },
        'roof-ridge': {
          tone: isTiled ? 'green' : 'amber',
          rows: [
            { kind: 'kv', key: 'Effect', value: isTiled ? 'High I (L1d-resident)' : 'L2 spill drops GFLOP/s', tone: isTiled ? 'green' : 'coral' },
          ],
        },
      },
      wires: {
        ...baseWires,
        'l2-to-l1d': { ...baseWires['l2-to-l1d'], visible: true, active: true, tone: isTiled ? 'green' : 'coral', drawProgress: prog },
        'l1d-spill': { ...baseWires['l1d-spill'], visible: !isTiled, active: !isTiled, faultMark: !isTiled, tone: 'coral', drawProgress: prog },
        'l1d-to-simd': { visible: true, active: true, tone: isTiled ? 'green' : 'amber', drawProgress: prog },
      },
      packets: inFlight
        ? isTiled
          ? [{ id: 'p-fma', wire: 'l1d-to-simd', badge: '24 KiB L1d', tone: 'green', progress: prog }]
          : [
              { id: 'p-load', wire: 'l2-to-l1d', badge: '384 KiB', tone: 'coral', progress: prog },
              { id: 'p-spill', wire: 'l1d-spill', badge: 'L2 spill', tone: 'coral', progress: prog },
            ]
        : [],
      pins: [
        {
          id: 'pin-s3',
          target: 'tile-policy',
          label: isTiled ? 'Sweet spot: B = 32' : '384 KiB spills to L2!',
          tone: isTiled ? 'green' : 'coral',
          align: 'top-right',
        },
      ],
    }
  }

  if (stepIndex === 3) {
    return {
      eyebrow: 'Step 04 · Roofline Lever 2: pushing I rightward past Ridge Point I*',
      title: isTiled
        ? 'L1d + register blocking pushes intensity I past Ridge Point I* onto the compute roof'
        : 'Unblocked GEMM sits left of Ridge Point I* on the sloped memory ceiling',
      body: isTiled
        ? 'Whereas Lab 1 lifted the memory ceiling B for a fixed-I stencil (0.25 FLOP/B), GEMM performs 2N³ FLOPs on 3N² elements. Blocking B = 32 in L1d + 2×2/4×4 registers cuts backing traffic ~16×–32×, pushing I rightward past Ridge Point I* = P_peak / B into the green compute-bound zone.'
        : 'On R ≤ min(P_peak, B · I), naive_ijk (~0.25 FLOP/B) and unblocked ikj (~1.0 FLOP/B) both sit left of Ridge Point I* (~8.3 FLOP/B on dual Xeon DDR5). As long as I < I*, memory bandwidth caps GFLOP/s. Toggle Tiled B = 32 to cross I*.',
      panel: {
        label: 'Two orthogonal Roofline levers (M04)',
        command: 'R ≤ min(P_peak, B · I)   where   Ridge Point I* = P_peak / B',
        lines: [
          {
            text: isTiled
              ? 'Lever 2 (GEMM tiling): I ≈ 0.25 → ~10.7+ FLOP/B (> I*) → compute-bound roof unlocked!'
              : 'Left of I*: naive_ijk (I ≈ 0.25) & reordered_ikj (I ≈ 1.0) hit the B · I memory slope',
            tone: isTiled ? 'green' : 'amber',
          },
        ],
      },
      changes: isTiled
        ? [
            { kind: 'add', text: '32× tile reuse raises operational intensity I from ~1.0 to > 10 FLOP/B' },
            { kind: 'change', text: 'Crossed Ridge Point I* from memory-bandwidth bound to compute bound' },
          ]
        : [
            { kind: 'change', text: 'At I ≈ 1.0 FLOP/B (< I*), arithmetic pipelines sit idle ~88% of cycles' },
            { kind: 'add', text: 'Toggle Tiled B = 32 to shift GEMM horizontally across Ridge Point I*' },
          ],
      hud: [
        { label: 'Intensity I', value: isTiled ? '~10.7+ FLOP/B (> I*)' : '~1.0 FLOP/B (< I*)', tone: isTiled ? 'good' : 'warn' },
        { label: 'Ridge relation', value: isTiled ? 'I > I* (right of ridge)' : 'I < I* (left of ridge)', tone: isTiled ? 'good' : 'warn' },
        { label: 'Active ceiling', value: isTiled ? 'P_peak (compute roof)' : 'B · I (memory slope)', tone: isTiled ? 'good' : 'bad' },
      ],
      entities: {
        'mem-hier': { tone: isTiled ? 'slate' : 'amber', dimmed: isTiled, led: isTiled ? 'on' : 'warn', subtitle: isTiled ? 'Amortized' : 'Caps B · I' },
        'dram-mat': {
          tone: isTiled ? 'slate' : 'amber',
          dimmed: isTiled,
          badge: isTiled ? 'LOW BW' : 'BOUND',
          rows: [
            { kind: 'kv', key: 'Traffic', value: isTiled ? '~0.1 B/FLOP' : '~1.0 B/FLOP', tone: isTiled ? 'green' : 'amber' },
            { kind: 'kv', key: 'Cut', value: isTiled ? '16×+ fewer B' : 'Slope bound', tone: isTiled ? 'green' : 'amber' },
          ],
        },
        'l2-bank': {
          tone: isTiled ? 'slate' : 'amber',
          dimmed: isTiled,
          badge: isTiled ? 'STEADY' : 'B · I',
          rows: [
            { kind: 'kv', key: 'Role', value: isTiled ? 'Tile prefetch' : 'Every i-row', tone: isTiled ? 'green' : 'amber' },
            { kind: 'meter', value: isTiled ? 0.2 : 0.9, tone: isTiled ? 'green' : 'amber' },
          ],
        },
        core: { tone: isTiled ? 'green' : 'amber', emphasis: true, led: 'active', subtitle: isTiled ? 'Compute roof!' : 'Mem-starved' },
        'l1d-cache': {
          tone: 'green',
          emphasis: isTiled,
          badge: isTiled ? 'I > I*' : 'I < I*',
          rows: [
            { kind: 'kv', key: 'Reuse', value: isTiled ? '32× in 24K' : '1× B row', tone: isTiled ? 'green' : 'amber' },
            { kind: 'meter', value: isTiled ? 0.5 : 1.0, tone: isTiled ? 'green' : 'amber' },
          ],
        },
        'simd-fma': {
          tone: isTiled ? 'green' : 'amber',
          emphasis: true,
          badge: isTiled ? 'P_PEAK' : 'STARVED',
          rows: [
            { kind: 'kv', key: 'Roof', value: isTiled ? 'FMA bound' : 'B · I cap', tone: isTiled ? 'green' : 'amber', highlight: true },
            { kind: 'kv', key: 'Next', value: isTiled ? 'Pack SIMD!' : 'Cross I*', tone: isTiled ? 'green' : 'amber' },
          ],
        },
        'tile-policy': {
          tone: 'blue',
          rows: [
            {
              kind: 'code',
              text: compact
                ? 'Lab 1: ↑ B (NUMA) · Lab 2: ↑ I > I*'
                : 'Lab 1 (Stencil): ↑ B · Lab 2 (GEMM): ↑ I > I* via L1d',
              tone: 'blue',
            },
          ],
        },
        'roof-ridge': {
          tone: isTiled ? 'green' : 'amber',
          emphasis: true,
          meter: { value: isTiled ? 0.88 : 0.24, tone: isTiled ? 'green' : 'amber' },
          rows: [
            { kind: 'kv', key: 'Zone', value: isTiled ? 'Right of I* (compute)' : 'Left of I* (memory)', tone: isTiled ? 'green' : 'amber', highlight: true },
          ],
        },
      },
      wires: {
        ...baseWires,
        'ddr-to-l2': { visible: !isTiled, active: !isTiled, tone: 'amber', drawProgress: prog },
        'l2-to-l1d': { ...baseWires['l2-to-l1d'], visible: true, active: !isTiled, tone: isTiled ? 'green' : 'amber', drawProgress: prog },
        'l1d-to-simd': { visible: true, active: true, tone: isTiled ? 'green' : 'amber', drawProgress: prog },
      },
      packets: inFlight
        ? isTiled
          ? [{ id: 'p-fma', wire: 'l1d-to-simd', badge: 'I > I*', tone: 'green', progress: prog }]
          : [{ id: 'p-load', wire: 'l2-to-l1d', badge: 'B · I cap', tone: 'amber', progress: prog }]
        : [],
      pins: [
        {
          id: 'pin-s4',
          target: 'roof-ridge',
          label: isTiled ? 'Crossed Ridge Point I* ✓' : 'Stuck on slope (< I*)',
          tone: isTiled ? 'green' : 'amber',
          align: 'top-right',
        },
      ],
    }
  }

  return {
    eyebrow: 'Step 05 · Unlocking packed SIMD128 FMA & FP32 lane density',
    variantLabels: {
      unblocked: 'Scalar tiled_b32',
      tiled: 'Vector simd128',
    },
    title: isTiled
      ? 'Once I > I*, 8 × v128 SIMD128 accumulators & FP32 lanes multiply GFLOP/s'
      : 'Scalar tiled_b32 crosses toward I*, hitting the single-lane scalar FMA ceiling',
    body: isTiled
      ? 'Once Tile B = 32 keeps operands L1d-resident (I > I*), the bottleneck moves into core math pipes. Holding 8 × 128-bit v128 accumulators in registers feeds packed f64x2 (2 doubles/op) or f32x4 (4 floats/op, 2× lane density!) every cycle—verified with Frobenius error < 1e-12 (FP64) / < 1e-5 (FP32).'
      : 'With L1d stalls solved by Tile B = 32, a scalar inner loop retires only 1 FP64 multiply-add per instruction and hits the scalar compute roof. Toggle Vector simd128 above to pack 8 × v128 register accumulators and unlock vector peak.',
      panel: {
      label: isTiled ? 'Wasm SIMD128 register micro-kernel (f64x2 → f32x4)' : 'Scalar tiled_b32 ceiling (1 lane / FMA)',
      command: isTiled
        ? 'v128_t c00 = wasm_f64x2_add(c00, wasm_f64x2_mul(wasm_f64x2_splat(a0k), b_vec0)); /* ×8 regs */'
        : 'c00 += a0k * B[k*N + j]; /* L1d-resident, 1 scalar lane per instruction */',
      lines: [
        {
          text: isTiled
            ? 'FP64 f64x2 (4×4 tile, err < 1e-12) → FP32 f32x4 (4×8 tile, 2× lanes, err < 1e-5 ✓)'
            : 'Memory stalls gone, but 75% of 128-bit FP32 vector width sits unused in scalar mode',
          tone: isTiled ? 'green' : 'amber',
        },
      ],
    },
    changes: isTiled
      ? [
          { kind: 'add', text: '8 × v128 register accumulators hold a 4×4 (FP64) / 4×8 (FP32) C micro-tile' },
          { kind: 'add', text: 'Switching FP64 → FP32 doubles 128-bit lane count (2 → 4 lanes) under Frobenius check' },
        ]
      : [
          { kind: 'change', text: 'Tile B = 32 keeps L1d hot, shifting the bottleneck to scalar instruction issue' },
          { kind: 'add', text: 'Toggle Vector simd128 to pack f64x2 / f32x4 SIMD lanes on the compute roof' },
        ],
    hud: [
      { label: 'Micro-kernel', value: isTiled ? '8 × v128 SIMD128' : 'Scalar 2×2 regs', tone: isTiled ? 'good' : 'warn' },
      { label: '128-bit lanes', value: isTiled ? '2× FP64 · 4× FP32' : '1 scalar lane', tone: isTiled ? 'good' : 'warn' },
      { label: 'Frobenius err', value: '< 1e-12 / < 1e-5 ✓', tone: 'good' },
    ],
    entities: {
      'mem-hier': { tone: 'slate', dimmed: true, led: 'on', subtitle: '32× fewer B' },
      'dram-mat': {
        tone: 'slate',
        dimmed: true,
        badge: 'PASS',
        rows: [
          { kind: 'kv', key: 'FP64', value: '< 1e-12 ✓', tone: 'green' },
          { kind: 'kv', key: 'FP32', value: '< 1e-5 ✓', tone: 'green' },
        ],
      },
      'l2-bank': {
        tone: 'slate',
        dimmed: true,
        badge: 'CALM',
        rows: [
          { kind: 'kv', key: 'Tile', value: '32×32 fit', tone: 'green' },
          { kind: 'meter', value: 0.16, tone: 'green' },
        ],
      },
      core: { tone: 'green', emphasis: true, led: 'active', subtitle: isTiled ? 'SIMD128 peak!' : 'Scalar cap' },
      'l1d-cache': {
        tone: 'green',
        emphasis: true,
        badge: '24 KIB',
        rows: [
          { kind: 'kv', key: 'Load', value: isTiled ? 'v128 + splat' : 'Scalar f64', tone: 'green' },
          { kind: 'meter', value: 0.5, tone: 'green' },
        ],
      },
      'simd-fma': {
        tone: isTiled ? 'green' : 'amber',
        emphasis: true,
        badge: isTiled ? 'V128×8' : '1 LANE',
        rows: [
          { kind: 'kv', key: 'Regs', value: isTiled ? '8 × v128' : '2×2 scalar', tone: isTiled ? 'green' : 'amber', highlight: true },
          { kind: 'meter', value: isTiled ? 0.96 : 0.48, tone: isTiled ? 'green' : 'amber' },
        ],
      },
      'tile-policy': {
        tone: 'green',
        rows: [
          {
            kind: 'code',
            text: compact
              ? 'Next: run naive → tiled → simd128'
              : 'Try live in GEMM Roofline Lab: naive → tiled_b32 → simd128',
            tone: 'green',
          },
        ],
      },
      'roof-ridge': {
        tone: isTiled ? 'green' : 'amber',
        emphasis: true,
        meter: { value: isTiled ? 0.96 : 0.52, tone: isTiled ? 'green' : 'amber' },
        rows: [
          {
            kind: 'kv',
            key: 'Peak',
            value: isTiled ? 'Vector roof (2× FP32!)' : 'Scalar · Toggle simd128 ↑',
            tone: isTiled ? 'green' : 'amber',
            highlight: true,
          },
        ],
      },
    },
    wires: {
      ...baseWires,
      'l2-to-l1d': { ...baseWires['l2-to-l1d'], visible: true, active: false, tone: 'green', drawProgress: 1 },
      'l1d-to-simd': { visible: true, active: true, tone: isTiled ? 'green' : 'amber', drawProgress: 1 },
    },
    packets: [],
    pins: [
      {
        id: 'pin-s5',
        target: 'roof-ridge',
        label: isTiled ? 'SIMD128 + FP32 2× lanes!' : 'Toggle Vector simd128 ↑',
        tone: isTiled ? 'green' : 'amber',
        align: 'top-right',
      },
    ],
  }
}

export const tilingStageSpec: SchematicStageSpec<TilingEntity, TilingWire, never, TilingVariant> = {
  id: 'cache-tiling',
  svgTitle: 'L1d cache tiling (Tile B = 32), Ridge Point I*, and Wasm SIMD128 vector peak',
  svgDesc:
    'Interactive 5-step schematic showing why unblocked ikj and oversized B = 128 tiles spill 48 KiB L1d, how Tile B = 32 (24 KiB) pushes operational intensity I past Ridge Point I*, and how SIMD128 vector accumulators unlock peak GFLOP/s.',
  wideSize: { w: 900, h: 334 },
  compactSize: { w: 380, h: 526 },
  entities: tilingEntities,
  wires: tilingWires,
  maxPackets: ['p-ddr', 'p-load', 'p-spill', 'p-fma'],
  maxPins: ['pin-s1', 'pin-s2', 'pin-s3', 'pin-s4', 'pin-s5'],
  evaluate: evaluateTilingFrame,
}
