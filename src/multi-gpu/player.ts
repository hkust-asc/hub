import { evidence } from '../model.ts'
import { createSchematicStageScene } from '../stage/renderer.ts'
import type { StageScenarioOptions } from '../stage/types.ts'
import { multiGpuStageSpec, multiGpuSteps, type MultiGpuVariant } from './story.ts'

export const lesson: StageScenarioOptions<MultiGpuVariant> = {
  id: 'multi-gpu',
  title: 'Multi-GPU & MPI across nodes',
  subtitle: 'Measured PHB peer buses · 1-rank-per-GPU binding · Ring All-Reduce · 200G RoCE overlap',
  diagramLabel: 'Interactive multi-GPU PHB and 200 Gbps RoCE collective diagram',
  steps: multiGpuSteps,
  variants: {
    label: 'Node PCIe profile',
    defaultId: 'cn02',
    options: [
      { id: 'cn02', label: 'cn02 (×8/×8 · 6.59 GB/s)' },
      { id: 'cn01', label: 'cn01 (×4/×16 · 3.29 GB/s)' },
    ],
  },
  footer: {
    note: 'Measured asc-hpc PHB peer rates (cn01 3.29 GB/s, cn02 6.59 GB/s, HBM2 778 GB/s) + published HPC4 200 Gbps RoCE',
    sourceLabel: 'HPC4 specification',
    sourceHref: evidence.hardwareSource,
  },
  mountScene: canvas => createSchematicStageScene(canvas, multiGpuStageSpec),
}
