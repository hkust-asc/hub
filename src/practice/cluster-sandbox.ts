import type { SandboxWorkbenchHandle } from '@malsuryc/sandbox/ui'
import type { Game } from './engine/game.ts'
import {
  ASC_HPC_PLAYGROUND_FILES,
  ASC_HPC_SANDBOX_STARTERS,
  ascHpcCustomCommands,
  ascHpcOnboardingMission,
  ascHpcSandboxProfile,
  type OnboardingClusterTarget,
} from './asc-hpc-onboarding.ts'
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

const TARGET_STORAGE_KEY = `${SANDBOX_STORAGE_PREFIX}:target`

function readSavedClusterTarget(): OnboardingClusterTarget {
  try {
    return localStorage.getItem(TARGET_STORAGE_KEY) === 'asc-hpc' ? 'asc-hpc' : 'hpc4'
  } catch {
    return 'hpc4'
  }
}

function writeSavedClusterTarget(target: OnboardingClusterTarget): void {
  try {
    localStorage.setItem(TARGET_STORAGE_KEY, target)
  } catch {
    // Ignore storage failures in restricted browsing contexts.
  }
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
  const supportsTargetSwitch = isOnboarding || mode === 'sandbox'
  let activeTarget: OnboardingClusterTarget = supportsTargetSwitch ? readSavedClusterTarget() : 'hpc4'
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
  let mountSeq = 0
  let handle: SandboxWorkbenchHandle | null = null

  const wrapper = document.createElement('section')
  wrapper.className = 'cluster-sandbox-page'
  wrapper.dataset.sandboxMode = mode

  const peerLink = isGuidedMission
    ? `<a class="mode-link" data-route="#practice/sandbox" href="#practice/sandbox">Open Cluster Sandbox →</a>`
    : `<a class="mode-link is-next-mission" data-route="#practice/cluster-onboarding" href="#practice/cluster-onboarding">Guided Onboarding Practice →</a>`

  const targetSwitchHtml = supportsTargetSwitch
    ? `<div class="segmented-pills" role="group" aria-label="Target cluster profile">
        <button type="button" data-sandbox-target="hpc4" aria-pressed="${String(activeTarget === 'hpc4')}">HPC4 · A30</button>
        <button type="button" data-sandbox-target="asc-hpc" aria-pressed="${String(activeTarget === 'asc-hpc')}">ASC-HPC · V100</button>
      </div>`
    : ''

  const contextStripHtml = isOnboarding
    ? `<div class="cluster-sandbox-bar" data-tone="green">
        <div class="cluster-sandbox-bar-links">
          <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
          ${link('#lesson/first-job', 'Learn · First Job Submission')}
          ${link('#lesson/module-load', 'Learn · Module Load & PATH')}
          ${link('#lesson/scratch-io', 'Learn · Storage I/O')}
          ${link('#weeks/ws26-02-cluster', 'Week 02 brief')}
          ${link('#asc-hpc', 'Inspect · ASC V100 Cluster')}
          <span class="mission-ref-label">Cards:</span>
          ${CLUSTER_ONBOARDING_CARDS.map(key => entryLink(conceptForAward(key))).join('')}
        </div>
        <div class="cluster-sandbox-bar-actions">
          ${targetSwitchHtml}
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
              ${link('#asc-hpc', 'Inspect · ASC V100 Cluster')}
              ${link('#cluster', 'Inspect · HPC4 Cluster Map')}
            </div>
            <div class="cluster-sandbox-bar-actions">
              ${targetSwitchHtml}
              <span class="status-pill" data-freeplay-label>${activeTarget === 'asc-hpc' ? 'Simulated ASC-HPC · Free Play' : 'Simulated HPC4 · Free Play'}</span>
              ${peerLink}
            </div>
          </div>`

  wrapper.innerHTML = `${contextStripHtml}
    <div class="cluster-sandbox-mount" data-sandbox-mount>
      <div class="lesson-loading" role="status">Loading simulated cluster…</div>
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
  let activeRoot: HTMLDivElement | null = null

  const launchTarget = (target: OnboardingClusterTarget) => {
    const token = ++mountSeq
    if (handle) {
      handle.dispose()
      handle = null
    }
    if (activeRoot) {
      activeRoot.remove()
      activeRoot = null
    }
    const localRoot = document.createElement('div')
    activeRoot = localRoot
    mountSlot.innerHTML = `<div class="lesson-loading" role="status">Loading simulated ${target === 'asc-hpc' ? 'ASC-HPC V100' : 'HPC4 A30'} cluster…</div>`

    for (const btn of wrapper.querySelectorAll<HTMLButtonElement>('[data-sandbox-target]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.sandboxTarget === target))
    }
    const freeplayLabel = wrapper.querySelector<HTMLElement>('[data-freeplay-label]')
    if (freeplayLabel) {
      freeplayLabel.textContent =
        target === 'asc-hpc' ? 'Simulated ASC-HPC · Free Play' : 'Simulated HPC4 · Free Play'
    }

    const useAsc = supportsTargetSwitch && target === 'asc-hpc'
    const activeMissionSpec = isOnboarding
      ? useAsc
        ? ascHpcOnboardingMission
        : clusterOnboardingMission
      : isWs26Rescue
        ? ws26ClusterRescueMission
        : isAsc02Numa
          ? asc02NumaRooflineMission
          : null
    const storagePrefix = useAsc ? `${SANDBOX_STORAGE_PREFIX}:asc-hpc` : SANDBOX_STORAGE_PREFIX

    void Promise.all([
      import('@malsuryc/sandbox/ui'),
      import('@malsuryc/sandbox/ui/styles.css'),
    ])
      .then(async ([{ mountSandbox }]) => {
        if (disposed || token !== mountSeq) {
          localRoot.remove()
          return
        }
        mountSlot.replaceChildren(localRoot)
        const mounted = await mountSandbox(
          localRoot,
          activeMissionSpec && activeMissionId !== null
            ? {
                chrome: 'embedded',
                profile: useAsc ? ascHpcSandboxProfile : undefined,
                customCommands: useAsc ? ascHpcCustomCommands : undefined,
                mission: activeMissionSpec,
                storageKeyPrefix: storagePrefix,
                onComplete(evaluation) {
                  if (disposed || token !== mountSeq) return
                  game.store.complete(activeMissionId, [...activeCards])
                  syncGuidedStatus(`${evaluation.summary} Atlas cards marked practiced.`)
                },
              }
            : {
                chrome: 'embedded',
                profile: useAsc ? ascHpcSandboxProfile : undefined,
                customCommands: useAsc ? ascHpcCustomCommands : undefined,
                seedFiles: useAsc ? ASC_HPC_PLAYGROUND_FILES : undefined,
                playgroundStarters: useAsc ? ASC_HPC_SANDBOX_STARTERS : CLUSTER_SANDBOX_STARTERS,
                storageKeyPrefix: storagePrefix,
              },
        )
        if (disposed || token !== mountSeq) {
          mounted.dispose()
          localRoot.remove()
          return
        }
        handle = mounted
      })
      .catch(error => {
        console.error('Could not load @malsuryc/sandbox/ui', error)
        if (!disposed && token === mountSeq) {
          mountSlot.innerHTML = '<div class="mode-panel" data-tone="coral"><p>Could not load the cluster sandbox module. Reload the page to try again.</p></div>'
        }
      })
  }

  wrapper.addEventListener('click', event => {
    const btn = (event.target as Element).closest<HTMLButtonElement>('[data-sandbox-target]')
    if (!btn) return
    const next = btn.dataset.sandboxTarget === 'asc-hpc' ? 'asc-hpc' : 'hpc4'
    if (next === activeTarget && handle) return
    activeTarget = next
    writeSavedClusterTarget(next)
    launchTarget(next)
  })

  launchTarget(activeTarget)

  return {
    dispose() {
      if (disposed) return
      disposed = true
      mountSeq++
      if (handle) {
        handle.dispose()
        handle = null
      }
      if (activeRoot) {
        activeRoot.remove()
        activeRoot = null
      }
    },
  }
}
