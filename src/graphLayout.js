// Graph physics for the project explorer. Pure math on "bodies" (runtime nodes)
// so it can run identically on a canvas, in a test, or without animation.

export const PHYSICS = { repulsion: 20000, spring: 0.035, gravityX: 0.006, gravityY: 0.02, targetPull: 0.22, damping: 0.6, maxSpeed: 42, pad: 10, focusRest: 110, toolRest: 92 }
// Radial and cluster layouts are deterministic: gentle repulsion only to separate
// overlaps, no springs, and a strong pull toward each node's computed position.
export const LAYOUT_PHYSICS = { ...PHYSICS, repulsion: 2500, spring: 0, gravityX: 0, gravityY: 0, targetPull: 0.3 }
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

export function radiusFor(node) {
  const d = node.degree
  if (node.className === 'focus') return 7 + 3.1 * Math.sqrt(d)
  if (node.className === 'tool') return 5 + 2.5 * Math.sqrt(d)
  return 4 + 1.9 * Math.sqrt(d)
}

export function createBodies(graph) {
  const nodes = graph.nodes.map((node, i) => {
    const r = 16 * Math.sqrt(i + 0.5)
    const a = i * GOLDEN_ANGLE
    return { ...node, x: Math.cos(a) * r, y: Math.sin(a) * r, vx: 0, vy: 0, tx: null, ty: null, pinned: false, r: radiusFor(node) }
  })
  const byId = new Map(nodes.map(node => [node.id, node]))
  const edges = graph.edges.map(edge => ({ ...edge, a: byId.get(edge.source), b: byId.get(edge.target) }))
  return { nodes, edges, byId }
}

// The hub a project is most strongly attached to: its first focus area in edge order
// (curated tags come before inferred matches), otherwise its first language.
// Used to group projects in the radial and cluster layouts.
export function primaryHub(bodies, node) {
  if (node.className !== 'project') return null
  return bodies.edges.find(edge => edge.source === node.id && edge.relation === 'HAS_FOCUS')?.b
    ?? bodies.edges.find(edge => edge.source === node.id && edge.relation === 'USES')?.b ?? null
}

export function forceTick(bodies, alpha, isVisible, physics = PHYSICS) {
  const { nodes, edges } = bodies
  const active = nodes.filter(isVisible)
  const n = active.length

  for (let i = 0; i < n; i++) {
    const a = active[i]
    for (let j = i + 1; j < n; j++) {
      const b = active[j]
      let dx = b.x - a.x
      let dy = b.y - a.y
      let d2 = dx * dx + dy * dy
      if (d2 < 1) { dx = (Math.random() - 0.5) * 0.1; dy = (Math.random() - 0.5) * 0.1; d2 = 0.01 }
      if (d2 > 360000) continue
      const d = Math.sqrt(d2)
      const force = (physics.repulsion * alpha) / d2
      const fx = (dx / d) * force
      const fy = (dy / d) * force
      a.vx -= fx; a.vy -= fy
      b.vx += fx; b.vy += fy
    }
  }

  for (const edge of edges) {
    if (!isVisible(edge.a) || !isVisible(edge.b)) continue
    const dx = edge.b.x - edge.a.x
    const dy = edge.b.y - edge.a.y
    const d = Math.max(Math.sqrt(dx * dx + dy * dy), 1)
    const rest = edge.relation === 'USES' ? physics.toolRest : physics.focusRest
    const force = (d - rest) * physics.spring * alpha
    const fx = (dx / d) * force
    const fy = (dy / d) * force
    edge.a.vx += fx; edge.a.vy += fy
    edge.b.vx -= fx; edge.b.vy -= fy
  }

  for (const node of active) {
    if (node.tx !== null) {
      node.vx += (node.tx - node.x) * physics.targetPull * alpha
      node.vy += (node.ty - node.y) * physics.targetPull * alpha
    } else {
      node.vx -= node.x * physics.gravityX * alpha
      node.vy -= node.y * physics.gravityY * alpha
    }
    node.vx *= physics.damping
    node.vy *= physics.damping
    node.vx = Math.max(-physics.maxSpeed, Math.min(physics.maxSpeed, node.vx))
    node.vy = Math.max(-physics.maxSpeed, Math.min(physics.maxSpeed, node.vy))
    if (!node.pinned) { node.x += node.vx; node.y += node.vy }
  }

  // Collision keeps hubs from stacking; label clearance is handled at draw time.
  for (let i = 0; i < n; i++) {
    const a = active[i]
    for (let j = i + 1; j < n; j++) {
      const b = active[j]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const min = a.r + b.r + physics.pad
      const d2 = dx * dx + dy * dy
      if (d2 >= min * min || d2 < 0.0001) continue
      const d = Math.sqrt(d2)
      const push = ((min - d) / d) * 0.5 * Math.min(1, alpha * 2)
      if (!a.pinned) { a.x -= dx * push; a.y -= dy * push }
      if (!b.pinned) { b.x += dx * push; b.y += dy * push }
    }
  }
}

export function settle(bodies, ticks, isVisible, physics = PHYSICS) {
  let alpha = 1
  for (let i = 0; i < ticks; i++) {
    forceTick(bodies, alpha, isVisible, physics)
    alpha = Math.max(0.003, alpha * 0.975)
  }
}

