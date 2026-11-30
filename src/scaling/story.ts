import type {
  SchematicStageFrame,
  SchematicStageSpec,
  StageEntitySpec,
  StagePartInfo,
  StageStepDef,
  StageWireSpec,
} from '../stage/types.ts'

export type ScalingVariant = 'cap150' | 'tdp300'

export type ScalingEntity =
  | 'workload'
  | 'v100-node'
  | 'sm-cores'
  | 'hbm2'
  | 'power-cap'
  | 'ampere-port'
  | 'scale-curve'

export type ScalingWire =
  | 'work-dispatch'
  | 'hbm2-feed'
  | 'power-clamp'
  | 'port-bridge'
  | 'scale-feedback'

export const scalingSteps: readonly StageStepDef[] = [
  { id: 'mem-150w', label: 'Memory @ 150W', beatDurationMs: 1400 },
  { id: 'compute-150w', label: 'Compute @ 150W', beatDurationMs: 1500 },
  { id: 'volta-ampere', label: 'FP16 vs. BF16', beatDurationMs: 1400 },
  { id: 'strong-knee', label: 'Strong-scale knee', beatDurationMs: 1450 },
  { id: 'weak-gflopw', label: 'Weak + GFLOP/W', beatDurationMs: 1400 },
]

const partDetails: Record<ScalingEntity, StagePartInfo> = {
  workload: {
    name: 'Kernel operational intensity & problem size',
    role: 'Determines Roofline regime & scaling overhead',
    detail: 'Low-intensity kernels (I < I*) bottleneck on 778 GB/s HBM2; high-intensity GEMM/HPL bottlenecks on SM clocks and power caps; tiny N per GPU bottlenecks on launch and sync.',
  },
  'v100-node': {
    name: 'Volta V100 accelerator (sm_70 · 80 SMs)',
    role: 'Measured asc-hpc GPU under 150 W cap',
    detail: 'Delivers 7.06 TFLOP/s FP64 at 107.5 W (1380 MHz cn01) and 7.84 TFLOP/s FP64 at 148.1 W (1530 MHz cn02) before dense Tensor + HBM2 traffic engages the 150 W software cap.',
  },
  'sm-cores': {
    name: '80 Volta SMs (FP64 + FP16 Tensor)',
    role: 'Compute engines governed by DVFS & power limit',
    detail: 'True 1:2 datacenter FP64 units plus 1st-gen FP16 Tensor Cores. When board power hits 150 W, NVML sw_power_cap lowers SM frequency to stay inside budget.',
  },
  hbm2: {
    name: '32 GB HBM2 memory stack',
    role: 'Measured 778 GB/s on-package bandwidth',
    detail: 'HBM2 clock stays fixed at 877 MHz even under a 150 W cap, so memory-bound stencil, SpMV, and LLM decode kernels retain ~100% throughput.',
  },
  'power-cap': {
    name: 'Software power cap (150 W / 3–5 kW ASC)',
    role: 'Power envelope & GFLOP/W efficiency lever',
    detail: 'Capping a 250–300 W GPU at 150 W trims top MHz on dense GEMM while boosting GFLOP/W—the exact trade-off used in ASC finals 3 kW / 5 kW cluster competitions.',
  },
  'ampere-port': {
    name: 'Architecture porting (Volta sm_70 -> Ampere sm_80)',
    role: 'Precision & Tensor Core capability shift',
    detail: 'Volta V100 supports FP16 (+ GradScaler) and 1:2 FP64, with no native BF16. Porting to HPC4 Ampere A30 unlocks native BF16 & TF32 without loss scaling.',
  },
  'scale-curve': {
    name: 'Amdahl + communication scaling model',
    role: 'Strong- vs. weak-scaling efficiency',
    detail: 'Speedup S(p) = 1 / (f_serial + (1 - f_serial)/p + T_comm/T_1). Adding GPUs slows down when per-GPU work shrinks below launch + PHB/RoCE sync time.',
  },
}

