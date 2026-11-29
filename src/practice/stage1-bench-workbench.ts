import type {
  EditorSessionState,
  MissionEvaluation,
  SandboxSession as SandboxSessionType,
} from '@malsuryc/sandbox'
import { conceptForAward } from '../platform/codex.ts'
import { entryLink, escapeHtml as esc, link } from '../platform/links.ts'
import type { Game } from './engine/game.ts'
import {
  NOTES_TMUX_PID,
  RUNAWAY_BENCH_PID,
  STAGE1_BENCH_CARDS,
  STAGE1_BENCH_MISSION_ID,
  STAGE1_BENCH_STARTERS,
  STAGE1_BENCH_STORAGE_PREFIX,
  createStage1BenchMission,
  createStage1BenchTracker,
  createStage1CustomCommands,
  stage1WorkstationProfile,
} from './stage1-bench-mission.ts'
import { describeMissionNav } from './workstation.ts'

export interface MountedStage1BenchPage {
  dispose(): void
}

function formatInlineCode(text: string): string {
  return esc(text).replace(/`([^`]+)`/g, '<code>$1</code>')
}

function commonPrefix(items: readonly string[]): string {
  if (!items.length) return ''
  let prefix = items[0]!
  for (let i = 1; i < items.length; i++) {
    const candidate = items[i]!
    while (prefix && !candidate.startsWith(prefix)) {
      prefix = prefix.slice(0, -1)
    }
  }
  return prefix
}

interface InlineTerminalEditor {
  focus(): void
  destroy(): void
}

function mountInlineTerminalEditor(
  container: HTMLElement,
  session: SandboxSessionType,
  state: EditorSessionState,
  onClosed: (summaryLine?: string) => void,
): InlineTerminalEditor {
  const abort = new AbortController()
  const opts = { signal: abort.signal }
  let savedText = state.initialContent
  let dirty = false
  let vimMode: 'normal' | 'insert' | 'command' = state.kind === 'vim' ? 'normal' : 'insert'

  container.innerHTML = `
    <div class="sb-tedit" data-editor-kind="${state.kind}">
      <div class="sb-tedit-bar">
        <span class="sb-tedit-title">
          ${state.kind === 'nano' ? 'GNU nano' : 'VIM'} · ${esc(state.displayPath)}
          <em data-role="dirty-flag">${state.isNewFile ? '[New File]' : ''}</em>
        </span>
        <div class="sb-tedit-quick">
          ${
            state.kind === 'vim'
              ? `<button type="button" class="sb-tedit-btn" data-ed-action="vim-insert">i Insert</button>
                 <button type="button" class="sb-tedit-btn" data-ed-action="vim-wq">:wq Save &amp; Quit</button>
                 <button type="button" class="sb-tedit-btn" data-ed-action="vim-qbang">:q! Quit</button>`
              : `<button type="button" class="sb-tedit-btn" data-ed-action="nano-save">^O Write Out</button>
                 <button type="button" class="sb-tedit-btn" data-ed-action="nano-exit">^X Exit</button>`
          }
        </div>
      </div>
      <textarea
        class="sb-tedit-area"
        data-role="tedit-area"
        spellcheck="false"
        aria-label="${state.kind} editor for ${esc(state.displayPath)}"
      ></textarea>
      <div class="sb-tedit-foot">
        <span class="sb-tedit-status" data-role="tedit-status"></span>
        <input
          class="sb-tedit-ex"
          data-role="tedit-ex"
          type="text"
          spellcheck="false"
          autocomplete="off"
          aria-label="Vim command line"
          hidden
        />
      </div>
    </div>
  `

  const area = container.querySelector<HTMLTextAreaElement>('[data-role="tedit-area"]')!
  const dirtyFlag = container.querySelector<HTMLElement>('[data-role="dirty-flag"]')!
  const statusEl = container.querySelector<HTMLElement>('[data-role="tedit-status"]')!
  const exInput = container.querySelector<HTMLInputElement>('[data-role="tedit-ex"]')!
  area.value = state.initialContent

  function setStatus(msg: string, isError = false): void {
    statusEl.textContent = msg
    statusEl.dataset.error = isError ? 'true' : 'false'
  }

  function updateChrome(): void {
    dirty = area.value !== savedText
    dirtyFlag.textContent = dirty ? '[Modified]' : state.isNewFile ? '[New File]' : ''
    if (state.kind === 'vim') {
      area.readOnly = vimMode !== 'insert'
      exInput.hidden = vimMode !== 'command'
      statusEl.hidden = vimMode === 'command'
      if (vimMode === 'insert') {
        setStatus('-- INSERT -- (Esc for Normal mode)')
      } else if (vimMode === 'normal' && !statusEl.textContent) {
        setStatus('NORMAL — press "i" to edit, ":wq" to save & quit, ":q!" to discard')
      }
    } else {
      area.readOnly = false
      exInput.hidden = true
      statusEl.hidden = false
      if (!statusEl.textContent) {
        setStatus('Ctrl+O or Ctrl+S to save · Ctrl+X to exit')
      }
    }
  }

  async function saveBuffer(): Promise<number> {
    const content = area.value.endsWith('\n') ? area.value : `${area.value}\n`
    await session.saveEditor(content)
    savedText = area.value
    dirty = false
    updateChrome()
    return content.split('\n').length - 1
  }

  function closeWith(summary?: string): void {
    session.closeEditor()
    onClosed(summary)
  }

  async function runEx(raw: string): Promise<void> {
    const cmd = raw.trim().replace(/^:+/, '')
    vimMode = 'normal'
    updateChrome()
    if (cmd === 'w') {
      const lines = await saveBuffer()
      setStatus(`"${state.displayPath}" ${lines}L written`)
      area.focus()
    } else if (cmd === 'wq' || cmd === 'wq!' || cmd === 'x') {
      const lines = await saveBuffer()
      closeWith(`[vim] "${state.displayPath}" ${lines}L written`)
    } else if (cmd === 'q') {
      if (dirty) {
        setStatus('E37: No write since last change (use :wq to save or :q! to discard)', true)
        area.focus()
      } else {
        closeWith(`[vim] closed ${state.displayPath}`)
      }
    } else if (cmd === 'q!') {
      closeWith(`[vim] discarded changes to ${state.displayPath}`)
    } else {
      setStatus(`E492: Not an editor command: ${cmd}`, true)
      area.focus()
    }
  }

  area.addEventListener('input', () => updateChrome(), opts)

  area.addEventListener(
    'keydown',
    e => {
      if (state.kind === 'nano') {
        if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'o' || e.key.toLowerCase() === 's')) {
          e.preventDefault()
          void saveBuffer().then(lines => setStatus(`[ Wrote ${lines} lines to ${state.displayPath} ]`))
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
          e.preventDefault()
          if (dirty) {
            void saveBuffer().then(lines => closeWith(`[nano] saved & closed ${state.displayPath} (${lines}L)`))
          } else {
            closeWith(`[nano] closed ${state.displayPath}`)
          }
        }
        return
      }

      if (vimMode === 'insert') {
        if (e.key === 'Escape') {
          e.preventDefault()
          vimMode = 'normal'
          statusEl.textContent = ''
          updateChrome()
        }
        return
      }

      if (vimMode === 'normal') {
        if (e.key === 'i' || e.key === 'a') {
          e.preventDefault()
          vimMode = 'insert'
          updateChrome()
        } else if (e.key === ':') {
          e.preventDefault()
          vimMode = 'command'
          updateChrome()
          exInput.value = ':'
          exInput.focus()
        }
      }
    },
    opts,
  )

  exInput.addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape') {
        e.preventDefault()
        vimMode = 'normal'
        statusEl.textContent = ''
        updateChrome()
        area.focus()
      } else if (e.key === 'Enter') {
        e.preventDefault()
        void runEx(exInput.value)
      }
    },
    opts,
  )

  container.addEventListener(
    'click',
    e => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-ed-action]')
      if (!btn) return
      const act = btn.dataset.edAction
      if (act === 'vim-insert') {
        vimMode = 'insert'
        updateChrome()
        area.focus()
      } else if (act === 'vim-wq') {
        void runEx('wq')
      } else if (act === 'vim-qbang') {
        void runEx('q!')
      } else if (act === 'nano-save') {
        void saveBuffer().then(lines => setStatus(`[ Wrote ${lines} lines to ${state.displayPath} ]`))
      } else if (act === 'nano-exit') {
        if (dirty) {
          void saveBuffer().then(lines => closeWith(`[nano] saved & closed ${state.displayPath} (${lines}L)`))
        } else {
          closeWith(`[nano] closed ${state.displayPath}`)
        }
      }
    },
    opts,
  )

  updateChrome()
  return {
    focus() {
      area.focus()
    },
    destroy() {
      abort.abort()
      container.innerHTML = ''
    },
  }
}

export function mountStage1BenchPage(
  host: HTMLElement,
  game: Game,
): MountedStage1BenchPage {
  let disposed = false
  const uiAbort = new AbortController()
  const listenerOpts = { signal: uiAbort.signal }
  let unsubscribeSession: (() => void) | null = null
  let mountedTedit: InlineTerminalEditor | null = null

  const wrapper = document.createElement('section')
  wrapper.className = 'cluster-sandbox-page'
  wrapper.dataset.sandboxMode = 'stage1-bench'

  wrapper.innerHTML = `
    <nav class="cluster-sandbox-bar" data-tone="amber" aria-label="Mission navigation">
      <div class="cluster-sandbox-bar-links">
        <a class="mode-link mission-all-link" data-route="#practice" href="#practice">← All missions</a>
        ${link('#lesson/cache-lines', 'Learn · Cache lines & loop order')}
        ${link('#weeks/asc27-first-principles', 'ASC01 brief')}
        <span class="mission-ref-label">Cards:</span>
        ${STAGE1_BENCH_CARDS.map(key => entryLink(conceptForAward(key))).join('')}
      </div>
      <div class="cluster-sandbox-bar-actions">
        <span class="status-pill" data-mission-status data-sandbox-status>Active mission</span>
        <span data-mission-step-links class="cluster-sandbox-bar-actions"></span>
      </div>
    </nav>
    <div class="mission-complete-banner" data-tone="green" data-complete-banner data-sandbox-complete hidden>
      <p data-outcome data-sandbox-outcome role="status"></p>
      <div class="mission-complete-actions">
        <a class="mode-link is-complete-cta" data-route="#practice/6" href="#practice/6">Next mission: Human-in-the-Loop Benchmark Audit →</a>
        ${link('#weeks/asc27-first-principles', 'ASC01 brief')}
        <a class="mode-link" data-route="#practice" href="#practice">All missions</a>
      </div>
    </div>
    <div class="cluster-sandbox-mount" data-sandbox-mount>
      <div class="lesson-loading" role="status">Loading Stage 1 benchmark workstation…</div>
    </div>
  `

  const syncHeaderState = (customOutcome?: string) => {
    const done = game.isComplete(STAGE1_BENCH_MISSION_ID)
    const pill = wrapper.querySelector<HTMLElement>('[data-sandbox-status]')
    if (pill) {
      pill.textContent = done ? 'Complete ✓' : 'Active mission'
      pill.classList.toggle('is-done', done)
    }

    const nav = describeMissionNav(game.levels, STAGE1_BENCH_MISSION_ID, mid => game.isUnlocked(mid))
    const stepLinksEl = wrapper.querySelector<HTMLElement>('[data-mission-step-links]')
    if (stepLinksEl) {
      const links: string[] = []
      if (nav.prev) {
        links.push(
          `<a class="mode-link" data-mission-prev data-route="${esc(nav.prev.route)}" href="${esc(nav.prev.route)}" title="Mission ${nav.prev.id}: ${esc(nav.prev.title)}">← Prev mission</a>`,
        )
      }
      if (nav.next) {
        if (nav.next.unlocked) {
          links.push(
            `<a class="mode-link is-next-mission" data-mission-next data-route="${esc(nav.next.route)}" href="${esc(nav.next.route)}" title="Mission ${nav.next.id}: ${esc(nav.next.title)}">Next mission →</a>`,
          )
        } else {
          links.push(
            `<span class="mission-nav-locked" data-mission-next-locked title="Complete Mission 5 to unlock Mission ${nav.next.id}">Next mission →</span>`,
          )
        }
      }
      stepLinksEl.innerHTML = links.join('')
    }

    const banner = wrapper.querySelector<HTMLElement>('[data-sandbox-complete]')
    const outcome = wrapper.querySelector<HTMLElement>('[data-sandbox-outcome]')
    if (banner && outcome) {
      banner.hidden = !done
      outcome.textContent = done
        ? (customOutcome ??
          'Mission 5 complete ✓ · Hardware Telemetry and Cache Lines & Spatial Locality cards marked practiced.')
        : ''
    }
  }
  syncHeaderState()

  host.replaceChildren(wrapper)
  const mountSlot = wrapper.querySelector<HTMLElement>('[data-sandbox-mount]')!

  void Promise.all([
    import('@malsuryc/sandbox'),
    import('@malsuryc/sandbox/ui/styles.css'),
  ])
    .then(async ([{ SandboxSession }]) => {
      if (disposed) return

      const tracker = createStage1BenchTracker()
      const mission = createStage1BenchMission(tracker)
      let sessionRef: SandboxSessionType | null = null
      const customCommands = createStage1CustomCommands(
        () => sessionRef?.processes ?? stage1WorkstationProfile.initialProcesses ?? [],
        tracker,
      )

      const session = new SandboxSession({
        profile: stage1WorkstationProfile,
        mission,
        customCommands,
        storageKeyPrefix: STAGE1_BENCH_STORAGE_PREFIX,
      })
      sessionRef = session
      await session.ready()
      if (disposed) return

      const root = document.createElement('div')
      root.innerHTML = `
        <div class="sb-root" data-chrome="embedded">
          <div class="sb-shell" data-chrome="embedded">
            <section class="sb-brief" aria-label="Practice brief">
              <div>
                <p class="sb-eyebrow">${esc(mission.eyebrow)}</p>
                <h2 class="sb-title">${esc(mission.title)}</h2>
                <p class="sb-objective">${esc(mission.objective)}</p>
                <details class="sb-hints">
                  <summary>Need a nudge? (${mission.hints.length} progressive hints)</summary>
                  <ol>
                    ${mission.hints.map(h => `<li>${formatInlineCode(h)}</li>`).join('')}
                  </ol>
                </details>
                <div class="sb-complete-banner" data-role="complete-banner" hidden></div>
              </div>
              <div>
                <div class="sb-actions" style="margin-bottom:8px;justify-content:flex-end">
                  <button type="button" data-action="revert-script">Revert script</button>
                  <button type="button" data-action="reset-machine">Reset session</button>
                  <button type="button" data-action="reset-all" title="Restore starter files, processes, and script">Full reset</button>
                </div>
                <ul class="sb-checkpoints" data-role="checkpoints" aria-label="Mission checkpoints"></ul>
              </div>
            </section>

            <div class="sb-workbench is-mission" data-layout="mission">
              <section class="sb-pane" aria-label="Benchmark script editor">
                <div class="sb-pane-head">
                  <span class="sb-pane-title">${esc(mission.editableFile.label)}</span>
                  <button
                    type="button"
                    class="sb-btn-primary"
                    data-action="run-script"
                    title="Save and run bash run_verify.sh on stage1-lab (Ctrl/Cmd+Enter)"
                  >bash run_verify.sh</button>
                </div>
                <textarea
                  class="sb-editor"
                  data-role="script-editor"
                  spellcheck="false"
                  aria-label="${esc(mission.editableFile.label)} editor"
                ></textarea>
                <div class="sb-editor-foot">
                  <span data-role="sync-status">Synced with ${esc(mission.editableFile.path)}</span>
                  <span>Ctrl/Cmd+Enter runs</span>
                </div>
              </section>

              <section class="sb-pane sb-terminal-pane" aria-label="Interactive workstation shell">
                <div class="sb-pane-head">
                  <span class="sb-pane-title" data-role="terminal-title">Local Shell · stage1-lab</span>
                  <span class="sb-pane-meta">pipes, awk/grep, vim/nano, gemm_bench</span>
                </div>
                <div class="sb-starters">
                  <span class="sb-starter-label">Try:</span>
                  ${STAGE1_BENCH_STARTERS.map(
                    cmd => `<button type="button" class="sb-chip" data-starter="${esc(cmd)}">${esc(cmd)}</button>`,
                  ).join('')}
                </div>
                <div class="sb-terminal-wrap">
                  <div data-role="tedit-host" hidden style="display:flex;flex:1;flex-direction:column;min-height:0"></div>
                  <div data-role="shell-io" style="display:flex;flex:1;flex-direction:column;min-height:0">
                    <div class="sb-transcript" data-role="transcript" aria-live="polite">
                      <div class="sb-banner-note">
                        Connected to <strong>stage1-lab</strong> (ASC27 Stage 1 Xeon Box · 2×32 cores · 512 GiB DDR5).
                        Workspace: <code>/home/cadet/bench</code> (no cluster scheduler required).
                        Use real Bash pipes (<code>awk</code>, <code>grep</code>, <code>column</code>), <code>vim</code>/<code>nano</code>, or the editor on the left.
                      </div>
                    </div>
                    <div class="sb-completion-hint" data-role="completion-hint" hidden></div>
                    <form class="sb-input-row" data-role="cmd-form">
                      <label class="sb-prompt-label" data-role="prompt-label">${esc(session.prompt)}</label>
                      <input
                        class="sb-cmd-input"
                        data-role="cmd-input"
                        type="text"
                        aria-label="Shell command input"
                        autocomplete="off"
                        autocapitalize="off"
                        spellcheck="false"
                        placeholder="Enter a Bash command (e.g. lscpu && free -h, ps aux, kill 4821)…"
                      />
                    </form>
                  </div>
                </div>
              </section>

              <aside class="sb-pane sb-inspector-pane" aria-label="Stage 1 workstation inspector">
                <div class="sb-pane-head">
                  <span class="sb-pane-title">Stage 1 Lab Inspector</span>
                  <span class="sb-pane-meta">Live state</span>
                </div>
                <div class="sb-inspector" data-role="inspector"></div>
              </aside>
            </div>
          </div>
        </div>
      `

      mountSlot.replaceChildren(root)

      const editor = root.querySelector<HTMLTextAreaElement>('[data-role="script-editor"]')!
      const syncStatus = root.querySelector<HTMLElement>('[data-role="sync-status"]')!
      const transcript = root.querySelector<HTMLElement>('[data-role="transcript"]')!
      const cmdForm = root.querySelector<HTMLFormElement>('[data-role="cmd-form"]')!
      const cmdInput = root.querySelector<HTMLInputElement>('[data-role="cmd-input"]')!
      const promptLabel = root.querySelector<HTMLElement>('[data-role="prompt-label"]')!
      const completionHint = root.querySelector<HTMLElement>('[data-role="completion-hint"]')!
      const teditHost = root.querySelector<HTMLElement>('[data-role="tedit-host"]')!
      const shellIo = root.querySelector<HTMLElement>('[data-role="shell-io"]')!
      const inspector = root.querySelector<HTMLElement>('[data-role="inspector"]')!
      const checkpointsList = root.querySelector<HTMLElement>('[data-role="checkpoints"]')!
      const completeBanner = root.querySelector<HTMLElement>('[data-role="complete-banner"]')!

      let historyCursor = session.history.length
      let tabEscapeArmed = false
      let previewPath: string | null = null
      let editorFocused = false
      let notifiedComplete = game.isComplete(STAGE1_BENCH_MISSION_ID)
      let mountedTeditKey = ''

      editor.value = (await session.readFile(mission.editableFile.path)) ?? mission.editableFile.initialContent

      function syncTerminalEditorOverlay(): void {
        const activeEd = session.editor
        if (!activeEd) {
          if (mountedTedit) {
            mountedTedit.destroy()
            mountedTedit = null
            mountedTeditKey = ''
          }
          teditHost.hidden = true
          shellIo.hidden = false
          return
        }
        const nextKey = `${activeEd.kind}:${activeEd.path}:${activeEd.initialContent.length}`
        if (mountedTeditKey !== nextKey) {
          mountedTedit?.destroy()
          mountedTeditKey = nextKey
          shellIo.hidden = true
          teditHost.hidden = false
          mountedTedit = mountInlineTerminalEditor(teditHost, session, activeEd, summaryLine => {
            mountedTedit?.destroy()
            mountedTedit = null
            mountedTeditKey = ''
            teditHost.hidden = true
            shellIo.hidden = false
            if (summaryLine) {
              const note = document.createElement('div')
              note.className = 'sb-banner-note'
              note.textContent = summaryLine
              transcript.appendChild(note)
              transcript.scrollTop = transcript.scrollHeight
            }
            cmdInput.focus()
            void refreshUi()
          })
          mountedTedit.focus()
        }
      }

      function renderCheckpoints(evaluation: MissionEvaluation | null): void {
        if (disposed || !evaluation) return
        checkpointsList.innerHTML = evaluation.checkpoints
          .map(
            cp => `<li class="sb-checkpoint" data-passed="${cp.passed}">
              <span class="sb-check-icon" aria-hidden="true">${cp.passed ? '✓' : '·'}</span>
              <div>
                <div>${formatInlineCode(cp.label)}</div>
                ${cp.detail ? `<small>${formatInlineCode(cp.detail)}</small>` : ''}
              </div>
            </li>`,
          )
          .join('')

        if (evaluation.completed) {
          completeBanner.hidden = false
          completeBanner.textContent = evaluation.summary
          if (!notifiedComplete) {
            notifiedComplete = true
            game.store.complete(STAGE1_BENCH_MISSION_ID, [...STAGE1_BENCH_CARDS])
            syncHeaderState(`${evaluation.summary} Atlas cards marked practiced.`)
          }
        } else {
          completeBanner.hidden = true
        }
      }

      async function renderStage1InspectorHtml(): Promise<string> {
        const procs = session.processes
        const runawayAlive = procs.some(p => p.pid === RUNAWAY_BENCH_PID)
        const notesAlive = procs.some(p => p.pid === NOTES_TMUX_PID)
        const benchFiles = await session.listTree('/home/cadet/bench', 24)

        const contentionText = !notesAlive
          ? 'WARNING · PID 4310 (tmux notes) killed — click Reset session'
          : runawayAlive
            ? `CONTENDED · PID ${RUNAWAY_BENCH_PID} hogging 256 threads (6380% CPU)`
            : 'CLEAN · 0 runaway jobs (ready for timing)'
        const contentionTone = !notesAlive || runawayAlive ? 'bad' : 'good'

        let previewHtml = ''
        if (previewPath) {
          const content = await session.readFile(previewPath)
          if (content !== null) {
            previewHtml = `
              <div class="sb-preview">
                <div class="sb-preview-head">
                  <span>${esc(previewPath)}</span>
                  <div class="sb-actions" style="gap:4px">
                    <button type="button" data-edit-file="${esc(previewPath)}">Edit in vim</button>
                    <button type="button" data-action="close-preview">Close</button>
                  </div>
                </div>
                <pre>${esc(content.slice(0, 2400))}</pre>
              </div>
            `
          }
        }

        const hwCard = `
          <section class="sb-panel-card" data-panel-id="stage1-hardware">
            <h3>Hardware &amp; Contention</h3>
            <p class="sb-panel-sub">stage1-lab · local Stage 1 benchmark node</p>
            <dl class="sb-fields">
              <div>
                <dt class="sb-field-key">NODE CONTENTION</dt>
                <dd class="sb-field-val" data-tone="${contentionTone}" style="${contentionTone === 'bad' ? 'color:var(--coral);font-weight:600' : ''}">${esc(contentionText)}</dd>
              </div>
              <div>
                <dt class="sb-field-key">CPU · SOCKETS</dt>
                <dd class="sb-field-val">2 × 32 cores (64 threads) · Xeon Gold 6448Y</dd>
              </div>
              <div>
                <dt class="sb-field-key">CACHE HIERARCHY</dt>
                <dd class="sb-field-val">L1d 48 KiB · L2 2 MiB · L3 60 MiB (64 B line)</dd>
              </div>
              <div>
                <dt class="sb-field-key">MEMORY · NUMA</dt>
                <dd class="sb-field-val">512 GiB DDR5 · node0 (0-31), node1 (32-63)</dd>
              </div>
            </dl>
          </section>
        `

        const procRows = procs
          .map(p => {
            const isRunaway = p.pid === RUNAWAY_BENCH_PID
            const shortCmd = p.command.length > 34 ? `${p.command.slice(0, 33)}…` : p.command
            return `<tr data-tone="${isRunaway ? 'bad' : 'neutral'}" style="${isRunaway ? 'color:var(--coral);font-weight:500' : ''}">
              <td>${p.pid}</td>
              <td>${esc(p.user)}</td>
              <td>${p.cpu.toFixed(1)}%</td>
              <td style="word-break:break-word" title="${esc(p.command)}">${esc(shortCmd)}</td>
            </tr>`
          })
          .join('')

        const procCard = `
          <section class="sb-panel-card" data-panel-id="stage1-procs">
            <h3>Active Processes</h3>
            <p class="sb-panel-sub">Live ps aux snapshot on stage1-lab</p>
            <table class="sb-table">
              <thead>
                <tr><th>PID</th><th>User</th><th>%CPU</th><th>Command</th></tr>
              </thead>
              <tbody>${procRows}</tbody>
            </table>
          </section>
        `

        const treeRows = [
          `<li><span class="sb-tree-dir">▸ /home/cadet/bench/</span></li>`,
          ...benchFiles.map(entry =>
            entry.kind === 'dir'
              ? `<li><span class="sb-tree-dir">▸ ${esc(entry.path)}/</span></li>`
              : `<li><button type="button" class="sb-tree-file" data-preview-file="${esc(entry.path)}">${esc(entry.path.replace('/home/cadet/bench/', ''))}</button></li>`,
          ),
        ].join('')

        const fsCard = `
          <section class="sb-panel-card" data-panel-id="stage1-files">
            <h3>Benchmark Workspace</h3>
            <p class="sb-panel-sub">Click any file in ~/bench to preview or open in vim</p>
            <ul class="sb-tree">${treeRows}</ul>
            ${previewHtml}
          </section>
        `

        return `${hwCard}${procCard}${fsCard}`
      }

      let refreshSeq = 0
      async function refreshUi(): Promise<void> {
        if (disposed) return
        const seq = ++refreshSeq
        promptLabel.textContent = session.prompt
        syncTerminalEditorOverlay()

        if (!editorFocused) {
          const latestScript = await session.readFile(mission.editableFile.path)
          if (disposed || seq !== refreshSeq) return
          if (latestScript !== null && editor.value !== latestScript) {
            editor.value = latestScript
          }
        }

        const [evaluation, inspectorHtml] = await Promise.all([
          session.evaluateMission(),
          renderStage1InspectorHtml(),
        ])
        if (disposed || seq !== refreshSeq) return
        renderCheckpoints(evaluation)
        inspector.innerHTML = inspectorHtml
      }

      unsubscribeSession = session.subscribe(() => {
        void refreshUi()
      })

      function appendEntry(
        promptSnapshot: string,
        command: string,
        stdout: string,
        stderr: string,
        exitCode: number,
      ): void {
        const item = document.createElement('div')
        item.className = 'sb-entry'
        item.innerHTML = `
          <div class="sb-entry-cmd"><span class="sb-entry-prompt">${esc(promptSnapshot)}</span>${esc(command)}</div>
          ${stdout ? `<pre class="sb-entry-out">${esc(stdout.replace(/\n$/, ''))}</pre>` : ''}
          ${stderr ? `<pre class="sb-entry-err">${esc(stderr.replace(/\n$/, ''))}</pre>` : ''}
          ${exitCode !== 0 ? `<span class="sb-entry-exit">exit ${exitCode}</span>` : ''}
        `
        transcript.appendChild(item)
        transcript.scrollTop = transcript.scrollHeight
      }

      async function runCommand(command: string): Promise<void> {
        const trimmed = command.trim()
        completionHint.hidden = true
        if (session.editor) session.closeEditor()
        if (!trimmed) return
        if (trimmed === 'clear') {
          transcript.innerHTML = ''
          return
        }
        const promptBefore = session.prompt
        const res = await session.run(command)
        historyCursor = session.history.length
        appendEntry(promptBefore, command, res.stdout, res.stderr, res.exitCode)
        await refreshUi()
      }

      editor.addEventListener('focus', () => { editorFocused = true }, listenerOpts)
      editor.addEventListener('blur', () => { editorFocused = false }, listenerOpts)
      editor.addEventListener(
        'input',
        () => {
          syncStatus.textContent = 'Saving…'
          void session.writeFile(mission.editableFile.path, editor.value).then(() => {
            syncStatus.textContent = `Synced with ${mission.editableFile.path}`
          })
        },
        listenerOpts,
      )
      editor.addEventListener(
        'keydown',
        e => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault()
            void session
              .writeFile(mission.editableFile.path, editor.value)
              .then(() => runCommand('bash /home/cadet/bench/run_verify.sh'))
          }
        },
        listenerOpts,
      )

      cmdForm.addEventListener(
        'submit',
        e => {
          e.preventDefault()
          const value = cmdInput.value
          cmdInput.value = ''
          void runCommand(value)
        },
        listenerOpts,
      )

      cmdInput.addEventListener(
        'input',
        () => {
          tabEscapeArmed = false
        },
        listenerOpts,
      )
      cmdInput.addEventListener(
        'blur',
        () => {
          tabEscapeArmed = false
        },
        listenerOpts,
      )

      cmdInput.addEventListener(
        'keydown',
        e => {
          if (e.key !== 'Tab') {
            tabEscapeArmed = false
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            if (historyCursor > 0) {
              historyCursor--
              cmdInput.value = session.history[historyCursor] ?? ''
            }
            return
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            if (historyCursor < session.history.length - 1) {
              historyCursor++
              cmdInput.value = session.history[historyCursor] ?? ''
            } else {
              historyCursor = session.history.length
              cmdInput.value = ''
            }
            return
          }
          if (e.ctrlKey && e.key.toLowerCase() === 'l') {
            e.preventDefault()
            transcript.innerHTML = ''
            return
          }
          if (e.key === 'Tab') {
            if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) {
              tabEscapeArmed = false
              completionHint.hidden = true
              return
            }
            const line = cmdInput.value
            if (!line.trim() || tabEscapeArmed) {
              tabEscapeArmed = false
              completionHint.hidden = true
              return
            }
            e.preventDefault()
            const cursor = cmdInput.selectionStart ?? line.length
            void session.complete(line, cursor).then(matches => {
              if (disposed) return
              if (!matches.length) {
                tabEscapeArmed = true
                completionHint.hidden = false
                completionHint.textContent = 'No completions — press Tab again to move focus'
                return
              }
              const before = line.slice(0, cursor)
              const after = line.slice(cursor)
              const tokenStart = Math.max(before.lastIndexOf(' ') + 1, 0)
              const currentToken = before.slice(tokenStart)
              if (matches.length === 1) {
                const single = matches[0]!
                const suffix = single.endsWith('/') ? '' : ' '
                const updatedBefore = `${before.slice(0, tokenStart)}${single}${suffix}`
                const nextValue = `${updatedBefore}${after}`
                if (nextValue === line) {
                  tabEscapeArmed = true
                  completionHint.hidden = false
                  completionHint.textContent = 'Press Tab again to move focus'
                  return
                }
                tabEscapeArmed = false
                cmdInput.value = nextValue
                cmdInput.setSelectionRange(updatedBefore.length, updatedBefore.length)
                completionHint.hidden = true
              } else {
                const shared = commonPrefix(matches)
                if (shared.length > currentToken.length) {
                  const updatedBefore = `${before.slice(0, tokenStart)}${shared}`
                  tabEscapeArmed = false
                  cmdInput.value = `${updatedBefore}${after}`
                  cmdInput.setSelectionRange(updatedBefore.length, updatedBefore.length)
                  completionHint.hidden = false
                  completionHint.textContent = matches.join('  ')
                } else {
                  tabEscapeArmed = true
                  completionHint.hidden = false
                  completionHint.textContent = `${matches.join('  ')}  (Tab again to move focus)`
                }
              }
            })
          }
        },
        listenerOpts,
      )

      root.addEventListener(
        'click',
        e => {
          const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
            '[data-action], [data-starter], [data-preview-file], [data-edit-file]',
          )
          if (!target) return

          const starter = target.dataset.starter
          if (starter) {
            cmdInput.focus()
            void runCommand(starter)
            return
          }

          const fileToPreview = target.dataset.previewFile
          if (fileToPreview) {
            previewPath = fileToPreview
            if (fileToPreview.endsWith('candidates.csv') || fileToPreview.endsWith('fast_approx.log')) {
              tracker.markCandidateInspected()
            }
            void refreshUi()
            return
          }

          const fileToEdit = target.dataset.editFile
          if (fileToEdit) {
            if (fileToEdit.endsWith('candidates.csv') || fileToEdit.endsWith('fast_approx.log')) {
              tracker.markCandidateInspected()
            }
            void session.openEditor('vim', fileToEdit)
            return
          }

          const action = target.dataset.action
          if (action === 'close-preview') {
            previewPath = null
            void refreshUi()
          } else if (action === 'run-script') {
            void session
              .writeFile(mission.editableFile.path, editor.value)
              .then(() => runCommand('bash /home/cadet/bench/run_verify.sh'))
          } else if (action === 'reset-machine') {
            previewPath = null
            tracker.reset()
            void session.resetMachine().then(() => {
              transcript.innerHTML = `<div class="sb-banner-note">Workstation session reset (processes and starter logs restored; your run_verify.sh edits were preserved).</div>`
              return refreshUi()
            })
          } else if (action === 'reset-all') {
            previewPath = null
            tracker.reset()
            void session.resetAll().then(async () => {
              editor.value = (await session.readFile(mission.editableFile.path)) ?? mission.editableFile.initialContent
              syncStatus.textContent = `Synced with ${mission.editableFile.path}`
              transcript.innerHTML = `<div class="sb-banner-note">Lab reset to clean starter files and processes.</div>`
              await refreshUi()
            })
          } else if (action === 'revert-script') {
            void session.revertEditableFile().then(async () => {
              editor.value = (await session.readFile(mission.editableFile.path)) ?? mission.editableFile.initialContent
              syncStatus.textContent = `Reverted ${mission.editableFile.path} to starter`
              await refreshUi()
            })
          }
        },
        listenerOpts,
      )

      await refreshUi()
    })
    .catch(error => {
      console.error('Could not load Stage 1 Benchmark Lab', error)
      if (!disposed) {
        mountSlot.innerHTML =
          '<div class="mode-panel" data-tone="coral"><p>Could not load the Stage 1 benchmark workstation. Reload the page to try again.</p></div>'
      }
    })

  return {
    dispose() {
      if (disposed) return
      disposed = true
      uiAbort.abort()
      mountedTedit?.destroy()
      mountedTedit = null
      unsubscribeSession?.()
      unsubscribeSession = null
    },
  }
}
