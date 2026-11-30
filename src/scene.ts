import { createIsoProjector } from './iso.ts'
import type { IsoPaletteName, Point2, Point3 } from './iso.ts'
import type { AscHpcTopicId, ClusterTopicId } from './model.ts'

export const nodeIso = createIsoProjector({ originX: 410, originY: 108, scale: 0.88, roundTo: 100 })
const { project, points, polyline: line } = nodeIso

function block(
  horizontal: number,
  depth: number,
  height: number,
  width: number,
  length: number,
  thickness: number,
  palette: IsoPaletteName,
): string {
  return nodeIso.box(horizontal, depth, height, width, length, thickness, palette, { className: 'solid', strokeWidth: 1 })
}

export const a30TokenAnchors: {
  readonly hostLocal: Point2
  readonly hostRemote: Point2
  readonly device: Point2
} = {
  hostLocal: project([370, 240, 56]),
  hostRemote: project([130, 240, 56]),
  device: project([420, 412, 4]),
}

function part(topic: string, name: string, contents: string, lift: number, extra = ''): string {
  return `<g class="part ${extra}" data-topic="${topic}" tabindex="0" role="button" aria-label="${name}" aria-pressed="false" style="--lift: ${lift}px"><title>${name}</title>${contents}</g>`
}

function cpu(horizontal: number, depth: number, socket: number): string {
  let contents = block(horizontal - 6, depth - 6, 6, 112, 112, 5, 'slot')
  contents += block(horizontal, depth, 11, 100, 100, 11, 'cpu')
  contents += block(horizontal + 13, depth + 13, 22, 74, 74, 3, 'cpuTop')
  for (let pin = 0; pin < 8; pin++) {
    contents += line([[horizontal + 8 + pin * 12, depth, 23], [horizontal + 8 + pin * 12, depth + 8, 23]], 'processor-pin')
  }
  const [textHorizontal, textDepth] = project([horizontal + 50, depth + 50, 26])
  contents += `<text x="${textHorizontal}" y="${textDepth - 4}" class="chip-word" text-anchor="middle">CPU ${socket}</text>
    <text x="${textHorizontal}" y="${textDepth + 12}" class="chip-detail" text-anchor="middle">XEON</text>`
  return part('cpu', `CPU socket ${socket}`, contents, -26, `socket-${socket}`)
}

function memoryBank(horizontal: number, depth: number, bank: number): string {
  let contents = ''
  for (let module = 0; module < 4; module++) {
    const row = depth + module * 17
    contents += block(horizontal - 2, row - 2, 5, 104, 10, 5, 'slot')
    contents += block(horizontal, row, 10, 100, 5, 31, 'memory')
    for (let chip = 0; chip < 5; chip++) contents += block(horizontal + 6 + chip * 18, row + 5, 23, 13, 3, 12, 'chip')
    const [contactHorizontal, contactDepth] = project([horizontal + 3, row + 6, 12])
    contents += `<path d="M ${contactHorizontal} ${contactDepth} l 82 41" class="memory-contact" />`
  }
  return part('memory', `Host memory near socket ${bank}`, contents, -39, `bank-${bank}`)
}

function gpu(horizontal: number, depth: number, index: number): string {
  let contents = block(horizontal - 3, depth - 3, 5, 86, 76, 5, 'slot')
  contents += block(horizontal, depth, 10, 80, 70, 21, 'gpu')
  contents += block(horizontal + 8, depth + 8, 31, 64, 54, 3, 'gpuTop')
  for (let fin = 0; fin < 5; fin++) {
    contents += line([[horizontal + 13 + fin * 12, depth + 14, 35], [horizontal + 13 + fin * 12, depth + 55, 35]], 'gpu-fin')
  }
  const [textHorizontal, textDepth] = project([horizontal + 40, depth + 37, 36])
  contents += `<rect x="${textHorizontal - 19}" y="${textDepth - 10}" width="38" height="20" class="gpu-label-bg" />
    <text x="${textHorizontal}" y="${textDepth + 4}" class="gpu-word" text-anchor="middle">A30</text>
    <circle cx="${project([horizontal + 70, depth + 58, 35])[0]}" cy="${project([horizontal + 70, depth + 58, 35])[1]}" r="2.7" class="device-led" />`
  return part('gpu', `GPU ${index}, NVIDIA A30, 24 GB device memory`, contents, -48, `gpu-unit gpu-${index}`)
}