export const scalingEntities: readonly StageEntitySpec<ScalingEntity>[] = [
  {
    id: 'workload',
    kind: 'card',
    stripeSide: 'top',
    kicker: 'KERNEL & PROBLEM SIZE',
    compactKicker: 'WORKLOAD',
    title: 'Workload (I, N)',
    wide: { x: 18, y: 18, w: 254, h: 184 },
    compact: { x: 10, y: 10, w: 360, h: 86 },
    maxRows: 3,
    part: partDetails.workload,
  },
  {
    id: 'v100-node',
    kind: 'plinth',
    kicker: 'MEASURED · VOLTA sm_70',
    compactKicker: 'VOLTA sm_70',
    title: 'Tesla V100 (32 GB)',
    compactTitle: 'V100 · 32 GB',
    wide: { x: 302, y: 18, w: 580, h: 184 },
    compact: { x: 10, y: 112, w: 360, h: 168 },
    part: partDetails['v100-node'],
  },
  {
    id: 'sm-cores',
    kind: 'brick',
    parent: 'v100-node',
    title: '80 SMs',
    wide: { x: 14, y: 46, w: 266, h: 120 },
    compact: { x: 10, y: 42, w: 164, h: 108 },
    part: partDetails['sm-cores'],
  },
  {
    id: 'hbm2',
    kind: 'card',
    parent: 'v100-node',
    title: '32 GB HBM2',
    wide: { x: 298, y: 46, w: 268, h: 120 },
    compact: { x: 186, y: 42, w: 164, h: 108 },
    maxRows: 2,
    part: partDetails.hbm2,
  },
  {
    id: 'power-cap',
    kind: 'card',
    kicker: 'ASC POWER GUARDRAIL',
    compactKicker: 'POWER WALL',
    title: 'Power envelope',
    compactTitle: 'Power cap',
    wide: { x: 18, y: 242, w: 268, h: 118 },
    compact: { x: 10, y: 300, w: 174, h: 74 },
    maxRows: 2,
    part: partDetails['power-cap'],
  },
  {
    id: 'ampere-port',
    kind: 'card',
    kicker: 'PORTING · sm_70 -> sm_80',
    compactKicker: 'PRECISION PORT',
    title: 'Volta vs. A30',
    compactTitle: 'FP16 vs BF16',
    wide: { x: 316, y: 242, w: 268, h: 118 },
    compact: { x: 196, y: 300, w: 174, h: 74 },
    maxRows: 2,
    part: partDetails['ampere-port'],
  },
  {
    id: 'scale-curve',
    kind: 'card',
    kicker: 'AMDAHL + T_COMM',
    compactKicker: 'SCALING KNEE',
    title: 'Scaling efficiency',
    compactTitle: 'Strong vs. weak',
    wide: { x: 614, y: 242, w: 268, h: 118 },
    compact: { x: 10, y: 386, w: 360, h: 70 },
    maxRows: 2,
    part: partDetails['scale-curve'],
  },
]

export const scalingWires: readonly StageWireSpec<ScalingWire, ScalingEntity>[] = [
  {
    id: 'work-dispatch',
    kind: 'control',
    tone: 'blue',
    baseTrack: false,
    from: { id: 'workload', port: 'e' },
    to: { id: 'v100-node', port: 'w' },
  },
  {
    id: 'hbm2-feed',
    kind: 'data',
    tone: 'green',
    baseTrack: false,
    from: { id: 'hbm2', port: 'w' },
    to: { id: 'sm-cores', port: 'e' },
  },
  {
    id: 'power-clamp',
    kind: 'control',
    tone: 'amber',
    baseTrack: false,
    from: { id: 'power-cap', port: 'n', offset: 60 },
    to: { id: 'sm-cores', port: 's' },
    wideVia: [[212, 220], [449, 220]],
    compactVia: [[97, 290]],
  },
  {
    id: 'port-bridge',
    kind: 'control',
    tone: 'blue',
    baseTrack: false,
    from: { id: 'sm-cores', port: 's', offset: 40 },
    to: { id: 'ampere-port', port: 'n' },
    compactVia: [[130, 290], [283, 290]],
  },
  {
    id: 'scale-feedback',
    kind: 'fault',
    tone: 'amber',
    baseTrack: false,
    from: { id: 'v100-node', port: 's', offset: 156 },
    to: { id: 'scale-curve', port: 'n' },
    compactVia: [[375, 196], [375, 421]],
  },
]

