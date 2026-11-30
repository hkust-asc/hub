import assert from 'node:assert/strict'
import test from 'node:test'
import {
  activeEntryForState,
  fallbackBackTarget,
  filterEntries,
  normalizeLessonUrl,
  parseRoute,
  popTrail,
  pushTrail,
} from '../src/catalog.ts'
import { createIsoProjector } from '../src/iso.ts'
import { ascHpcTopics, hardwareProfiles, initialState, transferPath, updateState } from '../src/model.ts'
import { createAscHpcScene } from '../src/scene.ts'
import { evaluateCacheFrame, cacheStageSpec, cacheSteps } from '../src/cache-lines/story.ts'
import { evaluateTilingFrame, tilingStageSpec, tilingSteps } from '../src/cache-tiling/story.ts'
import { evaluateJobStep, jobStageSpec, jobSteps } from '../src/first-job/story.ts'
import { evaluateGpuStep, gpuSteps } from '../src/host-to-gpu/story.ts'
import { evaluateFsStep, fsStageSpec, fsSteps } from '../src/linux-fs/story.ts'
import { evaluateModuleStep, moduleStageSpec, moduleSteps } from '../src/module-load/story.ts'
import { evaluateMultiGpuStep, multiGpuStageSpec, multiGpuSteps } from '../src/multi-gpu/story.ts'
import { evaluateNumaFrame, numaStageSpec, numaSteps } from '../src/numa-first-touch/story.ts'
import { evaluateScalingStep, scalingStageSpec, scalingSteps } from '../src/scaling/story.ts'
import { evaluateScratchIoFrame, scratchIoStageSpec, scratchIoSteps } from '../src/scratch-io/story.ts'
import { evaluateSshStep, sshStageSpec, sshSteps } from '../src/ssh-tmux/story.ts'
import { evaluateStreamStep, streamStageSpec, streamSteps } from '../src/streams/story.ts'
import { planCameraViewBox, resolveEntityWorldBoxes, resolveWireRoute, validateStageSpec } from '../src/stage/layout.ts'
import { createInitialRunnerState, reduceRunnerState } from '../src/stage/runner.ts'

test('a local H2D path does not cross the inter-socket link', () => {
  assert.deepEqual(transferPath(2, 'local'), ['memory-local', 'pcie-link', 'gpu-link'])
})

test('remote placement adds an inter-socket crossing', () => {
  assert.deepEqual(transferPath(2, 'remote'), ['memory-remote', 'socket-link', 'pcie-link', 'gpu-link'])
})

test('D2H reverses the same transfer path without changing H2D', () => {
  const forward = transferPath(2, 'remote')
  assert.deepEqual(transferPath(4, 'remote'), forward.toReversed())
  assert.deepEqual(transferPath(2, 'remote'), forward)
})

test('allocation, preparation, computation, and completion do not show a transfer', () => {
  for (const step of [0, 1, 3, 5]) assert.deepEqual(transferPath(step, 'local'), [])
})

test('explicit selection and placement preserve explore state', () => {
  const remote = updateState(initialState, { type: 'placement', placement: 'remote' })
  const selected = updateState(remote, { type: 'select', topic: 'numa' })
  assert.equal(selected.selected, 'numa')
  assert.equal(selected.placement, 'remote')
})

test('reset-view restores placement and exploded layers while keeping active subject', () => {
  const changed = { ...initialState, scene: 'a30' as const, selected: 'pcie' as const, placement: 'remote' as const, exploded: true }
  assert.deepEqual(updateState(changed, { type: 'reset-view' }), {
    ...changed,
    placement: 'local',
    exploded: false,
  })
  assert.deepEqual(updateState(changed, { type: 'reset' }), { ...initialState, scene: 'a30' })
})

