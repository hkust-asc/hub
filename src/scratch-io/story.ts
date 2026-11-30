import type {
  SchematicStageFrame,
  SchematicStageSpec,
  StageEntitySpec,
  StagePartInfo,
  StageStepDef,
  StageWireSpec,
} from '../stage/types.ts'

export type ScratchIoVariant = 'home-dump' | 'scratch-stream'

export type ScratchIoEntity =
  | 'login'
  | 'login-shell'
  | 'compute'
  | 'ranks'
  | 'iowait'
  | 'home-fs'
  | 'scratch-fs'

export type ScratchIoWire =
  | 'quota-home'
  | 'quota-scratch'
  | 'home-shards'
  | 'scratch-shards'
  | 'stage-summary'

export const scratchIoSteps: readonly StageStepDef[] = [
  { id: 'mounts', label: 'Two mounts', beatDurationMs: 1250 },
  { id: 'shard-storm', label: '1,000 shards', beatDurationMs: 1350 },
  { id: 'inode-wall', label: 'Inode EDQUOT', beatDurationMs: 1350 },
  { id: 'scratch-parallel', label: 'Stream /scratch', beatDurationMs: 1350 },
  { id: 'stage-summary', label: 'Stage summary', beatDurationMs: 1300 },
]

const partDetails: Record<ScratchIoEntity, StagePartInfo> = {
  login: {
    name: 'Login node (login01)',
    role: 'Storage & quota inspection shell',
    detail: 'Both /home and /scratch are mounted on login01 so you can check byte and file-count limits with df -h and quota -s before submitting a sweep.',
  },
  'login-shell': {
    name: 'Quota & mount telemetry (df -h / quota -s)',
    role: 'Byte vs. inode limit check',
    detail: 'Reveals why a mount with tens of gigabytes of free space can still reject new files when its inode (file-count) quota is nearly full.',
  },
  compute: {
    name: 'Compute node (gpu01)',
    role: '4× NVIDIA A30 multi-rank job host',
    detail: 'All four GPU ranks share the same mounted /home and /scratch paths over the cluster fabric, multiplying file-creation rates by the number of tasks.',
  },
  ranks: {
    name: '4 Slurm GPU ranks (Ranks 0–3)',
    role: 'Per-step checkpoint writers',
    detail: 'Four DDP/MPI ranks saving one shard every step across 250 steps create 4 × 250 = 1,000 distinct files and metadata transactions.',
  },
  iowait: {
    name: 'Step I/O & GPU throughput',
    role: 'Compute vs. metadata wait balance',
    detail: 'GPUs sit idle during synchronous checkpoint saves if open()/create() calls queue behind a backed-up metadata server.',
  },
  'home-fs': {
    name: '/home/<user> (Backed-up NFS)',
    role: 'Durable source, configs & compact results',
    detail: 'Published HPC4 policy: 200 GB per-user NFS quota with 14-day backup snapshots. Sandbox models an illustrative 50,000-inode cap so small-file checkpoint storms fail fast.',
  },
  'scratch-fs': {
    name: '/scratch/<user> (All-flash SSD scratch)',
    role: 'High-speed job & checkpoint storage',
    detail: 'Published HPC4 policy: 500 GB per-user quota on HPC4’s 500 TB all-flash SSD NFS tier (not backed up, 60-day inactivity purge). Sandbox models an illustrative 2,000,000-inode cap.',
  },
}

export const scratchIoEntities: readonly StageEntitySpec<ScratchIoEntity>[] = [
  {
    id: 'login',
    kind: 'plinth',
    kicker: 'ACCESS · QUOTA CHECK',
    compactKicker: 'LOGIN01',
    title: 'login01',
    wide: { x: 18, y: 16, w: 268, h: 186 },
    compact: { x: 12, y: 10, w: 356, h: 116 },
    part: partDetails.login,
  },
  {
    id: 'login-shell',
    kind: 'card',
    parent: 'login',
    title: 'df -h & quota -s',
    compactTitle: 'Quota check',
    wide: { x: 12, y: 46, w: 244, h: 126 },
    compact: { x: 10, y: 40, w: 336, h: 64 },
    maxRows: 3,
    part: partDetails['login-shell'],
  },
  {
    id: 'compute',
    kind: 'plinth',
    kicker: 'COMPUTE · gpu-a30',
    compactKicker: 'COMPUTE · gpu01',
    title: 'gpu01 (4× A30)',
    compactTitle: 'gpu01 · 4× A30',
    wide: { x: 334, y: 16, w: 548, h: 186 },
    compact: { x: 12, y: 144, w: 356, h: 164 },
    part: partDetails.compute,
  },
  {
    id: 'ranks',
    kind: 'brick',
    parent: 'compute',
    title: 'Ranks 0–3',
    compactTitle: 'Ranks 0–3',
    wide: { x: 14, y: 48, w: 232, h: 122 },
    compact: { x: 10, y: 42, w: 162, h: 106 },
    part: partDetails.ranks,
  },
  {
    id: 'iowait',
    kind: 'card',
    parent: 'compute',
    title: 'Step I/O & rate',
    compactTitle: 'Step I/O',
    wide: { x: 262, y: 48, w: 272, h: 122 },
    compact: { x: 184, y: 42, w: 162, h: 106 },
    maxRows: 3,
    part: partDetails.iowait,
  },
  {
    id: 'home-fs',
    kind: 'card',
    kicker: 'BACKED UP · 50K INODES',
    compactKicker: 'BACKED UP',
    title: '/home/cadet',
    compactTitle: '/home',
    wide: { x: 18, y: 242, w: 412, h: 122 },
    compact: { x: 12, y: 346, w: 172, h: 122 },
    maxRows: 3,
    part: partDetails['home-fs'],
  },
  {
    id: 'scratch-fs',
    kind: 'card',
    kicker: 'PARALLEL · 60D PURGE',
    compactKicker: '60D PURGE',
    title: '/scratch/cadet',
    compactTitle: '/scratch',
    wide: { x: 470, y: 242, w: 412, h: 122 },
    compact: { x: 196, y: 346, w: 172, h: 122 },
    maxRows: 3,
    part: partDetails['scratch-fs'],
  },
]