const noScalingWires: Record<ScalingWire, { visible: boolean }> = {
  'work-dispatch': { visible: false },
  'hbm2-feed': { visible: false },
  'power-clamp': { visible: false },
  'port-bridge': { visible: false },
  'scale-feedback': { visible: false },
}

export function evaluateScalingStep(
  stepIndex: number,
  beatProgress: number,
  variant: ScalingVariant = 'cap150',
  compact = false,
): SchematicStageFrame<ScalingEntity, ScalingWire> {
  const p = Math.max(0, Math.min(1, beatProgress))
  const capped = variant === 'cap150'

  const compactDispatch = compact
    ? { fromOverride: { id: 'workload', port: 's' as const }, toOverride: { id: 'v100-node', port: 'n' as const } }
    : {}
  const compactClamp = compact
    ? { fromOverride: { id: 'power-cap', port: 'n' as const }, toOverride: { id: 'sm-cores', port: 's' as const }, compactViaOverride: [[97, 288]] as const }
    : {}
  const compactPort = compact
    ? { fromOverride: { id: 'sm-cores', port: 's' as const, offset: 30 }, toOverride: { id: 'ampere-port', port: 'n' as const }, compactViaOverride: [[132, 290], [283, 290]] as const }
    : {}
  const compactScale = compact
    ? { fromOverride: { id: 'v100-node', port: 'e' as const }, toOverride: { id: 'scale-curve', port: 'e' as const }, compactViaOverride: [[375, 196], [375, 421]] as const }
    : {}

  switch (stepIndex) {
    case 0: {
      return {
        title: 'Memory-bound kernels (< I*) lose ~0% speed under a 150 W power cap',
        body: 'Streaming stencils, HPCG SpMV, and single-batch LLM token decode sit on the HBM2 Roofline slope (778 GB/s measured). Because SMs stall waiting on bytes, power stays near ~95–115 W—never tripping the 150 W limit.',
        panel: {
          label: 'Measured on asc-hpc V100 (I = 0.25 FLOP/B < I* ≈ 10 FLOP/B)',
          command: 'cuMemcpyDtoD / Triad: 778 GB/s @ ~105 W (HBM2 = 877 MHz)',
          lines: [
            { text: '150 W cap: 778 GB/s (~195 GFLOP/s stencil) — 0% throttle!', tone: 'green' },
            { text: '300 W TDP: 778 GB/s (~195 GFLOP/s stencil) — identical HBM2 bound', tone: 'slate' },
          ],
        },
        changes: [
          { kind: 'add', text: 'Measured 778 GB/s HBM2 bandwidth across all four asc-hpc V100 GPUs' },
          { kind: 'change', text: 'Board draw (~105 W) stays well below 150 W—zero frequency throttling' },
        ],
        hud: [
          { label: 'Regime', value: 'Memory-bound (I < I*)', tone: 'neutral' },
          { label: 'HBM2 rate', value: '778 GB/s (100%)', tone: 'good' },
          { label: 'Power draw', value: '~105 W / 150 W', tone: 'good' },
        ],
        entities: {
          workload: {
            emphasis: true,
            tone: 'green',
            badge: 'I = 0.25',
            rows: compact
              ? [{ kind: 'code', text: 'Triad / Stencil / SpMV', tone: 'green' }]
              : [
                  { kind: 'kv', key: 'Intensity', value: '0.25 FLOP/B', tone: 'green', highlight: true },
                  { kind: 'code', text: 'HPCG / Stencil / LLM decode', tone: 'slate' },
                ],
          },
          'v100-node': { emphasis: true, tone: 'green', led: 'active', subtitle: 'Memory-bound' },
          'sm-cores': {
            tone: 'slate',
            subtitle: compact ? '24% · Waiting' : '24% util · Waiting',
            meter: { value: 0.24, tone: 'slate' },
          },
          hbm2: {
            emphasis: true,
            tone: 'green',
            badge: '778 GB/s',
            rows: compact
              ? [{ kind: 'code', text: '877 MHz saturated', tone: 'green' }]
              : [
                  { kind: 'kv', key: 'Measured', value: '778 GB/s D2D', tone: 'green', highlight: true },
                  { kind: 'code', text: '877 MHz HBM2 unthrottled', tone: 'muted' },
                ],
          },
          'power-cap': {
            tone: 'green',
            badge: capped ? '105 / 150 W' : '105 / 300 W',
            meter: { value: capped ? 0.7 : 0.35, tone: 'green' },
            rows: [{ kind: 'code', text: compact ? 'Cap: Not Active' : 'sw_power_cap: Not Active', tone: 'green' }],
          },
          'ampere-port': {
            dimmed: true,
            rows: [{ kind: 'code', text: compact ? 'HBM2-bound on all' : 'Bandwidth-limited on any GPU', tone: 'muted' }],
          },
          'scale-curve': {
            dimmed: true,
            rows: [{ kind: 'code', text: 'R = B_HBM2 · I', tone: 'muted' }],
          },
        },
        wires: {
          ...noScalingWires,
          'work-dispatch': { visible: true, tone: 'green', drawProgress: 1, ...compactDispatch },
          'hbm2-feed': { visible: true, active: true, tone: 'green', drawProgress: Math.min(1, p * 1.8) },
        },
        packets:
          p < 0.7
            ? [{ id: 'm1', wire: 'hbm2-feed', badge: '778GB/s', tone: 'green', progress: p / 0.7 }]
            : [],
      }
    }

    case 1: {
      return {
        title: 'Compute-dense kernels (> I*) hit 150 W—trading peak MHz for GFLOP/W',
        body: capped
          ? 'On slurm-cn02 (300 W SXM2 silicon), register FP64 FMA hits 7.84 TFLOP/s at 148.1 W (1530 MHz); adding HBM2 + Tensor GEMM engages the 150 W cap (~1245 MHz) while boosting GFLOP/W by ~38%!'
          : 'At uncapped 300 W TDP, V100-SXM2 holds 1530 MHz under full Tensor/HPL load for ~15–20% more raw TFLOP/s, but burns 2× the watts—exceeding ASC 3–5 kW cluster budgets.',
        panel: {
          label: capped ? '150 W Power-Capped Roofline (asc-hpc / ASC Finals)' : 'Uncapped 300 W SXM2 Roofline',
          command: 'nvidia-smi --query-gpu=power.draw,clocks.sm,clocks_throttle_reasons.sw_power_cap',
          lines: [
            { text: 'cn01 (1380 MHz): 7.06 TF FP64 @ 107.5 W = 65.7 GFLOP/W!', tone: 'green' },
            {
              text: capped
                ? 'cn02 @ 150 W cap: 7.84 TF reg / ~6.4 TF HPL (~43 GFLOP/W vs 26 @ 300W)'
                : 'cn02 @ 300 W TDP: ~7.8 TF HPL @ 1530 MHz (~26 GFLOP/W — hot & power-hungry)',
              tone: capped ? 'amber' : 'blue',
            },
          ],
        },
        changes: [
          {
            kind: 'change',
            text: capped
              ? 'Dense GEMM/HPL hits 150 W ceiling; sw_power_cap lowers SM clock while raising GFLOP/W'
              : 'Uncapped 300 W holds 1530 MHz peak ceiling at nearly half the energy efficiency',
          },
          { kind: 'add', text: 'Previews ASC Stage 4 HPL tuning under strict 3 kW / 5 kW cluster caps' },
        ],
        hud: [
          { label: 'Regime', value: 'Compute-bound (I > I*)', tone: 'neutral' },
          { label: 'Power draw', value: capped ? '150 W (capped)' : '~290 W / 300 W', tone: capped ? 'warn' : 'bad' },
          { label: 'Efficiency', value: capped ? '~43–65 GFLOP/W ✓' : '~26 GFLOP/W', tone: capped ? 'good' : 'warn' },
        ],
        entities: {
          workload: {
            emphasis: true,
            tone: 'blue',
            badge: 'I >> I*',
            rows: compact
              ? [{ kind: 'code', text: 'GEMM / HPL / Prefill', tone: 'blue' }]
              : [
                  { kind: 'kv', key: 'Workload', value: 'HPL / cuBLAS GEMM', tone: 'blue', highlight: true },
                  { kind: 'code', text: 'Fills all 80 Volta SMs', tone: 'slate' },
                ],
          },
          'v100-node': {
            emphasis: true,
            tone: capped ? 'amber' : 'blue',
            led: capped ? 'warn' : 'active',
            subtitle: capped ? '150 W capped' : '1530 MHz boost',
          },
          'sm-cores': {
            emphasis: true,
            tone: capped ? 'amber' : 'blue',
            subtitle: capped ? (compact ? '~1245 MHz' : '~1245–1530 MHz') : '1530 MHz max',
            meter: { value: capped ? 0.84 : 0.98, tone: capped ? 'amber' : 'blue' },
          },
          hbm2: {
            tone: 'green',
            rows: [{ kind: 'code', text: compact ? 'Tiles calm HBM2' : 'Tile reuse keeps HBM2 calm', tone: 'muted' }],
          },
          'power-cap': {
            emphasis: true,
            tone: capped ? 'amber' : 'coral',
            badge: capped ? '150 W ACTIVE' : '300 W TDP',
            meter: { value: 0.99, tone: capped ? 'amber' : 'coral' },
            rows: compact
              ? [{ kind: 'code', text: capped ? '+38% GFLOP/W' : '2× watts!', tone: capped ? 'green' : 'coral' }]
              : [{ kind: 'code', text: capped ? 'V ~ f, P ~ V²f -> huge GFLOP/W win' : 'Cubic V²f power cost near max clock', tone: capped ? 'green' : 'coral' }],
          },
          'ampere-port': {
            dimmed: true,
            rows: [{ kind: 'code', text: compact ? '1:2 FP64 for HPL' : 'Volta 1:2 FP64 shines in HPL', tone: 'muted' }],
          },
          'scale-curve': { dimmed: true, rows: [{ kind: 'code', text: 'Fit more GPUs inside 3–5 kW!', tone: 'muted' }] },
        },
        wires: {
          ...noScalingWires,
          'work-dispatch': { visible: true, tone: 'blue', drawProgress: 1, ...compactDispatch },
          'power-clamp': { visible: true, active: true, tone: capped ? 'amber' : 'coral', drawProgress: Math.min(1, p * 1.8), ...compactClamp },
        },
        packets: [],
      }
    }

    case 2: {
      return {
        title: 'Porting across generations: Volta sm_70 FP16 vs. HPC4 Ampere BF16',
        body: 'V100 (sm_70) has 1:2 FP64 (7.84 TF) and FP16 Tensor Cores (5-bit exponent -> needs GradScaler), with zero native BF16. Porting to HPC4 A30 (Ampere sm_80) unlocks native BF16 & TF32.',
        panel: {
          label: 'Architecture-aware mixed precision',
          command: 'dtype = torch.bfloat16 if torch.cuda.is_bf16_supported(including_emulation=False) else torch.float16',
          lines: [
            { text: 'asc-hpc V100 (sm_70): FP64 = 7.8 TF | FP16 AMP + GradScaler | BF16 emulated!', tone: 'amber' },
            { text: 'HPC4 A30     (sm_80): FP64 = 5.2 TF | Native BF16 + TF32 Tensor Cores', tone: 'green' },
          ],
        },
        changes: [
          { kind: 'add', text: 'Guarded native BF16 dtype with torch.cuda.is_bf16_supported(including_emulation=False)' },
          { kind: 'change', text: 'Avoided silent slow BF16 emulation on Volta sm_70 while staying A30-ready' },
        ],
        hud: [
          { label: 'V100 (sm_70)', value: '1:2 FP64 + FP16', tone: 'good' },
          { label: 'V100 BF16', value: 'not native!', tone: 'warn' },
          { label: 'HPC4 A30 (sm_80)', value: 'native BF16 + TF32', tone: 'good' },
        ],
        entities: {
          workload: {
            tone: 'blue',
            badge: 'AMP DTYPE',
            rows: compact
              ? [{ kind: 'code', text: 'bf16(emulation=False)', tone: 'blue' }]
              : [
                  { kind: 'code', text: 'is_bf16_supported(False)', tone: 'blue' },
                  { kind: 'code', text: 'Verify residual vs FP64/FP32 ref', tone: 'slate' },
                ],
          },
          'v100-node': { emphasis: true, tone: 'blue', led: 'on', subtitle: 'Volta sm_70' },
          'sm-cores': {
            emphasis: true,
            tone: 'blue',
            subtitle: compact ? '7.8 TF · FP16' : '7.8 TF FP64 · FP16 TC',
            meter: { value: 0.88, tone: 'blue' },
          },
          hbm2: {
            tone: 'green',
            badge: compact ? '2× VRAM' : '2× CAPACITY',
            rows: [{ kind: 'code', text: compact ? '2× smaller vs FP32' : 'FP16 halves VRAM vs FP32', tone: 'green' }],
          },
          'power-cap': {
            dimmed: true,
            rows: [{ kind: 'code', text: compact ? '150W / 165W A30' : '150 W on asc-hpc · 165 W on A30', tone: 'muted' }],
          },
          'ampere-port': {
            emphasis: true,
            tone: 'green',
            badge: 'PORTABLE ✓',
            rows: compact
              ? [{ kind: 'code', text: 'V100 FP16 -> A30 BF16', tone: 'green' }]
              : [
                  { kind: 'kv', key: 'V100', value: 'FP16 + GradScaler', tone: 'amber' },
                  { kind: 'kv', key: 'HPC4 A30', value: 'Native BF16 (8-bit exp)', tone: 'green', highlight: true },
                ],
          },
          'scale-curve': { dimmed: true, rows: [{ kind: 'code', text: '2× smaller grads halve All-Reduce!', tone: 'muted' }] },
        },
        wires: {
          ...noScalingWires,
          'port-bridge': { visible: true, active: true, tone: 'green', drawProgress: Math.min(1, p * 1.8), ...compactPort },
        },
        packets: [],
      }
    }

    case 3: {
      return {
        title: 'Why 4× GPUs ≠ 4× speedup on fixed small workloads (Strong-Scaling Knee)',
        body: 'Splitting a fixed small matrix or batch across 4 GPUs shrinks T_compute per GPU until serial host setup, CUDA launch (~10 µs), and PHB All-Reduce dominate—yielding only 1.7× speedup.',
        panel: {
          label: 'Strong scaling a small fixed problem across p = 4 V100s',
          command: 'S(p) = T_1 / (f_serial·T_1 + (1 - f_serial)·T_1/p + T_comm)',
          lines: [
            { text: 'Small N=2048: T_comp/4 = 1.8 ms, but PHB sync + serial = 3.1 ms -> 1.7× only!', tone: 'coral' },
            { text: '4 GPUs locked in squeue for < 43% parallel efficiency wastes cluster slots', tone: 'amber' },
          ],
        },
        changes: [
          { kind: 'add', text: 'Fixed small problem split 4 ways exposes f_serial + PHB sync floor' },
          { kind: 'change', text: 'Parallel efficiency drops to 43% (1.7× speedup on 4 GPUs)' },
        ],
        hud: [
          { label: 'Scaling mode', value: 'Strong (fixed small N)', tone: 'warn' },
          { label: '4-GPU speedup', value: '1.7× (43% eff)', tone: 'bad' },
          { label: 'Bottleneck', value: 'f_serial + PHB sync', tone: 'bad' },
        ],
        entities: {
          workload: {
            emphasis: true,
            tone: 'amber',
            badge: 'SMALL N / 4',
            rows: compact
              ? [{ kind: 'code', text: 'Tiny slice / GPU!', tone: 'coral' }]
              : [
                  { kind: 'kv', key: 'Slice', value: 'N / 4 per GPU', tone: 'amber', highlight: true },
                  { kind: 'code', text: 'T_comp shrinks below T_comm', tone: 'coral' },
                ],
          },
          'v100-node': { tone: 'amber', led: 'warn', subtitle: 'Underfed SMs' },
          'sm-cores': {
            tone: 'amber',
            subtitle: compact ? '31% · Sync wait' : '31% util · Sync wait',
            meter: { value: 0.31, tone: 'amber' },
          },
          hbm2: {
            dimmed: true,
            rows: [{ kind: 'code', text: compact ? '1.2 / 32 GB used' : 'Only 1.2 / 32 GB used', tone: 'muted' }],
          },
          'power-cap': {
            dimmed: true,
            rows: [{ kind: 'code', text: compact ? 'Idle sync gaps' : 'Idle gaps waste walltime', tone: 'muted' }],
          },
          'ampere-port': {
            dimmed: true,
            rows: [{ kind: 'code', text: compact ? 'Sync dominates!' : 'Faster GPUs worsen strong-scale knee!', tone: 'muted' }],
          },
          'scale-curve': {
            emphasis: true,
            tone: 'coral',
            badge: '1.7× ON 4 GPUS',
            rows: compact
              ? [{ kind: 'code', text: 'Eff = 43% (knee hit)', tone: 'coral' }]
              : [
                  { kind: 'kv', key: '4× GPUs', value: '1.7× speedup (43%)', tone: 'coral', highlight: true },
                  { kind: 'code', text: 'Use 1 GPU unless N amortizes sync', tone: 'amber' },
                ],
          },
        },
        wires: {
          ...noScalingWires,
          'work-dispatch': { visible: true, tone: 'amber', drawProgress: 1, ...compactDispatch },
          'scale-feedback': { visible: true, active: true, faultMark: true, tone: 'coral', drawProgress: Math.min(1, p * 1.8), ...compactScale },
        },
        packets: [],
      }
    }

    default: {
      return {
        title: 'Scale problem size with GPUs (Gustafson) & optimize GFLOP/W',
        body: 'Request multiple GPUs only when memory or compute justifies it: keep each 32 GB V100 full (weak scaling), overlap PHB/RoCE sync, and tune clocks to maximize total work inside the power cap.',
        panel: {
          label: 'ASC competition & HPC4 production checklist',
          command: '1 GPU first -> Roofline bound -> Scale N with p -> Check GFLOP/W',
          lines: [
            { text: 'Weak scaling (N=16384 / global batch ∝ p): 3.6× on 4 GPUs (90% efficiency)', tone: 'green' },
            { text: 'Under 150 W / 3–5 kW caps, balanced clocks beat thermal/power throttling', tone: 'blue' },
          ],
        },
        changes: [
          { kind: 'change', text: 'Sized per-GPU work to fill 32 GB HBM2 (3.6× speedup across 4 GPUs)' },
          { kind: 'add', text: 'Combined Roofline, PHB/RoCE overlap, and GFLOP/W into one scaling discipline' },
        ],
        hud: [
          { label: 'Scaling mode', value: 'Weak / right-sized N', tone: 'good' },
          { label: '4-GPU speedup', value: '3.6× (90% eff) ✓', tone: 'good' },
          { label: 'Power budget', value: '150 W · high GFLOP/W', tone: 'good' },
        ],
        entities: {
          workload: {
            tone: 'green',
            badge: 'N SCALES ∝ P',
            rows: compact
              ? [{ kind: 'code', text: 'Full 32 GB work/GPU', tone: 'green' }]
              : [
                  { kind: 'kv', key: 'Gustafson', value: 'T_comp >> T_comm', tone: 'green', highlight: true },
                  { kind: 'code', text: '1 GPU small · p GPUs big N', tone: 'slate' },
                ],
          },
          'v100-node': { emphasis: true, tone: 'green', led: 'active', subtitle: '90% efficiency' },
          'sm-cores': {
            emphasis: true,
            tone: 'green',
            subtitle: compact ? '91% · Optimal' : '91% util · Sweet spot',
            meter: { value: 0.91, tone: 'green' },
          },
          hbm2: {
            tone: 'green',
            badge: '778 GB/s',
            rows: [{ kind: 'code', text: compact ? '28 / 32 GB active' : '28 / 32 GB HBM2 productive', tone: 'green' }],
          },
          'power-cap': {
            tone: 'green',
            badge: compact ? '150 W OPT' : '150 W OPTIMAL',
            meter: { value: 0.92, tone: 'green' },
            rows: [{ kind: 'code', text: compact ? 'High GFLOP/W ✓' : 'Peak GFLOP/W for ASC 3–5 kW', tone: 'green' }],
          },
          'ampere-port': {
            tone: 'green',
            rows: [{ kind: 'code', text: compact ? 'FP16 / BF16 ready' : 'FP16 (V100) / BF16 (A30) verified', tone: 'green' }],
          },
          'scale-curve': {
            emphasis: true,
            tone: 'green',
            badge: '3.6× (90% EFF)',
            rows: compact
              ? [{ kind: 'code', text: 'Linear knee restored ✓', tone: 'green' }]
              : [{ kind: 'code', text: 'Amortized sync + 90% multi-GPU scaling', tone: 'green' }],
          },
        },
        wires: {
          ...noScalingWires,
          'work-dispatch': { visible: true, active: true, tone: 'green', drawProgress: 1, ...compactDispatch },
          'hbm2-feed': { visible: true, active: true, tone: 'green', drawProgress: 1 },
          'power-clamp': { visible: true, tone: 'green', drawProgress: 1, ...compactClamp },
        },
        packets:
          p < 0.65
            ? [{ id: 'w1', wire: 'hbm2-feed', badge: 'TILE', tone: 'green', progress: p / 0.65 }]
            : [],
      }
    }
  }
}

export const scalingStageSpec: SchematicStageSpec<ScalingEntity, ScalingWire, never, ScalingVariant> = {
  id: 'scaling',
  svgTitle: '150 W power-capped Roofline, Volta-to-Ampere precision porting, and multi-GPU scaling limits',
  svgDesc:
    'Connects measured 778 GB/s HBM2 and 7.84 TFLOP/s FP64 under a 150 W V100 power cap to Volta FP16 vs. Ampere BF16 porting, strong-scaling knees, and ASC GFLOP/W optimization.',
  wideSize: { w: 900, h: 380 },
  compactSize: { w: 380, h: 468 },
  entities: scalingEntities,
  wires: scalingWires,
  maxPackets: ['m1', 'w1'],
  evaluate: evaluateScalingStep,
}
