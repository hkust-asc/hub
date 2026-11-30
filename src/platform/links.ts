import { entries, entriesForCategory, getCategory, getEntry, routeForEntry, routeForTarget } from '../catalog.ts'
import type { CategoryDef, EntryDef, LessonId } from '../catalog.ts'
import type { StageContinuation, StageContinuationLink } from '../stage/types.ts'
import {
  ASC02_NUMA_MISSION_ID,
} from '../practice/asc02-numa-mission.ts'
import {
  CLUSTER_ONBOARDING_ID,
} from '../practice/cluster-onboarding-mission.ts'
import {
  KERNEL_ROOFLINE_MISSION_ID,
} from '../practice/kernel-arena-meta.ts'
import {
  WS26_CLUSTER_RESCUE_ID,
} from '../practice/ws26-cluster-rescue-mission.ts'
import { missionLessons, weeks } from './curriculum.ts'

export function escapeHtml(value: string | number) {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)
}

export function link(route: string, label: string) {
  return `<a class="mode-link" data-route="${escapeHtml(route)}" href="${escapeHtml(route)}">${escapeHtml(label)}</a>`
}

export function entryLink(id: string) {
  const entry = getEntry(id)!
  return link(routeForEntry(entry)!, entry.shortTitle)
}

const lessonReferences: Partial<Record<LessonId, string[]>> = {
  'linux-fs': ['filesystem', 'paths', 'dotfiles'],
  streams: ['standard-streams'],
  'module-load': ['path', 'environment'],
  'scratch-io': ['shared-storage', 'filesystem', 'slurm'],
  'ssh-tmux': ['signals'],
  'cache-lines': ['cache-locality', 'host-memory', 'cpu-sockets'],
  'numa-first-touch': ['numa-locality', 'cache-locality', 'cpu-sockets', 'host-memory'],
  'cache-tiling': ['cache-locality', 'cpu-sockets', 'host-memory'],
  'multi-gpu': ['roce-fabric', 'pcie-bus', 'gpu-device', 'slurm'],
  scaling: ['gpu-device', 'cache-locality', 'hardware'],
}

export function conceptsForLesson(id: LessonId) {
  const entry = getEntry(id)!
  return [...new Set([...(lessonReferences[id] ?? []), ...entry.related,
    ...entries.filter(e => e.kind === 'subject' && e.related.includes(id)).map(e => e.id)])]
    .filter(key => getEntry(key)?.kind === 'subject')
}

const sandboxLessonLinks: Partial<Record<LessonId, readonly { route: string; label: string }[]>> = {
  'first-job': [
    { route: '#practice/cluster-onboarding', label: 'Practice · Cluster Onboarding' },
    { route: '#practice/ws26-cluster-rescue', label: 'Practice · Week 02 Cluster Rescue' },
    { route: '#practice/sandbox', label: 'Cluster Sandbox' },
  ],
  'module-load': [
    { route: '#practice/cluster-onboarding', label: 'Practice · Cluster Onboarding' },
    { route: '#practice/ws26-cluster-rescue', label: 'Practice · Week 02 Cluster Rescue' },
    { route: '#practice/sandbox', label: 'Cluster Sandbox' },
  ],
  'scratch-io': [
    { route: '#practice/ws26-cluster-rescue', label: 'Practice · Week 02 Cluster Rescue' },
    { route: '#practice/cluster-onboarding', label: 'Practice · Cluster Onboarding' },
    { route: '#practice/sandbox', label: 'Cluster Sandbox' },
  ],
  'cache-lines': [
    { route: '#practice/kernel-roofline', label: 'Practice · GEMM Roofline Lab' },
    { route: '#practice/kernels', label: 'Kernel Arena' },
  ],
  'numa-first-touch': [
    { route: '#practice/asc02-numa-roofline', label: 'Practice · ASC02 NUMA & Roofline' },
    { route: '#practice/kernel-roofline', label: 'Practice · GEMM Roofline Lab' },
    { route: '#practice/sandbox', label: 'Cluster Sandbox' },
  ],
  'cache-tiling': [
    { route: '#practice/kernel-roofline', label: 'Practice · GEMM Roofline Lab' },
    { route: '#practice/kernels', label: 'Kernel Arena' },
    { route: '#practice/asc02-numa-roofline', label: 'Practice · ASC02 NUMA & Roofline' },
  ],
  'multi-gpu': [
    { route: '#practice/cluster-onboarding', label: 'Practice · Cluster Onboarding' },
    { route: '#practice/ws26-cluster-rescue', label: 'Practice · Week 02 Cluster Rescue' },
    { route: '#practice/sandbox', label: 'Cluster Sandbox' },
  ],
  scaling: [
    { route: '#practice/kernel-roofline', label: 'Practice · GEMM Roofline Lab' },
    { route: '#practice/kernels', label: 'Kernel Arena' },
  ],
}

