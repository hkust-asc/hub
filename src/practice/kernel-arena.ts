import type { KernelArenaHandle } from '@malsuryc/sandbox/kernels'
import type { Game } from './engine/game.ts'
import {
  KERNEL_ARENA_STORAGE_PREFIX,
  KERNEL_ROOFLINE_CARDS,
  KERNEL_ROOFLINE_MISSION_ID,
} from './kernel-arena-meta.ts'
import type { KernelArenaRoute } from './kernel-arena-meta.ts'
import { conceptForAward } from '../platform/codex.ts'
import { entryLink, link } from '../platform/links.ts'

export interface MountedKernelArenaPage {
  dispose(): void
}

export function mountKernelArenaPage(
  host: HTMLElement,
  mode: KernelArenaRoute,
  game: Game,
): MountedKernelArenaPage {
  const isGuided = mode === 'kernel-roofline'
  let disposed = false
  let handle: KernelArenaHandle | null = null

  const wrapper = document.createElement('section')
  wrapper.className = 'cluster-sandbox-page'
  wrapper.dataset.sandboxMode = mode

  const peerLink = isGuided
    ? `<a class="mode-link" data-route="#practice/kernels" href="#practice/kernels">Open Kernel Arena →</a>`
    : `<a class="mode-link is-next-mission" data-route="#practice/kernel-roofline" href="#practice/kernel-roofline">Guided Roofline Lab →</a>`

  const contextStripHtml = isGuided
    ? `<div class="cluster-sandbox-bar" data-tone="amber">
        <div class="cluster-sandbox-bar-links">
          <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
          ${link('#lesson/cache-tiling', 'Learn · Cache Tiling & SIMD')}
          ${link('#lesson/cache-lines', 'Learn · Cache Lines')}
          ${link('#lesson/numa-first-touch', 'Learn · First-Touch & NUMA')}
          ${link('#weeks/asc27-memory-numa', 'ASC02 brief')}
          <span class="mission-ref-label">Cards:</span>
          ${KERNEL_ROOFLINE_CARDS.map(key => entryLink(conceptForAward(key))).join('')}
        </div>
        <div class="cluster-sandbox-bar-actions">
          <span class="status-pill" data-sandbox-status>Active practice</span>
          ${peerLink}
        </div>
      </div>
      <div class="practice-toolbar" data-tone="amber" data-roofline-bridge>
        <p class="mode-note"><strong>Lab 1 → Lab 2 shift:</strong> ${link('#practice/asc02-numa-roofline', 'Lab 1 (NUMA stencil)')} lifted memory bandwidth <code>B</code> for a low-reuse stencil (<code>I = 0.25</code>); Lab 2 holds <code>B</code> fixed and uses 48 KiB L1d tiling + Wasm SIMD128 to push high-reuse GEMM intensity <code>I</code> past Ridge Point <code>I*</code> (WebGPU WGSL optional).</p>
      </div>
      <div class="mission-complete-banner" data-tone="amber" data-sandbox-complete hidden>
        <p data-sandbox-outcome role="status"></p>
        <div class="mission-complete-actions">
          <a class="mode-link is-complete-cta" data-route="#weeks/asc27-memory-numa" href="#weeks/asc27-memory-numa">Back to ASC02 brief →</a>
          <a class="mode-link" data-route="#practice/kernels" href="#practice/kernels">Open Kernel Arena →</a>
          <a class="mode-link" data-route="#practice" href="#practice">All missions</a>
        </div>
      </div>`
    : `<div class="cluster-sandbox-bar" data-tone="blue">
        <div class="cluster-sandbox-bar-links">
          <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
          ${link('#lesson/cache-tiling', 'Learn · Cache Tiling & SIMD')}
          ${link('#lesson/cache-lines', 'Learn · Cache Lines')}
          ${link('#lesson/numa-first-touch', 'Learn · First-Touch & NUMA')}
          ${link('#practice/sandbox', 'Cluster Sandbox')}
        </div>
        <div class="cluster-sandbox-bar-actions">
          <span class="status-pill">Real Silicon · Wasm SIMD128 &amp; WebGPU</span>
          ${peerLink}
        </div>
      </div>`

  wrapper.innerHTML = `${contextStripHtml}
    <div class="cluster-sandbox-mount" data-sandbox-mount>
      <div class="lesson-loading" role="status">Loading freestanding Wasm SIMD128 &amp; WebGPU kernel arena…</div>
    </div>`

  const syncGuidedStatus = (outcomeText?: string) => {
    if (!isGuided) return
    const done = game.isComplete(KERNEL_ROOFLINE_MISSION_ID)
    const pill = wrapper.querySelector<HTMLElement>('[data-sandbox-status]')
    if (pill) {
      pill.textContent = done ? 'Complete ✓' : 'Active practice'
      pill.classList.toggle('is-done', done)
    }
    const banner = wrapper.querySelector<HTMLElement>('[data-sandbox-complete]')
    const outcome = wrapper.querySelector<HTMLElement>('[data-sandbox-outcome]')
    if (banner && outcome) {
      banner.hidden = !done
      outcome.textContent = done
        ? (outcomeText ?? 'GEMM Roofline Lab complete ✓ · Cache Locality and Hardware Telemetry cards marked practiced.')
        : ''
    }
  }
  syncGuidedStatus()

  host.replaceChildren(wrapper)

  const mountSlot = wrapper.querySelector<HTMLElement>('[data-sandbox-mount]')!
  const mountRoot = document.createElement('div')

  void import('@malsuryc/sandbox/kernels')
    .then(async ({ mountKernelArena, climbTheRooflineMission }) => {
      if (disposed) return
      mountSlot.replaceChildren(mountRoot)
      // Keep theme omitted so Hub's root CSS filter handles dark mode without double-inversion.
      const mounted = await mountKernelArena(
        mountRoot,
        isGuided
          ? {
              chrome: 'embedded',
              mission: climbTheRooflineMission,
              storageKeyPrefix: KERNEL_ARENA_STORAGE_PREFIX,
              onComplete(evaluation) {
                if (disposed) return
                game.store.complete(KERNEL_ROOFLINE_MISSION_ID, [...KERNEL_ROOFLINE_CARDS])
                syncGuidedStatus(`${evaluation.summary} Atlas cards marked practiced.`)
              },
            }
          : {
              chrome: 'embedded',
              storageKeyPrefix: KERNEL_ARENA_STORAGE_PREFIX,
            },
      )
      if (disposed) {
        mounted.dispose()
        mountRoot.remove()
        return
      }
      handle = mounted
    })
    .catch(error => {
      console.error('Could not load @malsuryc/sandbox/kernels', error)
      if (!disposed) {
        mountSlot.innerHTML = '<div class="mode-panel" data-tone="coral"><p>Could not load the compute kernel arena module. Reload the page to try again.</p></div>'
      }
    })

  return {
    dispose() {
      if (disposed) return
      disposed = true
      if (handle) {
        handle.dispose()
        handle = null
      }
      mountRoot.remove()
    },
  }
}
