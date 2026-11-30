import { evidence } from '../model.ts'
import { createSchematicStageScene } from '../stage/renderer.ts'
import type { StageScenarioOptions } from '../stage/types.ts'
import {
  scratchIoStageSpec,
  scratchIoSteps,
  type ScratchIoVariant,
} from './story.ts'

export const lesson: StageScenarioOptions<ScratchIoVariant> = {
  id: 'scratch-io',
  title: 'Scratch vs. /home I/O behavior',
  subtitle: 'Inode quotas, small-file metadata stalls on /home, parallel /scratch streaming, and summary staging',
  diagramLabel: 'Interactive /home vs. /scratch checkpoint I/O diagram',
  steps: scratchIoSteps,
  variants: {
    label: 'Checkpoint path',
    defaultId: 'home-dump',
    options: [
      { id: 'home-dump', label: '/home shard dump' },
      { id: 'scratch-stream', label: '/scratch + stage' },
    ],
  },
  footer: {
    note: 'Published HPC4 storage retention · illustrative sandbox inode cap (50k vs. 2.0M)',
    sourceLabel: 'HPC4 storage policy',
    sourceHref: evidence.storageSource,
  },
  mountScene: canvas => createSchematicStageScene(canvas, scratchIoStageSpec),
}
