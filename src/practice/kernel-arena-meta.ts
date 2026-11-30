export type KernelArenaRoute = 'kernels' | 'kernel-roofline'

/** Reserved numeric ID in ProgressStore.completed so existing Progress schema stays unchanged. */
export const KERNEL_ROOFLINE_MISSION_ID = 103

/** Concept award keys unlocked in ProgressStore.cards when Climb the GEMM Roofline completes. */
export const KERNEL_ROOFLINE_CARDS = ['cache-locality', 'hardware'] as const

export const KERNEL_ARENA_STORAGE_PREFIX = 'hpc4-hub:kernels'

export const KERNEL_ROOFLINE_TITLE =
  'Climb the GEMM Roofline from Cache Thrash to Vector Peak'

export const KERNEL_ROOFLINE_OBJECTIVE =
  'Complete all 4 Roofline milestones at N ≥ 256 while keeping Frobenius relative error within strict verification bounds (< 1e-12 for FP64, < 1e-5 for FP32).'

export function clearKernelArenaStorage(
  storage: { removeItem?(key: string): void; setItem?(key: string, value: string): void } | undefined,
): void {
  if (!storage) return
  for (const key of [
    `${KERNEL_ARENA_STORAGE_PREFIX}:knobs`,
    `${KERNEL_ARENA_STORAGE_PREFIX}:knobs:climb-the-roofline`,
    `${KERNEL_ARENA_STORAGE_PREFIX}:wgsl:wgsl_naive`,
    `${KERNEL_ARENA_STORAGE_PREFIX}:wgsl:wgsl_workgroup_tiled`,
    `${KERNEL_ARENA_STORAGE_PREFIX}:wgsl:wgsl_coarsened_4x4`,
  ]) {
    try {
      if (storage.removeItem) storage.removeItem(key)
      else storage.setItem?.(key, '')
    } catch {
      // Ignore storage errors in private/restricted browsing contexts.
    }
  }
}