export const scratchIoWires: readonly StageWireSpec<ScratchIoWire, ScratchIoEntity>[] = [
  {
    id: 'quota-home',
    kind: 'control',
    tone: 'amber',
    from: { id: 'login', port: 's', offset: -40 },
    to: { id: 'home-fs', port: 'n', offset: -112 },
    part: {
      name: 'Quota inspection (/home)',
      role: 'Metadata & inode limit check',
      detail: 'quota -s and df -h query /home/cadet byte usage (142G / 200G) alongside its tight 50,000-inode cap (49,420 already used by repos and dotfiles).',
    },
  },
  {
    id: 'quota-scratch',
    kind: 'control',
    tone: 'green',
    from: { id: 'login', port: 's', offset: 40 },
    to: { id: 'scratch-fs', port: 'n', offset: -116 },
    wideVia: [[192, 216], [560, 216]],
    part: {
      name: 'Quota inspection (/scratch)',
      role: 'Parallel scratch capacity check',
      detail: 'Verifies /scratch/cadet offers 500G byte capacity and 2,000,000 inodes (< 1% used) for multi-rank job outputs.',
    },
  },
  {
    id: 'home-shards',
    kind: 'fault',
    tone: 'coral',
    from: { id: 'ranks', port: 's', offset: -24 },
    to: { id: 'home-fs', port: 'n', offset: 116 },
    wideVia: [[440, 224], [340, 224]],
    part: {
      name: 'Small-file checkpoint storm -> /home',
      role: 'Serialized NFS metadata bottleneck',
      detail: 'Dumping 1,000 per-step .pt shards into /home serializes open()/fsync() on a single backed-up metadata server and hits EDQUOT at 50,000 inodes.',
    },
  },
  {
    id: 'scratch-shards',
    kind: 'data',
    tone: 'green',
    from: { id: 'ranks', port: 's', offset: 36 },
    to: { id: 'scratch-fs', port: 'n' },
    wideVia: [[500, 224], [676, 224]],
    compactVia: [[139, 322], [282, 322]],
    part: {
      name: 'Checkpoint stream -> /scratch',
      role: 'Dedicated all-flash SSD scratch writes',
      detail: 'Streaming 1,000 checkpoint shards to /scratch/cadet targets HPC4’s unbacked all-flash SSD scratch tier without contending on snapshot-protected /home.',
    },
  },
  {
    id: 'stage-summary',
    kind: 'data',
    tone: 'blue',
    from: { id: 'iowait', port: 's' },
    to: { id: 'home-fs', port: 'n', offset: 36 },
    wideVia: [[732, 232], [260, 232]],
    compactVia: [[277, 334], [134, 334]],
    part: {
      name: 'Compact verified summary -> /home',
      role: '1-inode durable result staging',
      detail: 'Writes only verified_summary.txt (+1 inode, < 4 KB) back to backed-up /home while raw checkpoint shards remain on /scratch.',
    },
  },
]

const noWires: Record<ScratchIoWire, { visible: boolean }> = {
  'quota-home': { visible: false },
  'quota-scratch': { visible: false },
  'home-shards': { visible: false },
  'scratch-shards': { visible: false },
  'stage-summary': { visible: false },
}