export function lessonLinks(id: LessonId) {
  const missions = Object.entries(missionLessons).filter(([, lessons]) => lessons.includes(id))
  const sandboxLinks = sandboxLessonLinks[id] ?? []
  return `<nav class="mode-links" aria-label="Practice and references">
    ${missions.map(([n]) => link(`#practice/${n}`, `Practice · Mission ${n}`)).join('')}
    ${sandboxLinks.map(item => link(item.route, item.label)).join('')}
    ${conceptsForLesson(id).map(entryLink).join('')}
    ${weeks.filter(w => w.lessons.includes(id)).map(w => link(`#weeks/${w.id}`, w.title)).join('')}
  </nav>`
}

export function lessonContinuation(
  id: LessonId,
  options: { readonly completedMissions?: ReadonlySet<number> } = {},
): StageContinuation {
  const entry = getEntry(id)!
  const pairedMissions = Object.entries(missionLessons)
    .filter(([, lessons]) => lessons.includes(id))
    .map(([n]) => Number(n))
  const catScenarios = entriesForCategory(entry.category).filter(item => item.kind === 'scenario')
  const catIdx = catScenarios.findIndex(item => item.id === id)
  const nextScenario = catIdx >= 0 ? catScenarios[catIdx + 1] : undefined

  let primary: StageContinuationLink
  let kicker = 'Up next'
  const secondary: StageContinuationLink[] = []

  if (pairedMissions.length > 0) {
    const chosenMission = pairedMissions.find(m => !options.completedMissions?.has(m)) ?? pairedMissions[0]!
    kicker = 'Up next · Apply in terminal'
    primary = {
      route: `#practice/${chosenMission}`,
      label: `Practice · Mission ${chosenMission}`,
      kind: 'practice',
    }
    for (const m of pairedMissions) {
      if (m !== chosenMission) {
        secondary.push({
          route: `#practice/${m}`,
          label: `Practice · Mission ${m}`,
          kind: 'practice',
        })
      }
    }
    if (nextScenario) {
      secondary.push({
        route: routeForEntry(nextScenario)!,
        label: `Next: ${nextScenario.shortTitle}`,
        kind: 'lesson',
      })
    }
    if (id === 'module-load') {
      secondary.push(
        {
          route: '#practice/cluster-onboarding',
          label: 'Practice · Cluster Onboarding',
          kind: 'practice',
        },
        {
          route: '#practice/ws26-cluster-rescue',
          label: 'Practice · Week 02 Cluster Rescue',
          kind: 'practice',
        },
      )
    }
    if (id === 'cache-lines') {
      secondary.push({
        route: '#practice/kernel-roofline',
        label: 'Practice · GEMM Roofline Lab',
        kind: 'practice',
      })
    }
  } else if (id === 'first-job') {
    const onboardingDone = options.completedMissions?.has(CLUSTER_ONBOARDING_ID) ?? false
    const rescueDone = options.completedMissions?.has(WS26_CLUSTER_RESCUE_ID) ?? false
    kicker = 'Up next · Simulated HPC4 cluster'
    if (!onboardingDone) {
      primary = {
        route: '#practice/cluster-onboarding',
        label: 'Practice · Cluster Onboarding',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/ws26-cluster-rescue',
          label: 'Practice · Week 02 Cluster Rescue',
          kind: 'practice',
        },
        {
          route: '#practice/sandbox',
          label: 'Cluster Sandbox',
          kind: 'practice',
        },
      )
    } else {
      primary = {
        route: '#practice/sandbox',
        label: 'Open Cluster Sandbox',
        kind: 'practice',
      }
      if (!rescueDone) {
        secondary.push({
          route: '#practice/ws26-cluster-rescue',
          label: 'Practice · Week 02 Cluster Rescue',
          kind: 'practice',
        })
      }
      secondary.push({
        route: '#practice/cluster-onboarding',
        label: 'Practice · Cluster Onboarding',
        kind: 'practice',
      })
    }
    if (nextScenario) {
      secondary.push({
        route: routeForEntry(nextScenario)!,
        label: `Next: ${nextScenario.shortTitle}`,
        kind: 'lesson',
      })
    }
  } else if (id === 'scratch-io') {
    const rescueDone = options.completedMissions?.has(WS26_CLUSTER_RESCUE_ID) ?? false
    const onboardingDone = options.completedMissions?.has(CLUSTER_ONBOARDING_ID) ?? false
    kicker = 'Up next · Week 02 cluster rescue'
    if (!rescueDone) {
      primary = {
        route: '#practice/ws26-cluster-rescue',
        label: 'Practice · Week 02 Cluster Rescue',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/cluster-onboarding',
          label: 'Practice · Cluster Onboarding',
          kind: 'practice',
        },
        {
          route: '#practice/sandbox',
          label: 'Cluster Sandbox',
          kind: 'practice',
        },
      )
    } else if (!onboardingDone) {
      primary = {
        route: '#practice/cluster-onboarding',
        label: 'Practice · Cluster Onboarding',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/ws26-cluster-rescue',
          label: 'Practice · Week 02 Cluster Rescue',
          kind: 'practice',
        },
        {
          route: '#practice/sandbox',
          label: 'Cluster Sandbox',
          kind: 'practice',
        },
      )
    } else {
      primary = {
        route: '#practice/sandbox',
        label: 'Open Cluster Sandbox',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/ws26-cluster-rescue',
          label: 'Practice · Week 02 Cluster Rescue',
          kind: 'practice',
        },
        {
          route: '#practice/cluster-onboarding',
          label: 'Practice · Cluster Onboarding',
          kind: 'practice',
        },
      )
    }
    if (nextScenario) {
      secondary.push({
        route: routeForEntry(nextScenario)!,
        label: `Next: ${nextScenario.shortTitle}`,
        kind: 'lesson',
      })
    }
  } else if (id === 'numa-first-touch') {
    const asc02Done = options.completedMissions?.has(ASC02_NUMA_MISSION_ID) ?? false
    const kernelDone = options.completedMissions?.has(KERNEL_ROOFLINE_MISSION_ID) ?? false
    kicker = 'Up next · Dual-socket NUMA & Roofline lab'
    if (!asc02Done) {
      primary = {
        route: '#practice/asc02-numa-roofline',
        label: 'Practice · ASC02 NUMA & Roofline',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/kernel-roofline',
          label: 'Practice · GEMM Roofline Lab',
          kind: 'practice',
        },
        {
          route: '#practice/sandbox',
          label: 'Cluster Sandbox',
          kind: 'practice',
        },
      )
    } else if (!kernelDone) {
      primary = {
        route: '#practice/kernel-roofline',
        label: 'Practice · GEMM Roofline Lab',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/asc02-numa-roofline',
          label: 'Practice · ASC02 NUMA & Roofline',
          kind: 'practice',
        },
        {
          route: '#practice/kernels',
          label: 'Kernel Arena',
          kind: 'practice',
        },
      )
    } else {
      primary = {
        route: '#practice/sandbox',
        label: 'Open Cluster Sandbox',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/asc02-numa-roofline',
          label: 'Practice · ASC02 NUMA & Roofline',
          kind: 'practice',
        },
        {
          route: '#practice/kernel-roofline',
          label: 'Practice · GEMM Roofline Lab',
          kind: 'practice',
        },
      )
    }
    if (nextScenario) {
      secondary.push({
        route: routeForEntry(nextScenario)!,
        label: `Next: ${nextScenario.shortTitle}`,
        kind: 'lesson',
      })
    }
  } else if (id === 'cache-tiling') {
    const kernelDone = options.completedMissions?.has(KERNEL_ROOFLINE_MISSION_ID) ?? false
    const asc02Done = options.completedMissions?.has(ASC02_NUMA_MISSION_ID) ?? false
    kicker = 'Up next · L1d tiling & SIMD128 Roofline lab'
    if (!kernelDone) {
      primary = {
        route: '#practice/kernel-roofline',
        label: 'Practice · GEMM Roofline Lab',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/kernels',
          label: 'Kernel Arena',
          kind: 'practice',
        },
        {
          route: '#practice/asc02-numa-roofline',
          label: 'Practice · ASC02 NUMA & Roofline',
          kind: 'practice',
        },
      )
    } else if (!asc02Done) {
      primary = {
        route: '#practice/asc02-numa-roofline',
        label: 'Practice · ASC02 NUMA & Roofline',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/kernel-roofline',
          label: 'Practice · GEMM Roofline Lab',
          kind: 'practice',
        },
        {
          route: '#practice/kernels',
          label: 'Open Kernel Arena',
          kind: 'practice',
        },
      )
    } else {
      primary = {
        route: '#practice/kernels',
        label: 'Open Kernel Arena',
        kind: 'practice',
      }
      secondary.push(
        {
          route: '#practice/kernel-roofline',
          label: 'Practice · GEMM Roofline Lab',
          kind: 'practice',
        },
        {
          route: '#practice/asc02-numa-roofline',
          label: 'Practice · ASC02 NUMA & Roofline',
          kind: 'practice',
        },
      )
    }
  } else if (nextScenario) {
    kicker = 'Up next · Guided walkthrough'
    primary = {
      route: routeForEntry(nextScenario)!,
      label: `Next: ${nextScenario.title}`,
      kind: 'lesson',
    }
  } else {
    kicker = 'Scenario complete · Continue exploring'
    primary = {
      route: '#learn',
      label: 'All walkthroughs',
      kind: 'learn',
    }
  }

  for (const w of weeks.filter(item => item.lessons.includes(id))) {
    secondary.push({
      route: `#weeks/${w.id}`,
      label: w.title,
      kind: 'week',
    })
  }

  for (const relId of entry.related) {
    const rel = getEntry(relId)
    if (rel?.kind === 'scene') {
      const sceneRoute = routeForTarget(rel.target)
      if (sceneRoute) {
        secondary.push({
          route: sceneRoute,
          label: `Inspect · ${rel.shortTitle}`,
          kind: 'scene',
        })
      }
    }
  }

  for (const cid of conceptsForLesson(id).slice(0, 3)) {
    const conceptEntry = getEntry(cid)
    if (conceptEntry) {
      secondary.push({
        route: routeForEntry(conceptEntry)!,
        label: conceptEntry.shortTitle,
        kind: 'concept',
      })
    }
  }

  return { kicker, primary, secondary }
}

export interface ConceptNeighbors {
  readonly category: CategoryDef
  readonly index: number
  readonly total: number
  readonly prev: EntryDef | null
  readonly next: EntryDef | null
}

export function conceptNeighbors(id: string): ConceptNeighbors {
  const entry = getEntry(id)!
  const category = getCategory(entry.category)
  const subjects = entriesForCategory(entry.category).filter(item => item.kind === 'subject')
  const idx = subjects.findIndex(item => item.id === id)
  return {
    category,
    index: idx >= 0 ? idx + 1 : 1,
    total: subjects.length,
    prev: idx > 0 ? subjects[idx - 1]! : null,
    next: idx >= 0 && idx < subjects.length - 1 ? subjects[idx + 1]! : null,
  }
}