function annotation(horizontal: number, depth: number, text: string, detail: string, topic: string, side: 'start' | 'end' = 'start'): string {
  return `<g class="annotation" data-annotation="${topic}" aria-hidden="true">
    <text x="${horizontal}" y="${depth}" text-anchor="${side}" class="annotation-name">${text}</text>
    <text x="${horizontal}" y="${depth + 17}" text-anchor="${side}" class="annotation-detail">${detail}</text>
  </g>`
}

export function createScene(idPrefix = 'diagram'): string {
  const transferLinks: readonly { id: string; vertices: readonly Point3[] }[] = [
    { id: 'memory-local', vertices: [[370, 224, 8], [370, 202, 8], [328, 202, 8]] },
    { id: 'memory-remote', vertices: [[130, 224, 8], [130, 202, 8], [170, 202, 8]] },
    { id: 'socket-link', vertices: [[170, 202, 8], [190, 202, 8], [190, 188, 8], [308, 188, 8], [308, 202, 8], [328, 202, 8]] },
    { id: 'pcie-link', vertices: [[328, 202, 8], [300, 202, 8], [300, 310, 8], [350, 310, 8], [350, 340, 8]] },
    { id: 'gpu-link', vertices: [[350, 340, 8], [410, 340, 8], [410, 352, 8]] },
  ]
  const copperTraces: readonly (readonly Point3[])[] = [
    [[190, 134, 6], [230, 134, 6], [230, 94, 6], [270, 94, 6]],
    [[184, 142, 6], [240, 142, 6], [240, 103, 6], [270, 103, 6]],
    [[160, 300, 6], [160, 308, 6], [80, 308, 6], [80, 350, 6]],
    [[166, 300, 6], [166, 316, 6], [190, 316, 6], [190, 350, 6]],
    [[420, 300, 6], [420, 317, 6], [300, 317, 6], [300, 350, 6]],
  ]
  const transferMarkup = transferLinks.map(connection => line(connection.vertices, 'transfer-link', `data-link="${connection.id}"`)).join('')

  let nic = block(385, 32, 7, 86, 36, 13, 'network')
  nic += block(438, 35, 20, 24, 25, 4, 'chip')
  nic += block(390, 34, 20, 19, 12, 4, 'frame')
  nic += block(414, 34, 20, 19, 12, 4, 'frame')

  // Depth-sort isometric hardware parts from back to front using shared depthKey
  const hardwareParts = [
    { key: nodeIso.depthKey(385, 32, 86, 36), svg: part('nic', 'Network interface, connection to the cluster fabric', nic, -20) },
    { key: nodeIso.depthKey(80, 100, 100, 100), svg: cpu(80, 100, 0) },
    { key: nodeIso.depthKey(320, 100, 100, 100), svg: cpu(320, 100, 1) },
    { key: nodeIso.depthKey(80, 230, 100, 60), svg: memoryBank(80, 230, 0) },
    { key: nodeIso.depthKey(320, 230, 100, 60), svg: memoryBank(320, 230, 1) },
    ...[50, 160, 270, 380].map((horizontal, index) => ({
      key: nodeIso.depthKey(horizontal, 350, 80, 70),
      svg: gpu(horizontal, 350, index === 3 ? 0 : index + 1),
    })),
  ].sort((a, b) => a.key - b.key)

  const titleId = `${idPrefix}-title`
  const descId = `${idPrefix}-description`
  const shadowId = `${idPrefix}-board-shadow`

  const diagram = `<svg class="node-diagram" viewBox="0 0 900 570" xmlns="http://www.w3.org/2000/svg" aria-labelledby="${titleId} ${descId}">
    <title id="${titleId}">Inside an HPC4 A30 GPU node, illustrative topology</title>
    <desc id="${descId}">An isometric schematic with two CPU sockets, host memory, four NVIDIA A30 GPUs and a network interface. Published hardware counts are factual; component positions, memory-module counts, affinities and wiring are illustrative. Select a component for its explanation.</desc>
    <defs>
      <filter id="${shadowId}" x="-25%" y="-25%" width="150%" height="170%"><feGaussianBlur stdDeviation="13" /></filter>
    </defs>
    <ellipse cx="462" cy="390" rx="288" ry="102" fill="#203f33" opacity="0.1" filter="url(#${shadowId})" />
    <g class="motherboard">
      ${block(0, 0, -22, 520, 460, 13, 'frame')}
      ${block(10, 10, -9, 500, 440, 12, 'board')}
      <polygon points="${points([[20, 20, 5], [250, 20, 5], [250, 330, 5], [20, 330, 5]])}" class="locality-zone zone-0" />
      <polygon points="${points([[260, 20, 5], [500, 20, 5], [500, 330, 5], [260, 330, 5]])}" class="locality-zone zone-1" />
      ${copperTraces.map(vertices => line(vertices, 'board-trace')).join('')}
      ${transferMarkup}
      ${line([[80, 202, 7], [15, 202, 7], [15, 180, 7]], 'board-trace')}
      ${line([[438, 78, 7], [438, 210, 7], [470, 210, 7], [470, 320, 7]], 'network-trace')}
      ${[25, 490].flatMap(horizontal => [25, 430].map(depth => {
        const [positionHorizontal, positionDepth] = project([horizontal, depth, 5])
        return `<circle cx="${positionHorizontal}" cy="${positionDepth}" r="4" class="mount-hole" />`
      })).join('')}
      ${hardwareParts.map(item => item.svg).join('')}
    </g>
    <g class="diagram-connectors" aria-hidden="true">
      <path d="M 455 172 L 459 143 L 500 143" />
      <path d="M 324 268 L 245 246 L 158 246" />
      <path d="M 571 396 L 641 418 L 688 418" />
      <path d="M 747 283 L 780 250 L 790 250" />
    </g>
    ${annotation(506, 131, 'CPU SOCKETS', '2 x Intel Xeon Gold', 'cpu')}
    ${annotation(154, 231, 'HOST RAM', '512 GB per node', 'memory', 'end')}
    ${annotation(691, 405, 'GPU ARRAY', '4 x A30 / 24 GB each', 'gpu')}
    ${annotation(790, 228, 'NETWORK', 'RoCE fabric', 'nic', 'end')}
    <g class="socket-label" aria-hidden="true"><text x="245" y="365">SOCKET 0</text><text x="452" y="268">SOCKET 1</text></g>
    <g class="bus-target" data-topic="numa" role="button" tabindex="0" aria-label="NUMA locality and the inter-socket link" aria-pressed="false">
      ${line([[170, 202, 10], [190, 202, 10], [190, 188, 10], [308, 188, 10], [308, 202, 10], [328, 202, 10]], 'bus-hit')}
      <title>NUMA and inter-socket locality</title>
    </g>
    <g class="bus-target" data-topic="pcie" role="button" tabindex="0" aria-label="PCI Express host-to-device path" aria-pressed="false">
      ${line([[300, 220, 10], [300, 310, 10], [350, 310, 10], [350, 340, 10], [410, 340, 10]], 'bus-hit')}
      <title>PCI Express</title>
    </g>
    <g class="motion-layer" aria-hidden="true">${transferLinks.map(connection => line(connection.vertices, 'transfer-flow', `data-flow="${connection.id}"`)).join('')}</g>
    <g class="diagram-scale" aria-hidden="true"><path d="M 84 484 H 153 M 84 480 V 488 M 153 480 V 488" /><text x="84" y="508">SCHEMATIC / NOT TO SCALE</text></g>
  </svg>`
  return diagram
}