test('browsing node components, software subjects, and overview is one coherent navigation action', () => {
  const node = updateState(initialState, { type: 'browse', scene: 'a30', topic: 'numa' })
  assert.equal(node.scene, 'a30')
  assert.equal(node.selected, 'numa')
  const software = updateState(node, { type: 'browse', scene: 'cluster', topic: 'lmod' })
  assert.equal(software.scene, 'cluster')
  assert.equal(software.clusterSelected, 'lmod')
  const overview = updateState(software, { type: 'browse', scene: 'cluster' })
  assert.equal(overview.clusterSelected, 'a30')
  const returned = updateState(overview, { type: 'browse', scene: 'a30' })
  assert.equal(returned.selected, 'numa')

  // Browsing ASC-HPC teaching profile selects default cn02 or requested topic and keeps privacy boundary clean
  const ascDefault = updateState(returned, { type: 'browse', scene: 'asc-hpc' })
  assert.equal(ascDefault.scene, 'asc-hpc')
  assert.equal(ascDefault.ascSelected, 'cn02')
  const ascPower = updateState(ascDefault, { type: 'asc-select', topic: 'volta-power' })
  assert.equal(ascPower.ascSelected, 'volta-power')
  assert.equal(activeEntryForState(parseRoute('#asc-hpc'), ascDefault)?.id, 'asc-hpc')
  assert.equal(activeEntryForState(parseRoute('#asc-hpc/volta-power'), ascPower)?.id, 'gpu-device')

  const ascSvg = createAscHpcScene()
  for (const topicId of Object.keys(ascHpcTopics)) {
    assert.match(ascSvg, new RegExp(`data-asc-topic="${topicId}"`), `Missing SVG subject ${topicId}`)
  }
  const serializedAsc = `${ascSvg} ${JSON.stringify(ascHpcTopics)} ${JSON.stringify(hardwareProfiles['asc-hpc'])}`
  assert.doesNotMatch(serializedAsc, /\b(?:10|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d+\.\d+\b|:\d{4,5}\b|\.ts\.net\b/i)
})

test('shared isometric projector preserves 2:1 orthographic ratio and back-to-front depth order', () => {
  const proj = createIsoProjector({ originX: 100, originY: 50, scale: 0.88 })
  const [x0, y0] = proj.project([0, 0, 0])
  const [x1, y1] = proj.project([10, 0, 0])
  const [x2, y2] = proj.project([0, 10, 0])
  assert.equal(x0, 100)
  assert.equal(y0, 50)
  assert.equal(Math.round(((x1 - x0) / (y1 - y0)) * 100) / 100, 2)
  assert.equal(Math.round(((x0 - x2) / (y2 - y0)) * 100) / 100, 2)
  assert.ok(proj.depthKey(80, 100, 100, 100) < proj.depthKey(80, 230, 100, 60))
  assert.ok(proj.depthKey(80, 230, 100, 60) < proj.depthKey(380, 350, 80, 70))
})

test('legacy scenario hashes and step deep-links parse cleanly', () => {
  assert.deepEqual(parseRoute('#scenario/first-job'), { view: 'lesson', lesson: 'first-job' })
  assert.deepEqual(parseRoute('#scenario/gpu-copy'), { view: 'lesson', lesson: 'host-to-gpu' })
  assert.deepEqual(parseRoute('#lesson/streams/3'), { view: 'lesson', lesson: 'streams', step: 3 })
  assert.deepEqual(parseRoute('#lesson/streams/0'), { view: 'lesson', lesson: 'streams' })
  assert.deepEqual(parseRoute('#lesson/streams/nope'), { view: 'lesson', lesson: 'streams' })
})

test('every schematic and 2.5D stage spec has non-overlapping bounds and valid wire routes in wide and compact modes', () => {
  const suites = [
    { spec: moduleStageSpec, steps: moduleSteps.length },
    { spec: jobStageSpec, steps: jobSteps.length },
    { spec: sshStageSpec, steps: sshSteps.length },
    { spec: streamStageSpec, steps: streamSteps.length },
    { spec: fsStageSpec, steps: fsSteps.length },
  ] as const

  for (const { spec, steps } of suites) {
    const issues = validateStageSpec(spec as never, steps, ['default'])
    assert.deepEqual(issues, [], `Layout issues in ${spec.id}: ${issues.join('; ')}`)
  }

  const cacheIssues = validateStageSpec(cacheStageSpec, cacheSteps.length, ['ijk', 'ikj'])
  assert.deepEqual(cacheIssues, [], `Layout issues in cache-lines: ${cacheIssues.join('; ')}`)

  const numaIssues = validateStageSpec(numaStageSpec, numaSteps.length, ['serial', 'parallel'])
  assert.deepEqual(numaIssues, [], `Layout issues in numa-first-touch: ${numaIssues.join('; ')}`)

  const tilingIssues = validateStageSpec(tilingStageSpec, tilingSteps.length, ['unblocked', 'tiled'])
  assert.deepEqual(tilingIssues, [], `Layout issues in cache-tiling: ${tilingIssues.join('; ')}`)

  const scratchIoIssues = validateStageSpec(scratchIoStageSpec, scratchIoSteps.length, ['home-dump', 'scratch-stream'])
  assert.deepEqual(scratchIoIssues, [], `Layout issues in scratch-io: ${scratchIoIssues.join('; ')}`)

  const multiGpuIssues = validateStageSpec(multiGpuStageSpec, multiGpuSteps.length, ['cn02', 'cn01'])
  assert.deepEqual(multiGpuIssues, [], `Layout issues in multi-gpu: ${multiGpuIssues.join('; ')}`)

  const scalingIssues = validateStageSpec(scalingStageSpec, scalingSteps.length, ['cap150', 'tdp300'])
  assert.deepEqual(scalingIssues, [], `Layout issues in scaling: ${scalingIssues.join('; ')}`)
})

test('multi-gpu and scaling scenarios reflect measured PHB rates, 150W power caps, and scaling knees', () => {
  assert.deepEqual(parseRoute('#lesson/multi-gpu'), { view: 'lesson', lesson: 'multi-gpu' })
  assert.deepEqual(parseRoute('#lesson/scaling'), { view: 'lesson', lesson: 'scaling' })

  // multi-gpu: Step 1 contrasts cn01 (3.29 GB/s) vs cn02 (6.59 GB/s); Step 2 fixes rank collision; Step 4 activates RoCE
  const cn01Topo = evaluateMultiGpuStep(0, 1, 'cn01', false)
  const cn02Topo = evaluateMultiGpuStep(0, 1, 'cn02', false)
  assert.match(cn01Topo.entities['phb-bus'].badge ?? '', /3\.29 GB\/s/)
  assert.match(cn02Topo.entities['phb-bus'].badge ?? '', /6\.59 GB\/s/)

  const rankCollide = evaluateMultiGpuStep(1, 0.2, 'cn02', false)
  const rankBound = evaluateMultiGpuStep(1, 1, 'cn02', false)
  assert.equal(rankCollide.wires['rank-collide'].visible, true)
  assert.equal(rankCollide.wires['rank-collide'].faultMark, true)
  assert.equal(rankBound.wires['rank0-bind'].visible, true)
  assert.equal(rankBound.wires['rank1-bind'].visible, true)

  const roceStep = evaluateMultiGpuStep(3, 1, 'cn02', false)
  assert.equal(roceStep.wires['node0-roce'].visible, true)
  assert.equal(roceStep.wires['roce-node1'].visible, true)

  // scaling: Step 1 keeps 778 GB/s HBM2 unthrottled; Step 2 contrasts 150W cap vs 300W TDP; Step 4 shows strong-scaling fault
  const mem150 = evaluateScalingStep(0, 1, 'cap150', false)
  assert.equal(mem150.entities.hbm2.badge, '778 GB/s')
  assert.equal(mem150.wires['power-clamp'].visible, false)

  const comp150 = evaluateScalingStep(1, 1, 'cap150', false)
  const comp300 = evaluateScalingStep(1, 1, 'tdp300', false)
  assert.equal(comp150.entities['power-cap'].badge, '150 W ACTIVE')
  assert.equal(comp300.entities['power-cap'].badge, '300 W TDP')

  const knee = evaluateScalingStep(3, 1, 'cap150', false)
  assert.equal(knee.wires['scale-feedback'].faultMark, true)

  const portStep = evaluateScalingStep(2, 1, 'cap150', false)
  assert.match(portStep.panel?.command ?? '', /including_emulation=False/)

  // Every mid-beat packet ID emitted by multi-gpu and scaling must be declared in maxPackets
  const multiDeclared = new Set(multiGpuStageSpec.maxPackets ?? [])
  for (let step = 0; step < multiGpuSteps.length; step++) {
    for (const variant of ['cn02', 'cn01'] as const) {
      for (const pkt of evaluateMultiGpuStep(step, 0.35, variant, false).packets ?? []) {
        assert.ok(multiDeclared.has(pkt.id), `multi-gpu step ${step} packet '${pkt.id}' missing from maxPackets`)
      }
    }
  }
  const scalingDeclared = new Set(scalingStageSpec.maxPackets ?? [])
  for (let step = 0; step < scalingSteps.length; step++) {
    for (const variant of ['cap150', 'tdp300'] as const) {
      for (const pkt of evaluateScalingStep(step, 0.3, variant, false).packets ?? []) {
        assert.ok(scalingDeclared.has(pkt.id), `scaling step ${step} packet '${pkt.id}' missing from maxPackets`)
      }
    }
  }
})

test('scratch-io scenario contrasts /home 1,000-shard metadata stalls and 50k-inode EDQUOT against /scratch streaming + 1-file summary staging', () => {
  assert.deepEqual(parseRoute('#lesson/scratch-io'), { view: 'lesson', lesson: 'scratch-io' })
  assert.deepEqual(parseRoute('#lesson/scratch-io/3'), { view: 'lesson', lesson: 'scratch-io', step: 3 })

  // Step 2: /home dump stalls on serialized metadata; /scratch streams cleanly
  const homeStorm = evaluateScratchIoFrame(1, 1, 'home-dump', false)
  const scratchStream = evaluateScratchIoFrame(1, 1, 'scratch-stream', false)
  assert.equal(homeStorm.wires['home-shards'].visible, true)
  assert.equal(homeStorm.wires['scratch-shards'].visible, false)
  assert.equal(scratchStream.wires['scratch-shards'].visible, true)
  assert.equal(scratchStream.wires['home-shards'].visible, false)

  // Step 3: /home hits 50,000-inode EDQUOT fault mark while 57G bytes remain free
  const edquotStep = evaluateScratchIoFrame(2, 1, 'home-dump', false)
  assert.equal(edquotStep.wires['home-shards'].faultMark, true)
  assert.equal(edquotStep.pins?.length, 1)

  // Step 5: bulk shards stay on /scratch while 1 compact summary stages back to /home
  const stageStep = evaluateScratchIoFrame(4, 1, 'scratch-stream', true)
  assert.equal(stageStep.wires['scratch-shards'].visible, true)
  assert.equal(stageStep.wires['stage-summary'].visible, true)

  for (const mode of ['wide', 'compact'] as const) {
    const boxes = resolveEntityWorldBoxes(scratchIoStageSpec.entities, mode)
    for (let step = 0; step < scratchIoSteps.length; step++) {
      for (const variant of ['home-dump', 'scratch-stream'] as const) {
        const frame = evaluateScratchIoFrame(step, 1, variant, mode === 'compact')
        for (const wire of scratchIoStageSpec.wires) {
          const route = resolveWireRoute(wire, boxes, mode, frame.wires[wire.id])
          for (let i = 0; i < route.points.length - 1; i++) {
            const a = route.points[i]!
            const b = route.points[i + 1]!
            assert.ok(
              a.x === b.x || a.y === b.y,
              `Expected orthogonal segment for ${wire.id} [${mode}/${variant}/step ${step}]: (${a.x},${a.y}) -> (${b.x},${b.y})`,
            )
          }
        }
      }
    }
  }
})

test('numa-first-touch scenario contrasts serial Core 0 page trap and UPI stalls against parallel first-touch + close', () => {
  assert.deepEqual(parseRoute('#lesson/numa-first-touch'), { view: 'lesson', lesson: 'numa-first-touch' })
  assert.deepEqual(parseRoute('#lesson/numa-first-touch/4'), { view: 'lesson', lesson: 'numa-first-touch', step: 4 })

  // Step 1: serial init faults only Node 0; parallel init faults both Node 0 and Node 1
  const serialInit = evaluateNumaFrame(0, 1, 'serial', false)
  const parallelInit = evaluateNumaFrame(0, 1, 'parallel', false)
  assert.equal(serialInit.wires['init-0'].visible, true)
  assert.equal(serialInit.wires['init-1'].visible, false)
  assert.equal(parallelInit.wires['init-0'].visible, true)
  assert.equal(parallelInit.wires['init-1'].visible, true)

  // Step 2: 64T compute shows cross-socket UPI fault under serial init and dual local DDR5 streams under parallel init
  const serialCompute = evaluateNumaFrame(1, 1, 'serial', false)
  const parallelCompute = evaluateNumaFrame(1, 1, 'parallel', false)
  assert.equal(serialCompute.wires['upi-0-to-1'].visible, true)
  assert.equal(serialCompute.wires['upi-0-to-1'].faultMark, true)
  assert.equal(serialCompute.wires['local-1'].visible, false)
  assert.equal(parallelCompute.wires['upi-0-to-1'].visible, false)
  assert.equal(parallelCompute.wires['local-0'].visible, true)
  assert.equal(parallelCompute.wires['local-1'].visible, true)

  // Step 3: numactl remote (--membind=1) triggers upi-1-to-0; local (--membind=0) keeps local-0
  const remoteProbe = evaluateNumaFrame(2, 1, 'serial', true)
  const localProbe = evaluateNumaFrame(2, 1, 'parallel', true)
  assert.equal(remoteProbe.wires['upi-1-to-0'].visible, true)
  assert.deepEqual(remoteProbe.wires['upi-1-to-0'].toOverride, { id: 'cores0', port: 's' })
  assert.equal(localProbe.wires['local-0'].visible, true)
  assert.equal(localProbe.wires['upi-1-to-0'].visible, false)
  assert.deepEqual(remoteProbe.variantLabels, {
    serial: 'Remote (-N 0 -m 1)',
    parallel: 'Local 1S (-N 0 -m 0)',
  })

  // Step 4: default serial mode explicitly headlines interleave=all (76% roof, 50% UPI) vs Parallel + close
  const interleaveStep = evaluateNumaFrame(3, 1, 'serial', false)
  const pinnedStep = evaluateNumaFrame(3, 1, 'parallel', false)
  assert.match(interleaveStep.title, /interleave=all/)
  assert.equal(interleaveStep.wires['upi-0-to-1'].visible, true)
  assert.match(pinnedStep.title, /Parallel first-touch/)
  assert.equal(pinnedStep.wires['upi-0-to-1'].visible, false)

  // Every wire segment across wide and compact modes stays strictly orthogonal (zero diagonals or card-crossing drops)
  for (const mode of ['wide', 'compact'] as const) {
    const boxes = resolveEntityWorldBoxes(numaStageSpec.entities, mode)
    for (let step = 0; step < numaSteps.length; step++) {
      const frame = evaluateNumaFrame(step, 1, 'serial', mode === 'compact')
      for (const wire of numaStageSpec.wires) {
        const route = resolveWireRoute(wire, boxes, mode, frame.wires[wire.id])
        for (let i = 0; i < route.points.length - 1; i++) {
          const a = route.points[i]!
          const b = route.points[i + 1]!
          assert.ok(
            a.x === b.x || a.y === b.y,
            `Expected orthogonal segment for ${wire.id} [${mode}/step ${step}]: (${a.x},${a.y}) -> (${b.x},${b.y})`,
          )
        }
      }
    }
  }
})

test('cache-tiling scenario contrasts unblocked ikj and B=128 L1d spills against 24 KiB Tile B=32 + SIMD128', () => {
  assert.deepEqual(parseRoute('#lesson/cache-tiling'), { view: 'lesson', lesson: 'cache-tiling' })
  assert.deepEqual(parseRoute('#lesson/cache-tiling/5'), { view: 'lesson', lesson: 'cache-tiling', step: 5 })

  const unblockedStep1 = evaluateTilingFrame(0, 1, 'unblocked', false)
  const tiledStep1 = evaluateTilingFrame(0, 1, 'tiled', false)
  assert.equal(unblockedStep1.wires['l1d-spill'].visible, true)
  assert.equal(unblockedStep1.wires['l1d-spill'].faultMark, true)
  assert.equal(tiledStep1.wires['l1d-spill'].visible, false)
  assert.equal(tiledStep1.wires['l1d-to-simd'].active, true)

  const spillB128 = evaluateTilingFrame(2, 1, 'unblocked', true)
  const fitB32 = evaluateTilingFrame(2, 1, 'tiled', true)
  assert.equal(spillB128.wires['l1d-spill'].visible, true)
  assert.equal(fitB32.wires['l1d-spill'].visible, false)
  assert.deepEqual(spillB128.variantLabels, {
    unblocked: 'Spill B = 128 (384 KiB)',
    tiled: 'Fit B = 32 (24 KiB)',
  })

  for (const mode of ['wide', 'compact'] as const) {
    const boxes = resolveEntityWorldBoxes(tilingStageSpec.entities, mode)
    for (let step = 0; step < tilingSteps.length; step++) {
      for (const variant of ['unblocked', 'tiled'] as const) {
        const frame = evaluateTilingFrame(step, 1, variant, mode === 'compact')
        for (const wire of tilingStageSpec.wires) {
          const route = resolveWireRoute(wire, boxes, mode, frame.wires[wire.id])
          for (let i = 0; i < route.points.length - 1; i++) {
            const a = route.points[i]!
            const b = route.points[i + 1]!
            assert.ok(
              a.x === b.x || a.y === b.y,
              `Expected orthogonal segment for ${wire.id} [${mode}/${variant}/step ${step}]: (${a.x},${a.y}) -> (${b.x},${b.y})`,
            )
          }
        }
      }
    }
  }
})

test('cache-lines scenario contrasts stride-N column misses (ijk) against unit-stride L1 reuse (ikj)', () => {
  assert.deepEqual(parseRoute('#lesson/cache-lines'), { view: 'lesson', lesson: 'cache-lines' })
  assert.deepEqual(parseRoute('#lesson/cache-lines/3'), { view: 'lesson', lesson: 'cache-lines', step: 3 })

  const ijkNext = evaluateCacheFrame(2, 1, 'ijk', false)
  const ikjNext = evaluateCacheFrame(2, 1, 'ikj', false)
  assert.equal(ijkNext.wires['bus-b1'].visible, true)
  assert.equal(ijkNext.wires['bus-b2'].visible, true)
  assert.equal(ikjNext.wires['bus-b1'].visible, false)
  assert.equal(ikjNext.wires['bus-b2'].visible, false)
  assert.equal(ikjNext.wires['l1-to-fma'].active, true)

  const ijkEvict = evaluateCacheFrame(3, 1, 'ijk', false)
  const ikjReuse = evaluateCacheFrame(3, 1, 'ikj', false)
  assert.equal(ijkEvict.wires['bus-b0'].faultMark, true)
  assert.equal(ijkEvict.entities['l1-slot'].badge, 'EVICTED')
  assert.equal(ikjReuse.entities['l1-slot'].badge, 'REUSED')
})

test('stage runner rests in reader-paced mode, advances on autoplay dwell, freezes in inspect, and replays on variant switch', () => {
  let state = createInitialRunnerState({
    steps: gpuSteps,
    defaultVariant: 'local' as 'local' | 'remote',
  })
  assert.equal(state.stepIndex, 0)
  assert.equal(state.beatProgress, 0)

  // Reader-paced tick advances beatProgress to 1 and holds without changing step
  state = reduceRunnerState(state, { type: 'tick', dtMs: 2000, reducedMotion: false }, gpuSteps)
  assert.equal(state.stepIndex, 0)
  assert.equal(state.beatProgress, 1)
  state = reduceRunnerState(state, { type: 'tick', dtMs: 5000, reducedMotion: false }, gpuSteps)
  assert.equal(state.stepIndex, 0)

  // Inspect preserves autoplay intent and freezes beatProgress
  state = reduceRunnerState(state, { type: 'goto', stepIndex: 2 }, gpuSteps)
  state = reduceRunnerState(state, { type: 'toggle-autoplay' }, gpuSteps)
  state = reduceRunnerState(state, { type: 'tick', dtMs: 500, reducedMotion: false }, gpuSteps)
  const midBeat = state.beatProgress
  assert.ok(midBeat > 0 && midBeat < 1)

  state = reduceRunnerState(state, { type: 'toggle-inspect' }, gpuSteps)
  assert.equal(state.inspecting, true)
  assert.equal(state.autoplay, false)
  state = reduceRunnerState(state, { type: 'tick', dtMs: 3000, reducedMotion: false }, gpuSteps)
  assert.equal(state.beatProgress, midBeat)

  state = reduceRunnerState(state, { type: 'toggle-inspect' }, gpuSteps)
  assert.equal(state.inspecting, false)
  assert.equal(state.autoplay, true)

  // Variant switch pauses autoplay and replays the current step's causal beat
  state = reduceRunnerState(state, { type: 'set-variant', variant: 'remote' }, gpuSteps)
  assert.equal(state.variant, 'remote')
  assert.equal(state.autoplay, false)
  assert.equal(state.beatProgress, 0)

  // Reduced motion snaps beatProgress to 1 and advances autoplay after dwellMs
  state = reduceRunnerState(state, { type: 'toggle-autoplay' }, gpuSteps, true)
  state = reduceRunnerState(state, { type: 'tick', dtMs: 2800, reducedMotion: true }, gpuSteps, true)
  assert.equal(state.stepIndex, 3)
  assert.equal(state.beatProgress, 1)
})

test('camera planner bounds zoomed viewBox and respects fitOverride', () => {
  const boxes = {
    a: { x: 20, y: 20, w: 120, h: 80 },
    b: { x: 640, y: 200, w: 180, h: 90 },
  }
  const zoomed = planCameraViewBox({
    sceneSize: { w: 900, h: 360 },
    boxes,
    focus: ['a'],
  })
  assert.equal(zoomed.zoomed, true)
  assert.ok(zoomed.rect.w < 900)
  assert.equal(Math.round((zoomed.rect.w / zoomed.rect.h) * 10), 25)

  const fitted = planCameraViewBox({
    sceneSize: { w: 900, h: 360 },
    boxes,
    focus: ['a'],
    fitOverride: true,
  })
  assert.equal(fitted.zoomed, false)
  assert.deepEqual(fitted.rect, { x: 0, y: 0, w: 900, h: 360 })
})

test('Host to GPU retains source buffers across copies, delays cross-socket arrival, and frees on finish', () => {
  const localMid = evaluateGpuStep(2, 0.72, 'local')
  assert.equal(localMid.host, 'Input')
  assert.equal(localMid.device, 'Input')
  assert.equal(localMid.copy?.progress, null)

  const remoteMid = evaluateGpuStep(2, 0.72, 'remote')
  assert.equal(remoteMid.host, 'Input')
  assert.equal(remoteMid.device, null)
  assert.ok(remoteMid.copy?.progress !== null)
  assert.equal(evaluateGpuStep(2, 0.9, 'remote').device, 'Input')

  // Compute updates HBM2 only; Host RAM stays Input until D2H
  const computed = evaluateGpuStep(3, 1, 'local')
  assert.equal(computed.host, 'Input')
  assert.equal(computed.device, 'Result')
  assert.equal(computed.copy, null)

  const copiedBack = evaluateGpuStep(4, 1, 'local')
  assert.equal(copiedBack.host, 'Result')
  assert.equal(copiedBack.device, 'Result')

  const finished = evaluateGpuStep(5, 1, 'local')
  assert.equal(finished.host, null)
  assert.equal(finished.device, null)
  assert.equal(finished.allocated, false)
})

test('SSH & tmux distinguishes foreground hangup from detached server persistence and file creation', () => {
  const dropped = evaluateSshStep(1, 0.55)
  assert.equal(dropped.wires.connection.faultMark, true)
  assert.equal(dropped.entities.shell.badge, 'open')

  const stopped = evaluateSshStep(1, 1)
  assert.equal(stopped.entities.shell.badge, 'closed')
  assert.equal(stopped.entities.process.badge, 'stopped')
  assert.equal(stopped.entities.file.hidden, true)

  const detachedOffline = evaluateSshStep(3, 1)
  assert.equal(detachedOffline.wires.connection.faultMark, true)
  assert.equal(detachedOffline.entities.tmux.badge, 'detached')
  assert.equal(detachedOffline.entities.process.badge, '85%')
  assert.equal(detachedOffline.entities.file.hidden, true)

  const reattachedDone = evaluateSshStep(4, 1)
  assert.equal(reattachedDone.entities.tmux.badge, 'attached')
  assert.equal(reattachedDone.entities.process.badge, 'done')
  assert.equal(reattachedDone.entities.file.hidden, false)
})

test('Streams separates stdout, pauses at prediction, and quiets the terminal when both ports redirect', () => {
  const mixed = evaluateStreamStep(0, 1)
  assert.equal(mixed.entities.terminal.rows?.length, 3)
  assert.equal(mixed.entities.passcode.hidden, true)
  assert.equal(mixed.entities.errors.hidden, true)

  const stdoutOnly = evaluateStreamStep(1, 1)
  assert.equal(stdoutOnly.entities.passcode.rows?.[0]?.kind, 'code')
  assert.equal(stdoutOnly.entities.terminal.rows?.length, 2)
  assert.equal(stdoutOnly.entities.errors.hidden, true)

  const prediction = evaluateStreamStep(2, 1)
  assert.equal(prediction.entities.stderr.operator, '?')
  assert.equal(prediction.wires['err-file'].visible, false)
  assert.equal(prediction.packets?.length, 0)

  const routed = evaluateStreamStep(3, 1)
  assert.equal(routed.entities.stderr.operator, '2>')
  assert.equal(routed.entities.terminal.badge, 'quiet')
  assert.equal(routed.entities.errors.rows?.length, 2)
})

test('Linux filesystem preserves pwd on ls -a, contrasts relative vs absolute cd, and reveals mounts cleanly', () => {
  const home = evaluateFsStep(1, 0.3)
  const listed = evaluateFsStep(1, 1)
  assert.equal(home.pins?.[0]?.target, 'user-home')
  assert.equal(listed.pins?.[0]?.target, 'user-home')
  assert.equal(home.entities.dotfile.dashed, true)
  assert.equal(listed.entities.dotfile.dashed, false)

  assert.equal(evaluateFsStep(2, 1).pins?.[0]?.target, 'workspace')
  assert.equal(evaluateFsStep(3, 1).pins?.[0]?.target, 'quest')

  const mounts = evaluateFsStep(4, 1)
  assert.equal(mounts.entities['local-disk'].hidden, false)
  assert.equal(mounts.entities['shared-storage'].hidden, false)
  assert.equal(mounts.wires['mount-home'].visible, true)
  assert.equal(evaluateFsStep(1, 1).entities['shared-storage'].hidden, true)
})

test('Job walkthrough keeps interactive shell on login01, wires Lmod on gpu01, and streams output to shared scratch', () => {
  const submitted = evaluateJobStep(0, 1)
  assert.equal(submitted.entities.slurm.badge, 'PD')
  assert.equal(submitted.entities.compute.dimmed, true)

  const allocated = evaluateJobStep(1, 1)
  assert.equal(allocated.entities.compute.subtitle, 'Allocated')
  assert.equal(allocated.entities.gpu.subtitle, 'Allocated')

  const modules = evaluateJobStep(2, 1)
  assert.equal(modules.entities.env.badge, 'Lmod ready')

  const executed = evaluateJobStep(3, 1)
  assert.equal(executed.entities.gpu.subtitle, 'Done')
  assert.equal(executed.wires.submit.visible, false)
  assert.equal(executed.wires['scratch-write'].visible, true)

  const finished = evaluateJobStep(4, 1)
  assert.equal(finished.entities.slurm.badge, 'CD · DONE')
  assert.equal(finished.entities.compute.dimmed, true)
  assert.equal(finished.wires['scratch-read'].visible, true)
})

test('Environment modules rewires shell variables, switches versions cleanly, and isolates batch shells', () => {
  const miss = evaluateModuleStep(0, 1)
  assert.equal(miss.entities.os.badge, 'miss')
  assert.equal(miss.entities.spack.badge, 'shared')

  const loaded = evaluateModuleStep(1, 1)
  assert.equal(loaded.entities.lmod.badge, '1 loaded')
  assert.equal(loaded.entities.env.badge, 'login01')
  assert.equal(loaded.wires['env-spack'].visible, false)

  const resolved = evaluateModuleStep(2, 1)
  assert.equal(resolved.entities.spack.badge, 'hit')

  const switched = evaluateModuleStep(3, 1)
  assert.equal(switched.entities.spack.badge, 'hit 11.8')

  const batch = evaluateModuleStep(4, 1)
  assert.equal(batch.entities.batch.badge, 'running')
  assert.equal(batch.entities.env.badge, 'gpu01')
})

test('legacy lesson query URLs normalize into unified hash routes', () => {
  assert.equal(normalizeLessonUrl('https://example.org/?lesson=streams'), 'https://example.org/#lesson/streams')
  assert.equal(normalizeLessonUrl('https://example.org/?lesson=gpu-copy-sol'), 'https://example.org/#lesson/host-to-gpu')
  assert.equal(normalizeLessonUrl('https://example.org/?lesson=first-job'), 'https://example.org/#lesson/first-job')
  assert.equal(normalizeLessonUrl('https://example.org/?lesson=job-walkthrough'), 'https://example.org/#lesson/first-job')
  assert.equal(normalizeLessonUrl('https://example.org/?lesson=module-load'), 'https://example.org/#lesson/module-load')
  assert.equal(normalizeLessonUrl('https://example.org/?lesson=lmod'), 'https://example.org/#lesson/module-load')
  assert.equal(normalizeLessonUrl('https://example.org/?lesson=unknown'), null)
  assert.equal(normalizeLessonUrl('https://example.org/#a30/numa'), null)
})

test('catalog routes default to all entries and preserve domain, scene, and lesson links', () => {
  assert.deepEqual(parseRoute(''), { view: 'atlas', mode: 'all' })
  assert.deepEqual(parseRoute('#atlas'), { view: 'atlas', mode: 'all' })
  assert.deepEqual(parseRoute('#atlas/all'), { view: 'atlas', mode: 'all' })
  assert.deepEqual(parseRoute('#atlas/domains'), { view: 'atlas', mode: 'domains' })
  assert.deepEqual(parseRoute('#atlas/linux'), { view: 'hub', category: 'linux' })
  assert.deepEqual(parseRoute('#a30/numa'), { view: 'workbench', scene: 'a30', nodeTopic: 'numa' })
  assert.deepEqual(parseRoute('#cluster/lmod'), { view: 'workbench', scene: 'cluster', clusterTopic: 'lmod' })
  assert.deepEqual(parseRoute('#lesson/ssh-tmux'), { view: 'lesson', lesson: 'ssh-tmux' })
  assert.deepEqual(parseRoute('#lesson/first-job'), { view: 'lesson', lesson: 'first-job' })
  assert.deepEqual(parseRoute('#lesson/module-load'), { view: 'lesson', lesson: 'module-load' })
  assert.deepEqual(parseRoute('#scenario/first-job'), { view: 'lesson', lesson: 'first-job' })
})

test('think-back trail deduplicates consecutive routes and falls back to owning domain', () => {
  const atlas = { route: '#atlas', label: 'Concept Atlas', glyph: 'cluster', tone: 'slate' as const }
  const linuxHub = { route: '#atlas/linux', label: 'Linux & Remote', glyph: 'cat-linux', tone: 'green' as const }
  let stack = pushTrail([], atlas, '#atlas/linux')
  stack = pushTrail(stack, atlas, '#atlas/linux')
  assert.equal(stack.length, 1)
  stack = pushTrail(stack, linuxHub, '#lesson/streams')
  const popped = popTrail(stack)
  assert.equal(popped.target?.route, '#atlas/linux')
  assert.equal(popped.rest.length, 1)

  const coldLesson = parseRoute('#lesson/streams')
  assert.equal(fallbackBackTarget(coldLesson, initialState)?.route, '#atlas/linux')
  const numaState = updateState(initialState, { type: 'browse', scene: 'a30', topic: 'numa' })
  const numaRoute = parseRoute('#a30/numa')
  assert.equal(activeEntryForState(numaRoute, numaState)?.id, 'numa-locality')
  assert.equal(fallbackBackTarget(numaRoute, numaState)?.route, '#atlas/interconnect')
})

test('catalog filtering narrows by entry kind and multi-term search keywords', () => {
  const stderrMatches = filterEntries({ query: 'stderr 2>' })
  assert.ok(stderrMatches.some(entry => entry.id === 'streams'))
  const scenesOnly = filterEntries({ kind: 'scene' })
  assert.ok(scenesOnly.some(entry => entry.id === 'a30-node'))
  assert.ok(scenesOnly.every(entry => entry.kind === 'scene' || entry.kind === 'planned'))
})