export function evaluateScratchIoFrame(
  stepIndex: number,
  beatProgress: number,
  variant: ScratchIoVariant = 'home-dump',
  compact = false,
): SchematicStageFrame<ScratchIoEntity, ScratchIoWire> {
  const p = Math.max(0, Math.min(1, beatProgress))
  const isClean = variant === 'scratch-stream'

  const compactQuotaHome = compact
    ? {
        fromOverride: { id: 'login', port: 'w' as const },
        toOverride: { id: 'home-fs', port: 'w' as const },
        compactViaOverride: [[5, 68], [5, 407]] as const,
      }
    : {}
  const compactQuotaScratch = compact
    ? {
        fromOverride: { id: 'login', port: 'e' as const },
        toOverride: { id: 'scratch-fs', port: 'e' as const },
        compactViaOverride: [[375, 68], [375, 407]] as const,
      }
    : {}
  const compactHomeShards = compact
    ? {
        fromOverride: { id: 'ranks', port: 's' as const },
        toOverride: { id: 'home-fs', port: 'n' as const, offset: 5 },
        compactViaOverride: [] as const,
      }
    : {}

  const variantLabels: Record<ScratchIoVariant, string> = {
    'home-dump': '/home shard dump',
    'scratch-stream': '/scratch + stage',
  }

  switch (stepIndex) {
    case 0: {
      const probed = p >= 0.65
      return {
        eyebrow: 'Step 1 · Visibility vs. storage architecture',
        title: 'Both mounts are shared—but /home caps file count tightly',
        body: 'Because /home and /scratch both appear on login01 and gpu01, scripts often treat them as interchangeable. Checking df -h and quota -s reveals that /home is already at 49.4k / 50.0k inodes (99%) from source trees and dotfiles, while parallel /scratch sits at 1.2k / 2.0M inodes.',
        variantLabels,
        panel: {
          label: 'login01 · storage preflight',
          command: '$ df -h && quota -s',
          lines: [
            { text: '/home/cadet     142G/200G (71%)   files: 49,420 / 50,000 (99%!)', tone: 'amber' },
            { text: '/scratch/cadet   18G/500G  (4%)   files:  1,240 / 2,000,000 (1%)', tone: 'green' },
          ],
        },
        changes: [
          { kind: 'add', text: 'quota -s exposes /home at 49,420 / 50,000 inodes (only ~580 free file slots)' },
          { kind: 'change', text: 'Parallel /scratch offers 2.0M inodes with a 60-day inactivity purge' },
        ],
        hud: [
          { label: '/home bytes', value: '142G / 200G', tone: 'neutral' },
          { label: '/home inodes', value: probed ? '49.4k / 50k (99%)' : 'checking…', tone: 'warn' },
          { label: '/scratch inodes', value: '1.2k / 2.0M (1%)', tone: 'good' },
        ],
        entities: {
          login: { emphasis: true, tone: 'amber', led: 'on', subtitle: 'Preflight' },
          'login-shell': {
            tone: 'amber',
            badge: probed ? '99% inodes' : 'probing',
            rows: compact
              ? [
                  { kind: 'code', text: '$ df -h && quota -s' },
                  { kind: 'kv', key: '/home free', value: '580 files', tone: 'amber', highlight: probed },
                ]
              : [
                  { kind: 'code', text: '$ df -h && quota -s' },
                  { kind: 'kv', key: '/home files', value: '49,420 / 50k', tone: 'amber', highlight: probed },
                  { kind: 'kv', key: '/scratch', value: '1,240 / 2.0M', tone: 'green' },
                ],
          },
          compute: { dimmed: true, led: 'off', subtitle: 'Idle' },
          ranks: { dimmed: true, subtitle: compact ? 'Idle' : '4× A30 idle' },
          iowait: {
            dimmed: true,
            rows: compact
              ? [{ kind: 'code', text: 'Awaiting sbatch', tone: 'muted' }]
              : [
                  { kind: 'code', text: '4 ranks × 250 steps', tone: 'muted' },
                  { kind: 'kv', key: 'Planned', value: '1,000 shards', tone: 'slate' },
                ],
          },
          'home-fs': {
            emphasis: probed,
            tone: 'amber',
            badge: compact ? '99%' : '49.4k / 50k',
            rows: compact
              ? [
                  { kind: 'kv', key: 'Space', value: '142 / 200G', tone: 'slate' },
                  { kind: 'meter', value: 0.99, label: '99% inodes', tone: 'amber' },
                ]
              : [
                  { kind: 'kv', key: 'Bytes', value: '142G / 200G (58G free)', tone: 'slate' },
                  { kind: 'kv', key: 'Inodes', value: '49,420 / 50,000', tone: 'amber', highlight: true },
                  { kind: 'meter', value: 0.99, label: '580 inodes left', tone: 'amber' },
                ],
          },
          'scratch-fs': {
            tone: 'green',
            badge: compact ? '1%' : '1.2k / 2.0M',
            rows: compact
              ? [
                  { kind: 'kv', key: 'Space', value: '18 / 500G', tone: 'green' },
                  { kind: 'meter', value: 0.04, label: '1% inodes', tone: 'green' },
                ]
              : [
                  { kind: 'kv', key: 'Bytes', value: '18G / 500G (482G free)', tone: 'green' },
                  { kind: 'kv', key: 'Inodes', value: '1,240 / 2,000,000', tone: 'green' },
                { kind: 'meter', value: 0.04, label: 'All-flash SSD', tone: 'green' },
                ],
          },
        },
        wires: {
          ...noWires,
          'quota-home': {
            visible: true,
            tone: 'amber',
            drawProgress: Math.min(1, p * 1.8),
            ...compactQuotaHome,
          },
          'quota-scratch': {
            visible: true,
            tone: 'green',
            drawProgress: Math.min(1, p * 1.8),
            ...compactQuotaScratch,
          },
        },
        packets: !compact && p < 0.65
          ? [
              { id: 'q1', wire: 'quota-home', badge: 'quota -s', tone: 'amber', progress: p / 0.65 },
              { id: 'q2', wire: 'quota-scratch', badge: 'df -h', tone: 'green', progress: p / 0.65 },
            ]
          : [],
      }
    }

    case 1: {
      if (isClean) {
        return {
          eyebrow: 'Step 2 · Multi-rank checkpoint stream (/scratch variant)',
          title: 'Streaming 1,000 shards to /scratch keeps GPUs busy',
          body: 'Pointing --ckpt-dir at /scratch/cadet/rescue/ckpt sends all 4 × 250 per-step shard writes to HPC4’s dedicated all-flash SSD /scratch tier, avoiding snapshot journal overhead and tight quotas on backed-up /home (step-wait rates illustrative).',
          variantLabels,
          panel: {
            label: 'gpu01 · 4-rank training step',
            command: 'srun --ntasks=4 --gpus-per-task=1 gpu_train --steps 250 --ckpt-dir /scratch/cadet/ckpt',
            lines: [
              { text: '[ranks 0..3] streaming ckpt_step0001..0250_rank*.pt -> /scratch', tone: 'green' },
              { text: 'I/O wait < 2% · GPUs #0–3 sustaining 1,843 samples/s', tone: 'green' },
            ],
          },
          changes: [
            { kind: 'add', text: '4 ranks stream 1,000 shards to all-flash /scratch/cadet/ckpt' },
            { kind: 'change', text: '/home metadata queue and 14-day snapshots remain untouched' },
          ],
          hud: [
            { label: 'Target mount', value: '/scratch (all-flash)', tone: 'good' },
            { label: 'Write path', value: 'unbacked · low wait', tone: 'good' },
            { label: 'GPU rate', value: '1,843 samp/s', tone: 'good' },
          ],
          entities: {
            login: { dimmed: true, led: 'on', subtitle: 'Monitoring' },
            'login-shell': {
              dimmed: true,
              rows: [{ kind: 'code', text: '$ squeue -u cadet', tone: 'muted' }],
            },
            compute: { emphasis: true, tone: 'green', led: 'active', subtitle: '4× A30 active' },
            ranks: { tone: 'green', subtitle: compact ? 'Streaming' : '4 ranks × 250 shards' },
            iowait: {
              tone: 'green',
              badge: '96% eff',
              rows: compact
                ? [
                    { kind: 'kv', key: 'Rate', value: '1,843/s', tone: 'green', highlight: true },
                    { kind: 'kv', key: 'I/O wait', value: '< 2%', tone: 'green' },
                  ]
                : [
                    { kind: 'kv', key: 'Throughput', value: '1,843 samp/s', tone: 'green', highlight: true },
                    { kind: 'kv', key: 'I/O wait', value: '< 2% (all-flash)', tone: 'green' },
                    { kind: 'code', text: 'GPUs #0–3 stay fed', tone: 'muted' },
                  ],
            },
            'home-fs': {
              tone: 'slate',
              badge: compact ? 'safe' : 'untouched',
              rows: compact
                ? [{ kind: 'kv', key: 'Files', value: '49.4k / 50k', tone: 'slate' }]
                : [
                    { kind: 'kv', key: 'Inodes', value: '49,420 / 50,000', tone: 'slate' },
                    { kind: 'code', text: '0 shard writes on /home', tone: 'muted' },
                  ],
            },
            'scratch-fs': {
              emphasis: true,
              tone: 'green',
              badge: compact ? '+1k .pt' : '+1,000 shards',
              rows: compact
                ? [
                    { kind: 'kv', key: 'Files', value: '2.2k / 2.0M', tone: 'green', highlight: true },
                    { kind: 'meter', value: 0.06, label: '0.1% inodes', tone: 'green' },
                  ]
                : [
                    { kind: 'kv', key: 'Streamed', value: '1,000 .pt shards', tone: 'green', highlight: true },
                    { kind: 'kv', key: 'Inodes', value: '2,240 / 2,000,000', tone: 'green' },
                    { kind: 'meter', value: 0.06, label: 'All-flash SSD', tone: 'green' },
                  ],
            },
          },
          wires: {
            ...noWires,
            'scratch-shards': { visible: true, active: true, tone: 'green', drawProgress: Math.min(1, p * 1.6) },
          },
          packets: p < 0.85
            ? [{ id: 's1', wire: 'scratch-shards', badge: '4× shards', tone: 'green', progress: p / 0.85 }]
            : [],
        }
      }

      const stalled = p >= 0.55
      return {
        eyebrow: 'Step 2 · Small-file metadata storm (/home variant)',
        title: '1,000 small checkpoint files serialize on /home metadata',
        body: 'Four GPU ranks saving ckpt_step*.pt every step issue 1,000 separate file creations, directory locks, and snapshot journal updates on backed-up /home—stalling A30 compute on NFS metadata latency.',
        variantLabels,
        panel: {
          label: 'gpu01 · misconfigured AI script',
          command: 'srun gpu_train --steps 250 --ckpt-dir /home/cadet/rescue/checkpoints',
          lines: [
            { text: '4 ranks × 250 steps = 1,000 open()/write()/fsync() metadata ops', tone: 'amber' },
            { text: stalled ? 'NFS MDS queue saturated -> GPUs idle in D-state I/O wait' : 'Bursting small files to /home…', tone: 'coral' },
          ],
        },
        changes: [
          { kind: 'add', text: '4 ranks hammer /home with 1,000 tiny per-step checkpoint creations' },
          { kind: 'change', text: 'GPU step time dominated by serialized NFS metadata locks' },
        ],
        hud: [
          { label: 'Target mount', value: '/home (backed up)', tone: 'bad' },
          { label: 'Metadata ops', value: '1,000 creates', tone: 'warn' },
          { label: 'GPU state', value: stalled ? 'stalled on I/O' : 'writing…', tone: 'bad' },
        ],
        entities: {
          login: { dimmed: true, led: 'on', subtitle: 'Shared MDS' },
          'login-shell': {
            dimmed: true,
            rows: [{ kind: 'code', text: 'ls ~/rescue lags…', tone: 'amber' }],
          },
          compute: { emphasis: true, tone: 'amber', led: 'warn', subtitle: 'I/O stalled' },
          ranks: { tone: 'amber', subtitle: compact ? 'Bursting' : '1,000 small .pt writes' },
          iowait: {
            emphasis: stalled,
            tone: 'coral',
            badge: stalled ? 'I/O WAIT' : 'burst',
            rows: compact
              ? [
                  { kind: 'kv', key: 'MDS lock', value: 'serialized', tone: 'coral', highlight: stalled },
                  { kind: 'kv', key: 'GPU util', value: '14% (idle)', tone: 'amber' },
                ]
              : [
                  { kind: 'kv', key: 'MDS queue', value: 'serialized locks', tone: 'coral', highlight: stalled },
                  { kind: 'kv', key: 'GPU util', value: '14% (waiting on fsync)', tone: 'amber' },
                  { kind: 'code', text: '14d backup tracks churn', tone: 'muted' },
                ],
          },
          'home-fs': {
            emphasis: true,
            tone: 'coral',
            badge: compact ? '99.9%' : (stalled ? '49.9k / 50k' : 'climbing…'),
            rows: compact
              ? [
                  { kind: 'kv', key: 'Inodes', value: '49.9k / 50k', tone: 'coral', highlight: true },
                  { kind: 'meter', value: 0.995, label: 'MDS hot', tone: 'coral' },
                ]
              : [
                  { kind: 'kv', key: 'Creating', value: 'ckpt_step0001..0580.pt', tone: 'coral', highlight: true },
                  { kind: 'kv', key: 'Inodes', value: '49,960 / 50,000', tone: 'coral' },
                  { kind: 'meter', value: 0.995, label: '40 slots left!', tone: 'coral' },
                ],
          },
          'scratch-fs': {
            dimmed: true,
            dashed: true,
            badge: 'idle',
            rows: compact
              ? [{ kind: 'code', text: 'Unused (2.0M free)', tone: 'muted' }]
              : [
                  { kind: 'code', text: 'Unused by script', tone: 'muted' },
                  { kind: 'kv', key: 'Free inodes', value: '1,998,760', tone: 'muted' },
                ],
          },
        },
        wires: {
          ...noWires,
          'home-shards': {
            visible: true,
            active: true,
            tone: 'coral',
            drawProgress: Math.min(1, p * 1.7),
            ...compactHomeShards,
          },
        },
        packets: p < 0.88
          ? [{ id: 'h1', wire: 'home-shards', badge: '1,000 .pt', tone: 'coral', progress: p / 0.88 }]
          : [],
      }
    }

    case 2: {
      if (isClean) {
        return {
          eyebrow: 'Step 3 · Quota headroom (/scratch variant)',
          title: '2.0M parallel inodes absorb shard sweeps effortlessly',
          body: 'On /scratch, 1,000 checkpoint shards raise inode usage from 1,240 to 2,240 out of 2,000,000 (0.1%), while /home stays safely below its 50,000-inode ceiling.',
          variantLabels,
          panel: {
            label: 'quota -s during /scratch run',
            command: '$ quota -s',
            lines: [
              { text: '/home/cadet     142G/200G   files: 49,420 / 50,000    (healthy)', tone: 'green' },
              { text: '/scratch/cadet   19G/500G   files:  2,240 / 2,000,000 (0.1% used)', tone: 'green' },
            ],
          },
          changes: [
            { kind: 'change', text: 'All 1,000 shards complete with zero EDQUOT errors' },
            { kind: 'add', text: '/home retains 580 free inodes for source edits and summaries' },
          ],
          hud: [
            { label: '/home inodes', value: '49,420 / 50k', tone: 'good' },
            { label: '/scratch inodes', value: '2,240 / 2.0M', tone: 'good' },
            { label: 'Job status', value: 'RUNNING -> 0:0', tone: 'good' },
          ],
          entities: {
            login: { tone: 'green', led: 'on', subtitle: 'Healthy' },
            'login-shell': {
              tone: 'green',
              rows: compact
                ? [{ kind: 'kv', key: 'quota -s', value: 'OK (0.1%)', tone: 'green' }]
                : [
                    { kind: 'code', text: '$ quota -s' },
                    { kind: 'kv', key: 'Status', value: 'Both mounts healthy', tone: 'green' },
                  ],
            },
            compute: { tone: 'green', led: 'active', subtitle: 'Completed' },
            ranks: { tone: 'green', subtitle: compact ? '250 steps' : '250/250 steps' },
            iowait: {
              tone: 'green',
              badge: 'PASS',
              rows: compact
                ? [{ kind: 'kv', key: 'Shards', value: '1,000 OK', tone: 'green', highlight: true }]
                : [
                    { kind: 'kv', key: 'Written', value: '1,000 / 1,000 shards', tone: 'green', highlight: true },
                    { kind: 'kv', key: 'ExitCode', value: '0:0 (COMPLETED)', tone: 'green' },
                  ],
            },
            'home-fs': {
              tone: 'green',
              badge: 'safe',
              rows: compact
                ? [{ kind: 'kv', key: 'Inodes', value: '49.4k / 50k', tone: 'green' }]
                : [
                    { kind: 'kv', key: 'Bytes', value: '142G / 200G', tone: 'slate' },
                    { kind: 'kv', key: 'Inodes', value: '49,420 / 50,000', tone: 'green' },
                  ],
            },
            'scratch-fs': {
              emphasis: true,
              tone: 'green',
              badge: compact ? '0.1%' : '0.1% used',
              rows: compact
                ? [
                    { kind: 'kv', key: 'Inodes', value: '2.2k / 2.0M', tone: 'green', highlight: true },
                    { kind: 'meter', value: 0.05, label: 'Plenty free', tone: 'green' },
                  ]
                : [
                    { kind: 'kv', key: 'Inodes', value: '2,240 / 2,000,000', tone: 'green', highlight: true },
                    { kind: 'meter', value: 0.05, label: '1.997M inodes free', tone: 'green' },
                  ],
            },
          },
          wires: {
            ...noWires,
            'scratch-shards': { visible: true, tone: 'green' },
          },
          packets: [],
        }
      }

      const crashed = p >= 0.5
      return {
        eyebrow: 'Step 3 · Why EDQUOT fires with 58 GB still free',
        title: '/home hits 50,000-inode hard limit at shard #580 and crashes',
        body: 'Even with 58 GB of byte space still free on /home, shard #580 exhausts the 50,000-inode cap. Linux returns Errno 122 (Disk quota exceeded), crashing the Slurm job and leaving /home wedged until partial shards are deleted.',
        variantLabels,
        panel: {
          label: 'slurm-1405015.out & quota -s',
          command: '$ sacct && quota -s',
          lines: [
            { text: "OSError: [Errno 122] Disk quota exceeded: '~/rescue/checkpoints/ckpt_step0074_rank2.pt'", tone: 'coral' },
            { text: '/home/cadet   143G/200G (57G free!)   files: 50000* / 50000 EXCEEDED', tone: 'coral' },
          ],
        },
        changes: [
          { kind: 'add', text: 'Errno 122 (EDQUOT) aborts Rank 2 at 50,000 / 50,000 inodes' },
          { kind: 'change', text: 'Job fails (1:0) and /home blocks new files despite 57 GB free space' },
        ],
        hud: [
          { label: '/home bytes', value: '143G / 200G (free!)', tone: 'neutral' },
          { label: '/home inodes', value: '50,000 / 50k (100%)', tone: 'bad' },
          { label: 'Slurm job', value: crashed ? 'FAILED (1:0)' : 'aborting…', tone: 'bad' },
        ],
        entities: {
          login: { tone: 'coral', led: 'warn', subtitle: 'Home full!' },
          'login-shell': {
            tone: 'coral',
            badge: 'EXCEEDED',
            rows: compact
              ? [
                  { kind: 'code', text: '$ quota -s' },
                  { kind: 'kv', key: 'files', value: '50000* FULL', tone: 'coral', highlight: true },
                ]
              : [
                  { kind: 'code', text: '$ quota -s' },
                  { kind: 'kv', key: '/home space', value: '143G / 200G (OK)', tone: 'slate' },
                  { kind: 'kv', key: '/home files', value: '50000* EXCEEDED', tone: 'coral', highlight: true },
                ],
          },
          compute: { emphasis: true, tone: 'coral', led: 'warn', subtitle: 'FAILED 1:0' },
          ranks: { tone: 'coral', subtitle: compact ? 'Aborted' : 'Rank 2 aborted' },
          iowait: {
            tone: 'coral',
            badge: 'EDQUOT',
            rows: compact
              ? [
                  { kind: 'code', text: 'Errno 122: EDQUOT', tone: 'coral' },
                  { kind: 'kv', key: 'sacct', value: 'FAILED 1:0', tone: 'coral', highlight: true },
                ]
              : [
                  { kind: 'code', text: 'OSError: [Errno 122] EDQUOT', tone: 'coral' },
                  { kind: 'kv', key: 'Stopped at', value: 'shard 580 / 1,000', tone: 'coral', highlight: true },
                  { kind: 'kv', key: 'sacct', value: 'FAILED (ExitCode 1:0)', tone: 'coral' },
                ],
          },
          'home-fs': {
            emphasis: true,
            tone: 'coral',
            badge: compact ? 'FULL' : '100% INODES',
            rows: compact
              ? [
                  { kind: 'kv', key: 'Bytes', value: '57G free!', tone: 'slate' },
                  { kind: 'meter', value: 1, label: '50k/50k FULL', tone: 'coral' },
                ]
              : [
                  { kind: 'kv', key: 'Bytes', value: '143G / 200G (57G still free)', tone: 'slate' },
                  { kind: 'kv', key: 'Inodes', value: '50,000* / 50,000 HARD CAP', tone: 'coral', highlight: true },
                  { kind: 'meter', value: 1, label: 'EDQUOT · 0 files free', tone: 'coral' },
                ],
          },
          'scratch-fs': {
            dimmed: true,
            dashed: true,
            rows: compact
              ? [{ kind: 'code', text: '1.99M files free', tone: 'muted' }]
              : [
                  { kind: 'kv', key: 'Inodes', value: '1,240 / 2,000,000 (1%)', tone: 'muted' },
                  { kind: 'code', text: 'Ready for shard stream', tone: 'muted' },
                ],
          },
        },
        wires: {
          ...noWires,
          'home-shards': {
            visible: true,
            dashed: true,
            faultMark: true,
            tone: 'coral',
            ...compactHomeShards,
          },
        },
        pins: crashed
          ? [{ id: 'edquot-pin', target: 'home-fs', label: compact ? 'EDQUOT: 50k!' : 'Errno 122: 50k inodes!', tone: 'coral', align: 'top-right' }]
          : [],
        packets: [],
      }
    }

    case 3: {
      const streamed = p >= 0.65
      return {
        eyebrow: 'Step 4 · Clean /home & redirect bulk writes to /scratch',
        title: 'Clean leaked shards and stream checkpoints to /scratch',
        body: 'Remove partial checkpoints from /home (rm -rf ~/rescue/checkpoints), create /scratch/cadet/rescue, and route both #SBATCH --output and --ckpt-dir to parallel /scratch.',
        variantLabels,
        panel: {
          label: 'Remediation commands',
          command: '$ rm -rf ~/rescue/checkpoints && mkdir -p /scratch/cadet/rescue',
          lines: [
            { text: '#SBATCH --output=/scratch/cadet/rescue/slurm-%j.out', tone: 'green' },
            { text: 'srun --ntasks=4 --gpus-per-task=1 gpu_train --ckpt-dir /scratch/cadet/rescue/ckpt', tone: 'green' },
          ],
        },
        changes: [
          { kind: 'remove', text: 'Purged leaked partial shards from /home/cadet (freed ~580 inodes)' },
          { kind: 'add', text: 'Routed 1,000 checkpoint shards and job logs to /scratch/cadet/rescue' },
        ],
        hud: [
          { label: '/home cleanup', value: '49.4k / 50k (OK)', tone: 'good' },
          { label: '/scratch stream', value: streamed ? '1,000 shards' : 'streaming…', tone: 'good' },
          { label: 'Purge window', value: '60d inactivity', tone: 'neutral' },
        ],
        entities: {
          login: { tone: 'blue', led: 'on', subtitle: 'Cleaned' },
          'login-shell': {
            tone: 'blue',
            rows: compact
              ? [
                  { kind: 'code', text: 'rm -rf ~/rescue/checkpoints' },
                  { kind: 'code', text: 'mkdir -p /scratch/...', tone: 'green' },
                ]
              : [
                  { kind: 'code', text: '$ rm -rf ~/rescue/checkpoints' },
                  { kind: 'code', text: '$ mkdir -p /scratch/cadet/rescue', tone: 'green' },
                  { kind: 'kv', key: '/home', value: '580 inodes restored', tone: 'green' },
                ],
          },
          compute: { emphasis: true, tone: 'green', led: 'active', subtitle: '4× A30 streaming' },
          ranks: { tone: 'green', subtitle: compact ? '1 GPU/rk' : '4 ranks · 1 GPU each' },
          iowait: {
            tone: 'green',
            badge: streamed ? '1,843/s' : 'running',
            rows: compact
              ? [
                  { kind: 'kv', key: 'GPUs', value: 'A30 #0–3', tone: 'green' },
                  { kind: 'kv', key: 'Shards', value: streamed ? '1,000' : 'writing', tone: 'green', highlight: streamed },
                ]
              : [
                  { kind: 'kv', key: 'Placement', value: '1 rank / A30 (#0–3)', tone: 'green' },
                  { kind: 'kv', key: 'Throughput', value: '1,843.2 samples/s', tone: 'green', highlight: streamed },
                  { kind: 'code', text: 'Logs + ckpts on /scratch', tone: 'muted' },
                ],
          },
          'home-fs': {
            tone: 'green',
            badge: 'clean',
            rows: compact
              ? [
                  { kind: 'kv', key: 'Inodes', value: '49.4k / 50k', tone: 'green' },
                  { kind: 'code', text: 'Scripts & code only', tone: 'muted' },
                ]
              : [
                  { kind: 'kv', key: 'Inodes', value: '49,420 / 50,000 (restored)', tone: 'green' },
                  { kind: 'code', text: 'rescue_train.sbatch  src/', tone: 'slate' },
                ],
          },
          'scratch-fs': {
            emphasis: true,
            tone: 'green',
            badge: compact ? '1k .pt' : (streamed ? '1,000 .pt' : 'receiving'),
            rows: compact
              ? [
                  { kind: 'kv', key: 'Inodes', value: '2.2k / 2.0M', tone: 'green', highlight: streamed },
                  { kind: 'code', text: '60d auto-purge', tone: 'muted' },
                ]
              : [
                  { kind: 'kv', key: 'Checkpoints', value: '1,000 shards + slurm.out', tone: 'green', highlight: streamed },
                  { kind: 'kv', key: 'Inodes', value: '2,241 / 2,000,000 (0.1%)', tone: 'green' },
                  { kind: 'code', text: '60-day purge · not backed up', tone: 'muted' },
                ],
          },
        },
        wires: {
          ...noWires,
          'scratch-shards': {
            visible: true,
            active: true,
            tone: 'green',
            drawProgress: Math.min(1, p * 1.7),
          },
        },
        packets: p < 0.72
          ? [{ id: 's1', wire: 'scratch-shards', badge: 'ckpt .pt', tone: 'green', progress: p / 0.72 }]
          : [],
      }
    }

    default: {
      const staged = p >= 0.68
      return {
        eyebrow: 'Step 5 · Durable result hygiene',
        title: 'Keep raw shards on /scratch; stage 1 verified summary to /home',
        body: 'Because /scratch is purged after 60 days of inactivity and is not backed up, stage only your compact verified summary (verified_summary.txt: +1 inode, < 4 KB) back to /home—getting 14-day backup protection at 0.002% inode cost.',
        variantLabels,
        panel: {
          label: 'Two-tier storage split',
          command: '--ckpt-dir /scratch/cadet/rescue/ckpt --summary-out ~/rescue/verified_summary.txt',
          lines: [
            { text: '/scratch/cadet/rescue/ckpt/           -> 1,000 raw shards (parallel, ephemeral)', tone: 'green' },
            { text: '/home/cadet/rescue/verified_summary.txt -> 1 compact PASS report (backed up 14d)', tone: 'blue' },
          ],
        },
        changes: [
          { kind: 'add', text: 'Staged verified_summary.txt (+1 inode) into backed-up /home/cadet' },
          { kind: 'change', text: '1,000 bulk shards remain on /scratch away from backup snapshots' },
        ],
        hud: [
          { label: '/scratch bulk', value: '1,000 shards (60d)', tone: 'good' },
          { label: '/home staged', value: staged ? '+1 summary file' : 'staging…', tone: 'good' },
          { label: 'Backup safety', value: '14d protected', tone: 'good' },
        ],
        entities: {
          login: { tone: 'blue', led: 'on', subtitle: 'Ready to inspect' },
          'login-shell': {
            tone: 'blue',
            rows: compact
              ? [
                  { kind: 'code', text: 'cat ~/rescue/...' },
                  { kind: 'kv', key: 'Result', value: '[PASS]', tone: 'green', highlight: staged },
                ]
              : [
                  { kind: 'code', text: '$ cat ~/rescue/verified_summary.txt' },
                  { kind: 'kv', key: 'Verdict', value: '4/4 GPUs · [PASS]', tone: 'green', highlight: staged },
                ],
          },
          compute: { tone: 'blue', led: 'on', subtitle: 'COMPLETED 0:0' },
          ranks: { tone: 'green', subtitle: compact ? 'Done' : 'Job finished' },
          iowait: {
            emphasis: !staged,
            tone: 'blue',
            badge: '0:0',
            rows: compact
              ? [
                  { kind: 'kv', key: 'Summary', value: '1 file (<4K)', tone: 'blue', highlight: true },
                  { kind: 'kv', key: 'Status', value: 'COMPLETED', tone: 'green' },
                ]
              : [
                  { kind: 'kv', key: 'Summary', value: '1 file · 280 B', tone: 'blue', highlight: true },
                  { kind: 'kv', key: 'sacct', value: 'COMPLETED (0:0)', tone: 'green' },
                ],
          },
          'home-fs': {
            emphasis: staged,
            tone: 'blue',
            badge: compact ? '+1 file' : '+1 file (14d)',
            rows: compact
              ? [
                  { kind: 'kv', key: 'Inodes', value: '49,421 / 50k', tone: 'blue', highlight: staged },
                  { kind: 'code', text: 'verified_summary.txt', tone: 'blue' },
                ]
              : [
                  { kind: 'code', text: 'rescue_train.sbatch   verified_summary.txt', tone: 'blue' },
                  { kind: 'kv', key: 'Inodes', value: '49,421 / 50,000 (+1 file)', tone: 'green', highlight: staged },
                  { kind: 'code', text: 'Backed up for 14 days', tone: 'muted' },
                ],
          },
          'scratch-fs': {
            tone: 'green',
            badge: compact ? 'shards' : 'bulk shards',
            rows: compact
              ? [
                  { kind: 'kv', key: 'Shards', value: '1,000 .pt', tone: 'green' },
                  { kind: 'code', text: 'Prune when done', tone: 'muted' },
                ]
              : [
                  { kind: 'code', text: 'ckpt/ckpt_step0001..0250_rank*.pt', tone: 'green' },
                  { kind: 'kv', key: 'Inodes', value: '2,241 / 2,000,000 (0.1%)', tone: 'green' },
                ],
          },
        },
        wires: {
          ...noWires,
          'scratch-shards': { visible: true, tone: 'green' },
          'stage-summary': {
            visible: true,
            active: true,
            tone: 'blue',
            drawProgress: Math.min(1, p * 1.7),
          },
        },
        packets: p < 0.68
          ? [{ id: 'sum1', wire: 'stage-summary', badge: 'summary.txt', tone: 'blue', progress: p / 0.68 }]
          : [],
      }
    }
  }
}

export const scratchIoStageSpec: SchematicStageSpec<
  ScratchIoEntity,
  ScratchIoWire,
  never,
  ScratchIoVariant
> = {
  id: 'scratch-io',
  svgTitle: 'Scratch vs. /home I/O behavior and inode quotas',
  svgDesc:
    'Five-step diagram comparing 1,000 small checkpoint shard writes and 50,000-inode EDQUOT failures on backed-up /home against parallel streaming to /scratch and staging one compact verified summary back to /home.',
  wideSize: { w: 900, h: 380 },
  compactSize: { w: 380, h: 480 },
  entities: scratchIoEntities,
  wires: scratchIoWires,
  maxPackets: ['q1', 'q2', 'h1', 's1', 'sum1'],
  maxPins: ['edquot-pin'],
  evaluate: evaluateScratchIoFrame,
}