function rackGlyph(horizontal: number, vertical: number, palette: IsoPaletteName): string {
  let contents = block(0, 0, 0, 72, 42, 74, 'frame')
  for (let shelf = 0; shelf < 3; shelf++) {
    contents += block(7, 43, 10 + shelf * 20, 58, 2, 13, palette)
    const [indicatorHorizontal, indicatorVertical] = project([58, 46, 16 + shelf * 20])
    contents += `<circle cx="${indicatorHorizontal}" cy="${indicatorVertical}" r="2" class="device-led" />`
  }
  return `<g transform="translate(${horizontal - 410} ${vertical - 108})">${contents}</g>`
}

export function createClusterScene(): string {
  const families: { id: ClusterTopicId; name: string; subtitle: string; horizontal: number; palette: IsoPaletteName }[] = [
    { id: 'login', name: 'LOGIN', subtitle: 'Access + preparation', horizontal: 105, palette: 'network' },
    { id: 'cpu-nodes', name: 'CPU NODES', subtitle: 'Intel / AMD', horizontal: 315, palette: 'cpu' },
    { id: 'a30', name: 'A30 NODES', subtitle: '4 GPUs per node', horizontal: 495, palette: 'gpu' },
    { id: 'rtx4090d', name: 'RTX 4090D', subtitle: '6 GPUs per node', horizontal: 675, palette: 'gpu' },
    { id: 'other-gpus', name: 'L20 / RTX 5880', subtitle: 'Other GPU families', horizontal: 855, palette: 'gpu' },
  ]
  return `<svg class="cluster-diagram" viewBox="0 0 1000 530" xmlns="http://www.w3.org/2000/svg" aria-labelledby="cluster-title cluster-description">
    <title id="cluster-title">HPC4 system overview, schematic connectivity</title>
    <desc id="cluster-description">Login systems, CPU-node families, A30, RTX 4090D, and other GPU families. A shared RoCE line denotes internode connectivity, not switch wiring. Shared storage appears separately with logical file-system access, not a verified network route. Each glyph represents a family, not an individual rack or node count.</desc>
    <text x="62" y="77" class="cluster-group-label">ACCESS</text><text x="285" y="77" class="cluster-group-label">COMPUTE NODE FAMILIES</text>
    <path d="M 120 294 V 326 H 870 V 294" class="cluster-fabric-line" />
    ${families.map(family => `<path d="M ${family.horizontal + 15} 259 V 326" class="cluster-family-link" data-family-link="${family.id}" />`).join('')}
    ${families.map(family => `<g class="cluster-part" data-cluster-topic="${family.id}" role="button" tabindex="0" aria-label="${family.name === 'LOGIN' ? 'Login nodes' : family.id === 'a30' ? 'A30 compute nodes' : family.id === 'rtx4090d' ? 'RTX 4090D compute nodes' : family.id === 'cpu-nodes' ? 'CPU compute nodes' : 'Other GPU compute nodes'}" aria-pressed="false"><title>${family.name}</title>${rackGlyph(family.horizontal, 196, family.palette)}<text x="${family.horizontal + 15}" y="268" text-anchor="middle" class="cluster-part-name">${family.name}</text><text x="${family.horizontal + 15}" y="285" text-anchor="middle" class="cluster-part-detail">${family.subtitle}</text>${family.id === 'a30' ? '<text x="510" y="111" text-anchor="middle" class="cluster-detail-marker">DETAIL SCENE</text>' : ''}</g>`).join('')}
    <g class="cluster-part fabric-subject" data-cluster-topic="fabric" role="button" tabindex="0" aria-label="Internode fabric, 200 Gbps RoCE" aria-pressed="false"><rect x="354" y="309" width="291" height="34" /><text x="500" y="330" text-anchor="middle" class="cluster-fabric-text">200 Gbps RoCE / internode fabric</text></g>
    <path d="M 510 355 V 387" class="storage-access-link" /><text x="527" y="377" class="cluster-access-label">SHARED FILE-SYSTEM ACCESS</text>
    <g class="cluster-part storage-subject" data-cluster-topic="storage" role="button" tabindex="0" aria-label="Shared storage, home project and scratch" aria-pressed="false">${rackGlyph(495, 453, 'memory')}<text x="590" y="420" class="cluster-part-name">SHARED STORAGE</text><text x="590" y="441" class="cluster-part-detail">/home /project /scratch</text><text x="590" y="461" class="cluster-access-label">Storage-network route not modeled</text></g>
    <text x="62" y="491" class="cluster-access-label">FAMILY GLYPHS / NOT AN INVENTORY OR SWITCH MAP</text>
  </svg>`
}

