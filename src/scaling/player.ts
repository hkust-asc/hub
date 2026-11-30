import { createSchematicStageScene } from '../stage/renderer.ts'
import type { StageScenarioOptions } from '../stage/types.ts'
import { scalingStageSpec, scalingSteps, type ScalingVariant } from './story.ts'

export const lesson: StageScenarioOptions<ScalingVariant> = {
  id: 'scaling',
  title: 'Power caps, precision & scaling limits',
  subtitle: '150 W Roofline · Volta FP16 vs. Ampere BF16 · Strong- vs. weak-scaling knees',
  diagramLabel: 'Interactive 150 W power-capped Roofline and multi-GPU scaling diagram',
  steps: scalingSteps,
  variants: {
    label: 'Power envelope',
    defaultId: 'cap150',
    options: [
      { id: 'cap150', label: '150 W Cap (asc-hpc)' },
      { id: 'tdp300', label: '300 W Uncapped TDP' },
    ],
  },
  footer: {
    note: 'Measured asc-hpc V100 (778 GB/s HBM2, 7.06–7.84 TF FP64 @ 150 W) + ASC27 Stage 1–4 Roofline & power-cap curriculum',
    sourceLabel: 'ASC27 curriculum',
    sourceHref: 'https://hkust-asc.github.io/asc27-curriculum/',
  },
  mountScene: canvas => createSchematicStageScene(canvas, scalingStageSpec),
}
