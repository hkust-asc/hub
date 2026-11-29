import type { SandboxWorkbenchHandle } from '@malsuryc/sandbox/ui'
import type { Game } from './engine/game.ts'
import {
  CLUSTER_ONBOARDING_CARDS,
  CLUSTER_ONBOARDING_ID,
  CLUSTER_SANDBOX_STARTERS,
  SANDBOX_STORAGE_PREFIX,
  clusterOnboardingMission,
} from './cluster-onboarding-mission.ts'
import type { ClusterSandboxRoute } from './cluster-onboarding-mission.ts'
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
  let disposed = false
  let handle: SandboxWorkbenchHandle | null = null

  const wrapper = document.createElement('section')
  wrapper.className = 'cluster-sandbox-page'
  wrapper.dataset.sandboxMode = mode

  const peerLink = isOnboarding
    ? `<a class="mode-link" data-route="#practice/sandbox" href="#practice/sandbox">Open Cluster Sandbox →</a>`
    : `<a class="mode-link is-next-mission" data-route="#practice/cluster-onboarding" href="#practice/cluster-onboarding">Guided Onboarding Practice →</a>`

  const contextStripHtml = isOnboarding
    ? `<div class="cluster-sandbox-bar" data-tone="green">
        <div class="cluster-sandbox-bar-links">
          <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
          ${link('#lesson/first-job', 'Learn · First Job Submission')}
          ${link('#lesson/module-load', 'Learn · Module Load & PATH')}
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
          <a class="mode-link is-complete-cta" data-route="#practice/sandbox" href="#practice/sandbox">Open Cluster Sandbox →</a>
          <a class="mode-link" data-route="#practice" href="#practice">All missions</a>
        </div>
      </div>`
    : `<div class="cluster-sandbox-bar" data-tone="blue">
        <div class="cluster-sandbox-bar-links">
          <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
          ${link('#lesson/first-job', 'Learn · First Job Submission')}
          ${link('#lesson/module-load', 'Learn · Module Load & PATH')}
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

  const syncOnboardingStatus = (outcomeText?: string) => {
    if (!isOnboarding) return
    const done = game.isComplete(CLUSTER_ONBOARDING_ID)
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
        ? (outcomeText ?? 'Cluster Onboarding complete ✓ · Login Node, Slurm, Lmod, and Shared Storage cards marked practiced.')
        : ''
    }
  }
  syncOnboardingStatus()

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
        isOnboarding
          ? {
              chrome: 'embedded',
              mission: clusterOnboardingMission,
              storageKeyPrefix: SANDBOX_STORAGE_PREFIX,
              onComplete(evaluation) {
                if (disposed) return
                game.store.complete(CLUSTER_ONBOARDING_ID, [...CLUSTER_ONBOARDING_CARDS])
                syncOnboardingStatus(`${evaluation.summary} Atlas cards marked practiced.`)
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