function headNodeTray(horizontal: number, vertical: number): string {
  let contents = block(0, 0, 0, 92, 76, 9, 'frame')
  contents += block(6, 6, 9, 80, 64, 6, 'board')
  contents += block(14, 14, 15, 34, 34, 8, 'cpu')
  contents += block(56, 14, 15, 22, 10, 12, 'memory')
  contents += block(56, 30, 15, 22, 10, 12, 'memory')
  const [ledX, ledY] = project([74, 58, 16])
  contents += `<circle cx="${ledX}" cy="${ledY}" r="2.2" class="device-led" />`
  return `<g transform="translate(${horizontal - 410} ${vertical - 108})">${contents}</g>`
}

function v100ComputeTray(
  horizontal: number,
  vertical: number,
  variant: 'pcie' | 'sxm2',
): string {
  const gpuPalette: IsoPaletteName = variant === 'sxm2' ? 'blueDeep' : 'gpu'
  const badge = variant === 'sxm2' ? 'SXM2' : 'PCIe'
  let contents = block(0, 0, 0, 132, 104, 10, 'frame')
  contents += block(7, 7, 10, 118, 90, 6, 'board')
  contents += block(16, 14, 16, 40, 34, 8, 'cpu')
  contents += block(68, 15, 16, 44, 10, 13, 'memory')
  contents += block(68, 31, 16, 44, 10, 13, 'memory')
  contents += line([[36, 48, 17], [36, 58, 17]], 'board-trace')
  contents += line([[36, 54, 17], [92, 54, 17], [92, 58, 17]], 'board-trace')
  contents += block(16, 58, 16, 44, 32, 12, gpuPalette)
  contents += block(72, 58, 16, 44, 32, 12, gpuPalette)
  const [g0x, g0y] = project([38, 74, 29])
  const [g1x, g1y] = project([94, 74, 29])
  contents += `<text x="${g0x}" y="${g0y + 3}" text-anchor="middle" class="asc-chip-tag">${badge}</text>`
  contents += `<text x="${g1x}" y="${g1y + 3}" text-anchor="middle" class="asc-chip-tag">${badge}</text>`
  return `<g transform="translate(${horizontal - 410} ${vertical - 108})">${contents}</g>`
}

