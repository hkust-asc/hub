import { createSchematicStageScene } from '../stage/renderer.ts'
import type { StageScenarioOptions } from '../stage/types.ts'
import { cacheStageSpec, cacheSteps } from './story.ts'
import type { CacheVariant } from './story.ts'

export const lesson: StageScenarioOptions<CacheVariant> = {
  id: 'cache-lines',
  title: 'Cache lines & loop order',
  subtitle: '64-byte bursts · ijk vs. ikj',
  diagramLabel: 'Interactive cache-line and loop-order diagram',
  steps: cacheSteps,
  variants: {
    label: 'Loop order',
    defaultId: 'ijk',
    options: [
      { id: 'ijk', label: 'Column stride (ijk)' },
      { id: 'ikj', label: 'Row stream (ikj)' },
    ],
  },
  footer: {
    note: '64 B cache line (8 × FP64) · Illustrative 3-row slice at N = 2048',
    sourceLabel: 'Open Stage 1 cache lab',
    sourceHref: 'https://hkust-asc.github.io/asc27-curriculum/stage1-foundations.html#cache',
  },
  mountScene: canvas => createSchematicStageScene(canvas, cacheStageSpec),
}
