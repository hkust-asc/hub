import type { LessonId } from '../catalog.ts'

// A mission can rehearse a skill used in several scenarios without owning those lessons.
export const missionLessons: Record<number, readonly LessonId[]> = {
  1: ['linux-fs'],
  2: ['linux-fs'],
  3: ['streams'],
  4: ['module-load'],
  5: ['cache-lines'],
  6: ['cache-lines'],
}

export interface FieldQuest {
  id: string
  title: string
  detail: string
  example: string
  anchor: string
  href?: string
  linkLabel?: string
}

export interface WorkshopWeek {
  id: string
  title: string
  description: string
  source: string
  lessons: LessonId[]
  missions: number[]
  concepts: string[]
  quests: FieldQuest[]
  fieldHeading?: string
  fieldLead?: {
    before: string
    linkText: string
    after: string
  }
}

export interface PracticeGroup {
  id: string
  eyebrow: string
  title: string
  subtitle: string
  weekId?: string
  tone: 'blue' | 'green' | 'amber' | 'slate'
  missions: readonly number[]
}

export const practiceGroups: readonly PracticeGroup[] = [
  {
    id: 'week-1',
    eyebrow: 'Week 01',
    title: 'Linux basics & remote shell',
    subtitle: 'Filesystem paths, permissions, standard streams, and PATH lookup.',
    weekId: 'asc01',
    tone: 'green',
    missions: [1, 2, 3, 4],
  },
  {
    id: 'asc27-first-principles',
    eyebrow: 'ASC01',
    title: 'Hardware telemetry & benchmark verification',
    subtitle: 'Triage node contention, inspect CPU & cache bounds in Bash, verify unit-stride ikj speedups, and audit AI benchmark commands.',
    weekId: 'asc27-first-principles',
    tone: 'amber',
    missions: [5, 6],
  },
]

export const weeks: readonly WorkshopWeek[] = [
  {
    id: 'asc01', title: 'Week 01: Linux basics & Git',
    description: 'Trace a path, separate output, and leave a job running after disconnecting. Then use those skills on the class training server.',
    source: 'https://github.com/hkust-asc/ws26-01-linux-git',
    lessons: ['linux-fs', 'streams', 'ssh-tmux'], missions: [1, 2, 3, 4],
    concepts: ['filesystem', 'paths', 'standard-streams', 'bashrc', 'login-nodes'],
    quests: [
      { id: 'connect', title: 'Connect and explore', anchor: 'quest-1-connect-and-explore',
        detail: 'Use the class account and verify the host fingerprint against the brief. Work in your home directory and use ranger to explore the quest files.',
        example: 'mkdir -p ~/workspace' },
      { id: 'collect', title: 'Redirect output and use tmux', anchor: 'quest-2-redirect-output-and-use-tmux',
        detail: 'Collect the sensor result and diagnostics separately. Run the long simulation inside tmux, detach, reattach, then inspect its result.',
        example: 'tmux attach -t sim' },
      { id: 'submit', title: 'Submit a profile', anchor: 'quest-3-submit-a-profile',
        detail: 'Create your own submission branch and folder. Check git status before committing, then open a profile PR following the workshop rules. Do not include a student ID or legal full name.',
        example: 'git status' },
      { id: 'report', title: 'Bonus: report a bug', anchor: 'quest-4-bonus-bug-report',
        detail: 'Inspect the supplied matrix multiplication exercise. Describe the bug and proposed fix in an issue; do not push a fix to main.',
        example: 'less quests/matmul_buggy.c' },
    ],
  },
  {
    id: 'asc27-first-principles',
    title: 'ASC01: ASC27 First-Principles Curriculum',
    description: 'Connect first-principles HPC physics to physical memory walls: see why 64-byte cache lines make inner-loop stride decisive, then trace how DDR5, dual-socket NUMA, PCIe, and GPU HBM2 stay separate.',
    source: 'https://hkust-asc.github.io/asc27-curriculum/',
    lessons: ['cache-lines', 'host-to-gpu'],
    missions: [5, 6],
    concepts: ['cache-locality', 'cpu-sockets', 'host-memory', 'numa-locality', 'pcie-bus', 'hardware', 'audit'],
    fieldHeading: 'Across the curriculum & Stage 1 kickoff',
    fieldLead: {
      before: 'Use the ',
      linkText: 'ASC27 curriculum site',
      after: ' for equations, interactive physics sliders, and weekly lab criteria. Every check below runs on any local Linux machine—no cluster account required yet.',
    },
    quests: [
      {
        id: 'layers',
        title: 'Place each curriculum layer on hardware boundaries',
        anchor: 'knowledge-graph',
        linkLabel: 'Open knowledge graph ↗',
        detail: 'Inspect the 5-layer graph (A1–E3) and check which bottlenecks happen inside L1–L3 cache, across dual CPU sockets, across PCIe into GPU HBM2, or over the 200G RoCE fabric.',
        example: 'lscpu && free -h',
      },
      {
        id: 'stage1-labs',
        title: 'Stage 1: time ijk vs. ikj cache-line walks and Roofline ceilings',
        anchor: 'cache',
        href: 'https://hkust-asc.github.io/asc27-curriculum/stage1-foundations.html#cache',
        linkLabel: 'Open Stage 1 labs ↗',
        detail: 'Compare column-stride (ijk) against row-stream (ikj) matrix loops and check operational intensity on the Stage 1 Roofline explorer ahead of the W01–W02 GEMM and stencil benchmarks.',
        example: 'gcc -O3 -std=c11 -o gemm_o3 gemm.c -lm',
      },
      {
        id: 'audit-run',
        title: 'Audit compiler flags and FP64 accuracy when benchmarking',
        anchor: 'roadmap',
        linkLabel: 'Check Stage 1 roadmap ↗',
        detail: 'Before trusting AI-generated C kernels or optimization flags, verify fast-math has not broken precision by checking max elementwise error against a naive FP64 reference.',
        example: './gemm_o3 --order ikj --verify-fp64',
      },
    ],
  },
]
