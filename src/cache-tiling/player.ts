import { createSchematicStageScene } from '../stage/renderer.ts'
import type { StageScenarioOptions } from '../stage/types.ts'
import { tilingStageSpec, tilingSteps } from './story.ts'
import type { TilingVariant } from './story.ts'

export const lesson: StageScenarioOptions<TilingVariant> = {
  id: 'cache-tiling',
  title: 'Cache tiling & SIMD Roofline',
  subtitle: '48 KiB L1d · Ridge Point I* · SIMD128 FMA',
  diagramLabel: 'Interactive L1d cache blocking, Ridge Point I*, and SIMD128 GEMM diagram',
  steps: tilingSteps,
  variants: {
    label: 'Kernel blocking',
    defaultId: 'unblocked',
    options: [
      { id: 'unblocked', label: 'Unblocked ikj' },
      { id: 'tiled', label: 'Tiled B = 32' },
    ],
  },
  footer: {
    note: '48 KiB L1d per core (3 × 32² × 8 B = 24 KiB FP64 / 12 KiB FP32) + freestanding Wasm SIMD128 v128 micro-kernel',
    sourceLabel: 'Open Stage 1 M04 Roofline explorer',
    sourceHref: 'https://hkust-asc.github.io/asc27-curriculum/stage1-foundations.html#roofline',
  },
  mountScene: canvas => createSchematicStageScene(canvas, tilingStageSpec),
}
