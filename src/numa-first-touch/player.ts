import { createSchematicStageScene } from '../stage/renderer.ts'
import type { StageScenarioOptions } from '../stage/types.ts'
import { numaStageSpec, numaSteps } from './story.ts'
import type { NumaVariant } from './story.ts'

export const lesson: StageScenarioOptions<NumaVariant> = {
  id: 'numa-first-touch',
  title: 'First-touch & dual-socket NUMA',
  subtitle: 'Page faults · UPI hops · Roofline slope',
  diagramLabel: 'Interactive dual-socket NUMA First-Touch and Roofline diagram',
  steps: numaSteps,
  variants: {
    label: 'Placement policy',
    defaultId: 'serial',
    options: [
      { id: 'serial', label: 'Serial init (Core 0)' },
      { id: 'parallel', label: 'Parallel + close' },
    ],
  },
  footer: {
    note: 'Dual-socket Xeon Gold 6448Y schematic (2 × 32C, 2 × 8ch DDR5 ~372 GB/s STREAM Triad; 256 GiB on sandbox cpu01, 512 GB on HPC4 A30 nodes)',
    sourceLabel: 'Open Stage 1 NUMA & Roofline lab',
    sourceHref: 'https://hkust-asc.github.io/asc27-curriculum/stage1-foundations.html#numa',
  },
  mountScene: canvas => createSchematicStageScene(canvas, numaStageSpec),
}