export function createAscHpcScene(): string {
  const nodes: readonly {
    id: Extract<AscHpcTopicId, 'head' | 'cn01' | 'cn02'>
    label: string
    detail: string
    gres: string
    aria: string
    centerX: number
    svg: string
  }[] = [
    {
      id: 'head',
      label: 'SLURM-HEAD',
      detail: '4 vCPU · 4 GB · No GPU',
      gres: 'SSH entry + slurmctld',
      aria: 'slurm-head login and controller node, 4 vCPU, 4 GB RAM, zero GPUs',
      centerX: 125,
      svg: headNodeTray(118, 154),
    },
    {
      id: 'cn01',
      label: 'SLURM-CN01',
      detail: '2 × V100-PCIE · ×4 / ×16',
      gres: '--gres=gpu:v100_pcie (7.06 TF)',
      aria: 'slurm-cn01 compute node, 12 vCPU, 24 GB RAM, 2 PCIe V100 32 GB GPUs at Gen3 x4 and x16',
      centerX: 488,
      svg: v100ComputeTray(476, 148, 'pcie'),
    },
    {
      id: 'cn02',
      label: 'SLURM-CN02',
      detail: '2 × V100-SXM2 · ×8 PHB',
      gres: '--gres=gpu:v100_sxm2 (7.84 TF)',
      aria: 'slurm-cn02 compute node, 12 vCPU, 24 GB RAM, 2 SXM2 V100 32 GB GPUs on Gen3 x8 PCIe risers',
      centerX: 780,
      svg: v100ComputeTray(768, 148, 'sxm2'),
    },
  ]

  return `<svg class="cluster-diagram asc-diagram" viewBox="0 0 1000 545" xmlns="http://www.w3.org/2000/svg" aria-labelledby="asc-hpc-title asc-hpc-description">
    <title id="asc-hpc-title">ASC teaching cluster (asc-hpc), transfer profile schematic</title>
    <desc id="asc-hpc-description">Three-node Slurm teaching cluster: slurm-head without GPUs for SSH and scheduling, slurm-cn01 with two PCIe V100 32 GB GPUs (Gen3 x4 and x16), and slurm-cn02 with two SXM2 V100 32 GB GPUs on Gen3 x8 risers (PHB, NVLink inactive) under a 150 watt power cap, sharing a 458 GiB /home and /shared pool across 40 student accounts.</desc>
    <text x="54" y="64" class="cluster-group-label">ACCESS &amp; CONTROL</text>
    <text x="384" y="64" class="cluster-group-label">COMPUTE PARTITION: GPU (12 vCPU · 23.5 GiB RAM · PHB PEER TOPOLOGY)</text>

    <path d="M 199 188 H 216 M 366 188 H 392 M 376 188 V 96 H 780 V 118" class="asc-control-line" data-asc-link="slurm" />

    <g class="cluster-part fabric-subject asc-flat-surface" data-asc-topic="slurm" role="button" tabindex="0" aria-label="Slurm gpu partition scheduler, 4 V100 GPUs shared by 40 accounts" aria-pressed="false">
      <rect x="216" y="162" width="150" height="52" />
      <text x="291" y="184" text-anchor="middle" class="cluster-fabric-text">SLURM · cons_tres</text>
      <text x="291" y="201" text-anchor="middle" class="cluster-access-label">MaxTime 02:00 · batch &gt; pty</text>
    </g>

    ${nodes.map(node => `<g class="cluster-part asc-node-part" data-asc-topic="${node.id}" role="button" tabindex="0" aria-label="${node.aria}" aria-pressed="false">
      <title>${node.label}</title>
      ${node.svg}
      <text x="${node.centerX}" y="271" text-anchor="middle" class="cluster-part-name">${node.label}</text>
      <text x="${node.centerX}" y="288" text-anchor="middle" class="cluster-part-detail">${node.detail}</text>
      <text x="${node.centerX}" y="304" text-anchor="middle" class="cluster-detail-marker">${node.gres}</text>
    </g>`).join('')}

    <g class="cluster-part fabric-subject asc-flat-surface asc-power-surface" data-asc-topic="volta-power" role="button" tabindex="0" aria-label="Volta sm_70 precision and 150 watt per-GPU software power cap" aria-pressed="false">
      <rect x="384" y="320" width="504" height="46" />
      <text x="636" y="340" text-anchor="middle" class="cluster-fabric-text">VOLTA sm_70 · 150 W CAP · 7.06–7.84 TF FP64 · 778 GB/s HBM2</text>
      <text x="636" y="356" text-anchor="middle" class="cluster-access-label">FP16 Tensor Cores (no native BF16) · Compare HPC4 Ampere A30</text>
    </g>

    <path d="M 125 312 V 384 H 780 V 366 M 488 366 V 384 M 410 384 V 398" class="storage-access-link" data-asc-link="storage" />
    <text x="258" y="378" text-anchor="middle" class="cluster-access-label">SHARED 458 GiB VOLUME (~144 GiB FREE)</text>

    <g class="cluster-part storage-subject asc-storage-part" data-asc-topic="storage" role="button" tabindex="0" aria-label="Shared home and shared directory mounts across all three nodes" aria-pressed="false">
      ${rackGlyph(395, 470, 'memory')}
      <rect x="476" y="406" width="368" height="68" class="asc-mount-box" />
      <text x="492" y="426" class="cluster-part-name">SHARED MOUNTS</text>
      <text x="492" y="446" class="cluster-part-detail">/home/&lt;user&gt; · chmod 700 ~ · scripts &amp; logs</text>
      <text x="492" y="463" class="cluster-access-label">/shared · class datasets &amp; caches (40 accounts)</text>
    </g>

    <text x="54" y="528" class="cluster-access-label">TRANSFER PROFILE / LOGICAL SLURM &amp; GRES TOPOLOGY · NOT HOST LAN WIRING</text>
  </svg>`
}