function ring(count, index, radius, startAngle = -Math.PI / 2, sweep = Math.PI * 2) {
  const angle = startAngle + (count <= 1 ? 0 : (index / count) * sweep)
  return [Math.cos(angle) * radius, Math.sin(angle) * radius]
}

// Hubs on one inner ring, projects on outer rings inside the angular sector of their
// focus area, so spokes point outward and sibling projects sit next to each other.
export function radialLayout(bodies, isVisible) {
  const nodes = bodies.nodes.filter(isVisible)
  const focus = nodes.filter(node => node.className === 'focus').sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const tools = nodes.filter(node => node.className === 'tool').sort((a, b) => b.degree - a.degree)
  const projects = nodes.filter(node => node.className === 'project')
  for (const node of nodes) { node.tx = null; node.ty = null }

  // Focus areas sit at the centre of their sector; languages share a smaller inner ring.
  const sectors = Math.max(focus.length, 1)
  const focusAngle = new Map(focus.map((node, i) => [node.id, -Math.PI / 2 + (i / sectors) * Math.PI * 2]))
  const hubRadius = Math.max(130, focus.length * 26)
  focus.forEach(node => { const angle = focusAngle.get(node.id); node.tx = Math.cos(angle) * hubRadius; node.ty = Math.sin(angle) * hubRadius })
  tools.forEach((node, i) => { [node.tx, node.ty] = ring(tools.length, i, hubRadius * 0.5, -Math.PI / 2 + Math.PI / tools.length) })

  const groups = new Map(focus.map(node => [node.id, []]))
  const loose = []
  for (const node of projects) {
    const hub = primaryHub(bodies, node)
    if (hub && groups.has(hub.id)) groups.get(hub.id).push(node)
    else loose.push(node)
  }

  const outer = hubRadius + 110
  for (const [hubId, members] of groups) {
    if (!members.length) continue
    members.sort((a, b) => a.label.localeCompare(b.label))
    const centre = focusAngle.get(hubId)
    const perRing = 7
    const sweep = (Math.PI * 2 / sectors) * 0.78
    members.forEach((node, i) => {
      const ringIndex = Math.floor(i / perRing)
      const inRing = Math.min(perRing, members.length - ringIndex * perRing)
      const offset = i % perRing
      const angle = centre - sweep / 2 + (inRing <= 1 ? sweep / 2 : (offset / (inRing - 1)) * sweep)
      const radius = outer + ringIndex * 72
      node.tx = Math.cos(angle) * radius
      node.ty = Math.sin(angle) * radius
    })
  }
  loose.forEach((node, i) => { [node.tx, node.ty] = ring(loose.length, i, outer + 40) })
}

// Every hub on a ring, each with its projects arranged in rings around it.
export function clusterLayout(bodies, isVisible) {
  const nodes = bodies.nodes.filter(isVisible)
  const focus = nodes.filter(node => node.className === 'focus').sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const tools = nodes.filter(node => node.className === 'tool').sort((a, b) => b.degree - a.degree)
  const projects = nodes.filter(node => node.className === 'project')
  for (const node of nodes) { node.tx = null; node.ty = null }

  const hubs = [...focus, ...tools]
  const radius = Math.max(170, hubs.length * 21)
  hubs.forEach((node, i) => { [node.tx, node.ty] = ring(hubs.length, i, radius) })

  const groups = new Map(hubs.map(node => [node.id, []]))
  const loose = []
  for (const node of projects) {
    const hub = primaryHub(bodies, node)
    if (hub && groups.has(hub.id)) groups.get(hub.id).push(node)
    else loose.push(node)
  }
  for (const [hubId, members] of groups) {
    if (!members.length) continue
    members.sort((a, b) => a.label.localeCompare(b.label))
    const hub = bodies.byId.get(hubId)
    const perRing = 6
    let placed = 0
    for (let ringIndex = 0; placed < members.length; ringIndex++) {
      const capacity = perRing + ringIndex * 6
      const inRing = Math.min(capacity, members.length - placed)
      const ringRadius = 54 + ringIndex * 44
      for (let i = 0; i < inRing; i++) {
        const node = members[placed + i]
        const angle = -Math.PI / 2 + (i / inRing) * Math.PI * 2 + ringIndex * 0.35
        node.tx = hub.tx + Math.cos(angle) * ringRadius
        node.ty = hub.ty + Math.sin(angle) * ringRadius
      }
      placed += inRing
    }
  }
  loose.forEach((node, i) => { [node.tx, node.ty] = ring(loose.length, i, 40) })
}

export function boundingBox(bodies, isVisible) {
  const nodes = bodies.nodes.filter(isVisible)
  if (!nodes.length) return { minX: -300, minY: -200, maxX: 300, maxY: 200 }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const node of nodes) {
    minX = Math.min(minX, node.x - node.r); minY = Math.min(minY, node.y - node.r - 20)
    maxX = Math.max(maxX, node.x + node.r); maxY = Math.max(maxY, node.y + node.r + 26)
  }
  return { minX, minY, maxX, maxY }
}
