import type { SandboxWorkbenchHandle } from '@malsuryc/sandbox/ui'
import type { Game } from './engine/game.ts'
import {
  ASC02_NUMA_CARDS,
  ASC02_NUMA_MISSION_ID,
  asc02NumaRooflineMission,
} from './asc02-numa-mission.ts'
import {
  CLUSTER_ONBOARDING_CARDS,
  CLUSTER_ONBOARDING_ID,
  CLUSTER_SANDBOX_STARTERS,
  SANDBOX_STORAGE_PREFIX,
  clusterOnboardingMission,
} from './cluster-onboarding-mission.ts'
import type { ClusterSandboxRoute } from './cluster-onboarding-mission.ts'
import {
  WS26_CLUSTER_RESCUE_CARDS,
  WS26_CLUSTER_RESCUE_ID,
  ws26ClusterRescueMission,
} from './ws26-cluster-rescue-mission.ts'
import { conceptForAward } from '../platform/codex.ts'
import { entryLink, link } from '../platform/links.ts'

export interface MountedClusterSandbox {
  dispose(): void
}

export function mountClusterSandboxPage(
  host: HTMLElement,
  mode: ClusterSandboxRoute,
  game: Game,
): MountedClusterSandbox {
  const isOnboarding = mode === 'cluster-onboarding'
  const isWs26Rescue = mode === 'ws26-cluster-rescue'
  const isAsc02Numa = mode === 'asc02-numa-roofline'
  const isGuidedMission = isOnboarding || isWs26Rescue || isAsc02Numa
  const activeMissionSpec = isOnboarding
    ? clusterOnboardingMission
    : isWs26Rescue
      ? ws26ClusterRescueMission
      : isAsc02Numa
        ? asc02NumaRooflineMission
        : null
  const activeMissionId = isOnboarding
    ? CLUSTER_ONBOARDING_ID
    : isWs26Rescue
      ? WS26_CLUSTER_RESCUE_ID
      : isAsc02Numa
        ? ASC02_NUMA_MISSION_ID
        : null
  const activeCards = isOnboarding
    ? CLUSTER_ONBOARDING_CARDS
    : isWs26Rescue
      ? WS26_CLUSTER_RESCUE_CARDS
      : isAsc02Numa
        ? ASC02_NUMA_CARDS
        : []

  let disposed = false
  let handle: SandboxWorkbenchHandle | null = null

  const wrapper = document.createElement('section')
  wrapper.className = 'cluster-sandbox-page'
  wrapper.dataset.sandboxMode = mode

  const peerLink = isGuidedMission
    ? `<a class="mode-link" data-route="#practice/sandbox" href="#practice/sandbox">Open Cluster Sandbox →</a>`
    : `<a class="mode-link is-next-mission" data-route="#practice/cluster-onboarding" href="#practice/cluster-onboarding">Guided Onboarding Practice →</a>`

  const contextStripHtml = isOnboarding
    ? `<div class="cluster-sandbox-bar" data-tone="green">
        <div class="cluster-sandbox-bar-links">
          <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
          ${link('#lesson/first-job', 'Learn · First Job Submission')}
          ${link('#lesson/module-load', 'Learn · Module Load & PATH')}
          ${link('#lesson/scratch-io', 'Learn · Storage I/O')}
          ${link('#weeks/ws26-02-cluster', 'Week 02 brief')}
          <span class="mission-ref-label">Cards:</span>
          ${CLUSTER_ONBOARDING_CARDS.map(key => entryLink(conceptForAward(key))).join('')}
        </div>
        <div class="cluster-sandbox-bar-actions">
          <span class="status-pill" data-sandbox-status>Active practice</span>
          ${peerLink}
        </div>
      </div>
      <div class="mission-complete-banner" data-tone="green" data-sandbox-complete hidden>
        <p data-sandbox-outcome role="status"></p>
        <div class="mission-complete-actions">
          <a class="mode-link is-complete-cta" data-route="#practice/ws26-cluster-rescue" href="#practice/ws26-cluster-rescue">Next: Week 02 AI-Script Rescue →</a>
          <a class="mode-link" data-route="#weeks/ws26-02-cluster" href="#weeks/ws26-02-cluster">Week 02 brief</a>
          <a class="mode-link" data-route="#practice/sandbox" href="#practice/sandbox">Open Cluster Sandbox</a>
          <a class="mode-link" data-route="#practice" href="#practice">All missions</a>
        </div>
      </div>`
    : isWs26Rescue
      ? `<div class="cluster-sandbox-bar" data-tone="green">
          <div class="cluster-sandbox-bar-links">
            <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
            ${link('#lesson/first-job', 'Learn · Job Walkthrough')}
            ${link('#lesson/module-load', 'Learn · Environment Modules')}
            ${link('#lesson/scratch-io', 'Learn · Storage I/O')}
            ${link('#weeks/ws26-02-cluster', 'Week 02 brief')}
            <span class="mission-ref-label">Cards:</span>
            ${WS26_CLUSTER_RESCUE_CARDS.map(key => entryLink(conceptForAward(key))).join('')}
          </div>
          <div class="cluster-sandbox-bar-actions">
            <span class="status-pill" data-sandbox-status>Active practice</span>
            ${peerLink}
          </div>
        </div>
        <div class="mission-complete-banner" data-tone="green" data-sandbox-complete hidden>
          <p data-sandbox-outcome role="status"></p>
          <div class="mission-complete-actions">
            <a class="mode-link is-complete-cta" data-route="#weeks/ws26-02-cluster" href="#weeks/ws26-02-cluster">Back to Week 02 brief →</a>
            <a class="mode-link" data-route="#practice/sandbox" href="#practice/sandbox">Open Cluster Sandbox</a>
            <a class="mode-link" data-route="#practice" href="#practice">All missions</a>
          </div>
        </div>`
      : isAsc02Numa
        ? `<div class="cluster-sandbox-bar" data-tone="amber">
            <div class="cluster-sandbox-bar-links">
              <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
              ${link('#lesson/numa-first-touch', 'Learn · First-Touch & NUMA')}
              ${link('#lesson/cache-tiling', 'Learn · Cache Tiling & SIMD')}
              ${link('#weeks/asc27-memory-numa', 'ASC02 brief')}
              <span class="mission-ref-label">Cards:</span>
              ${ASC02_NUMA_CARDS.map(key => entryLink(conceptForAward(key))).join('')}
            </div>
            <div class="cluster-sandbox-bar-actions">
              <span class="status-pill" data-sandbox-status>Active practice</span>
              ${peerLink}
            </div>
          </div>
          <div class="practice-toolbar" data-tone="slate" data-asc02-preflight>
            <p class="mode-note">New to <code>srun</code>, <code>sbatch</code>, Lmod, or <code>/scratch</code>? Start with ${link('#weeks/ws26-02-cluster', 'Week 02 · Slurm, Stack & /scratch')}, ${link('#lesson/first-job', 'Learn · Job Walkthrough')}, or ${link('#practice/cluster-onboarding', 'Practice · Cluster Onboarding')}.</p>
          </div>
          <div class="mission-complete-banner" data-tone="amber" data-sandbox-complete hidden>
            <p data-sandbox-outcome role="status"></p>
            <div class="mission-complete-actions">
              <a class="mode-link is-complete-cta" data-route="#practice/kernel-roofline" href="#practice/kernel-roofline">Next: Lab 2 GEMM Roofline →</a>
              <a class="mode-link" data-route="#weeks/asc27-memory-numa" href="#weeks/asc27-memory-numa">Back to ASC02 brief</a>
              <a class="mode-link" data-route="#practice" href="#practice">All missions</a>
            </div>
          </div>`
        : `<div class="cluster-sandbox-bar" data-tone="blue">
            <div class="cluster-sandbox-bar-links">
              <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
              ${link('#lesson/first-job', 'Learn · First Job Submission')}
              ${link('#lesson/module-load', 'Learn · Module Load & PATH')}
              ${link('#lesson/scratch-io', 'Learn · Storage I/O')}
              ${link('#lesson/numa-first-touch', 'Learn · First-Touch & NUMA')}
              ${link('#practice/kernels', 'Kernel Arena')}
              ${link('#cluster', 'Inspect · HPC4 Cluster Map')}
            </div>
            <div class="cluster-sandbox-bar-actions">
              <span class="status-pill">Simulated HPC4 · Free Play</span>
              ${peerLink}
            </div>
          </div>`

  wrapper.innerHTML = `${contextStripHtml}
    <div class="cluster-sandbox-mount" data-sandbox-mount>
      <div class="lesson-loading" role="status">Loading simulated HPC4 cluster…</div>
    </div>`

  const syncGuidedStatus = (outcomeText?: string) => {
    if (!isGuidedMission || activeMissionId === null) return
    const done = game.isComplete(activeMissionId)
    const pill = wrapper.querySelector<HTMLElement>('[data-sandbox-status]')
    if (pill) {
      pill.textContent = done ? 'Complete ✓' : 'Active practice'
      pill.classList.toggle('is-done', done)
    }
    const banner = wrapper.querySelector<HTMLElement>('[data-sandbox-complete]')
    const outcome = wrapper.querySelector<HTMLElement>('[data-sandbox-outcome]')
    if (banner && outcome) {
      banner.hidden = !done
      const defaultMsg = isAsc02Numa
        ? 'ASC02 NUMA & Roofline complete ✓ · NUMA Locality, Cache Locality, Hardware Telemetry, and Slurm cards marked practiced.'
        : isWs26Rescue
          ? 'Week 02 Cluster Rescue complete ✓ · Slurm, Spack, Lmod, Shared Storage, and Command Audit cards marked practiced.'
          : 'Cluster Onboarding complete ✓ · Login Node, Slurm, Lmod, and Shared Storage cards marked practiced.'
      outcome.textContent = done ? (outcomeText ?? defaultMsg) : ''
    }
  }
  syncGuidedStatus()

  host.replaceChildren(wrapper)

  const mountSlot = wrapper.querySelector<HTMLElement>('[data-sandbox-mount]')!
  const mountRoot = document.createElement('div')

  void Promise.all([
    import('@malsuryc/sandbox/ui'),
    import('@malsuryc/sandbox/ui/styles.css'),
  ])
    .then(async ([{ mountSandbox }]) => {
      if (disposed) return
      mountSlot.replaceChildren(mountRoot)
      const mounted = await mountSandbox(
        mountRoot,
        activeMissionSpec && activeMissionId !== null
          ? {
              chrome: 'embedded',
              mission: activeMissionSpec,
              storageKeyPrefix: SANDBOX_STORAGE_PREFIX,
              onComplete(evaluation) {
                if (disposed) return
                game.store.complete(activeMissionId, [...activeCards])
                syncGuidedStatus(`${evaluation.summary} Atlas cards marked practiced.`)
              },
            }
          : {
              chrome: 'embedded',
              playgroundStarters: CLUSTER_SANDBOX_STARTERS,
              storageKeyPrefix: SANDBOX_STORAGE_PREFIX,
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
      console.error('Could not load @malsuryc/sandbox/ui', error)
      if (!disposed) {
        mountSlot.innerHTML = '<div class="mode-panel" data-tone="coral"><p>Could not load the cluster sandbox module. Reload the page to try again.</p></div>'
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
