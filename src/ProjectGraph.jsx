import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { buildGraph } from './graphData.js'
import { createBodies, forceTick, radialLayout, clusterLayout, boundingBox, settle, PHYSICS, LAYOUT_PHYSICS } from './graphLayout.js'

const CLASS_LABEL = { project: 'Project', focus: 'Focus area', tool: 'Language' }
const CLASS_ORDER = ['project', 'focus', 'tool']
const LAYOUTS = [['force', 'Force'], ['radial', 'Radial'], ['clusters', 'Clusters']]
const ALPHA_MIN = 0.004
const ALPHA_DECAY = 0.978
const VERIFIED_KINDS = new Set(['curated', 'language', 'topic'])
const LABEL_FONT = '500 11px Manrope, system-ui, sans-serif'
const HUB_FONT = '700 11px Manrope, system-ui, sans-serif'
const EDGE_FONT = '500 9px "DM Mono", ui-monospace, monospace'

const sameSelection = (a, b) => (!a && !b) || (!!a && !!b && a.type === b.type && a.id === b.id)

function readColors(canvas) {
  const style = getComputedStyle(canvas)
  const value = name => style.getPropertyValue(name).trim()
  return {
    bg: value('--g-bg'), grid: value('--g-grid'), edge: value('--g-edge'), edgeHi: value('--g-edge-hi'),
    labelBg: value('--g-label-bg'), label: value('--g-label'), muted: value('--g-muted'), select: value('--g-select'),
    project: value('--g-project'), focus: value('--g-focus'), tool: value('--g-tool'),
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

const overlaps = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b

function relativeTime(iso) {
  if (!iso) return ''
  const days = Math.round((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days < 1) return 'today'
  if (days === 1) return '1 day ago'
  if (days < 60) return `${days} days ago`
  if (days < 365) return `${Math.round(days / 30)} months ago`
  return `${Math.round(days / 365)} ${days < 730 ? 'year' : 'years'} ago`
}

// Canvas renderer, camera, physics loop and pointer input for the explorer.
// React owns the selection and filter state; the engine owns pixels and motion.
class GraphEngine {
  constructor(canvas, hooks) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.hooks = hooks
    this.bodies = null
    this.isVisible = () => true
    this.layout = 'force'
    this.edgeLabels = false
    this.searchIds = null
    this.selected = null
    this.hover = null
    this.cam = { x: 0, y: 0, k: 1 }
    this.camFrom = null
    this.camTo = null
    this.camStart = 0
    this.alpha = 0
    this.raf = 0
    this.w = 1
    this.h = 1
    this.dpr = 1
    this.userMoved = false
    this.autoFit = false
    this.pointers = new Map()
    this.drag = null
    this.pinch = null
    this.labelCache = new Map()
    this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    this.colors = readColors(canvas)

    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas.parentElement)
    this.themeObserver = new MutationObserver(() => { this.colors = readColors(canvas); this.requestRender() })
    this.themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    document.fonts?.ready.then(() => { this.labelCache.clear(); this.requestRender() })

    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)
    canvas.addEventListener('pointerleave', this.onPointerLeave)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
    canvas.addEventListener('dblclick', this.onDoubleClick)
    this.resize()
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.observer.disconnect()
    this.themeObserver.disconnect()
    const canvas = this.canvas
    canvas.removeEventListener('pointerdown', this.onPointerDown)
    canvas.removeEventListener('pointermove', this.onPointerMove)
    canvas.removeEventListener('pointerup', this.onPointerUp)
    canvas.removeEventListener('pointercancel', this.onPointerUp)
    canvas.removeEventListener('pointerleave', this.onPointerLeave)
    canvas.removeEventListener('wheel', this.onWheel)
    canvas.removeEventListener('dblclick', this.onDoubleClick)
  }

  physics() {
    return this.layout === 'force' ? PHYSICS : LAYOUT_PHYSICS
  }

  setGraph(graph) {
    const previous = this.bodies
    this.bodies = createBodies(graph)
    if (previous) for (const node of this.bodies.nodes) {
      const old = previous.byId.get(node.id)
      if (old) { node.x = old.x; node.y = old.y; node.pinned = old.pinned }
    }
    if (this.layout !== 'force') this.applyLayout(this.layout, false)
    else { this.alpha = 1; this.autoFit = true; if (this.reduced) settle(this.bodies, 260, this.isVisible, this.physics()) }
    this.wake()
  }

  setLayout(name) {
    if (!this.bodies || name === this.layout) return
    this.layout = name
    this.applyLayout(name, true)
  }

  applyLayout(name, animate) {
    for (const node of this.bodies.nodes) { node.pinned = false; node.tx = null; node.ty = null }
    if (name === 'radial') radialLayout(this.bodies, this.isVisible)
    else if (name === 'clusters') clusterLayout(this.bodies, this.isVisible)
    this.alpha = 1
    this.autoFit = true
    if (!animate || this.reduced) { settle(this.bodies, 260, this.isVisible, this.physics()); this.fit(false) }
    this.wake()
  }

  setFilter(isVisible) {
    this.isVisible = isVisible
    if (!this.bodies) return
    if (this.layout !== 'force') this.applyLayout(this.layout, false)
    else this.alpha = Math.max(this.alpha, 0.6)
    this.wake()
  }

  setSearch(ids) {
    this.searchIds = ids?.length ? new Set(ids) : null
    this.requestRender()
  }

  select(selection) {
    this.selected = selection
    this.requestRender()
  }

  setEdgeLabels(on) {
    this.edgeLabels = on
    this.requestRender()
  }

  centerOn(id) {
    const node = this.bodies?.byId.get(id)
    if (!node) return
    const target = { x: node.x, y: node.y, k: Math.max(this.cam.k, 0.9) }
    if (this.reduced) { this.cam = target; this.requestRender() }
    else { this.camFrom = { ...this.cam }; this.camTo = target; this.camStart = performance.now(); this.wake() }
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect()
    const width = Math.max(1, rect.width)
    const height = Math.max(1, rect.height)
    const changed = width !== this.w || height !== this.h
    this.w = width
    this.h = height
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    this.canvas.width = Math.round(width * this.dpr)
    this.canvas.height = Math.round(height * this.dpr)
    if (changed && this.bodies && !this.userMoved) this.fit(true)
    this.requestRender()
  }

  fit(animate = true) {
    if (!this.bodies) return
    const box = boundingBox(this.bodies, this.isVisible)
    const k = Math.min(this.w / (box.maxX - box.minX + 120), this.h / (box.maxY - box.minY + 20)) * 0.94
    const target = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2, k: Math.max(0.3, Math.min(1.6, k)) }
    this.userMoved = false
    if (animate && !this.reduced) { this.camFrom = { ...this.cam }; this.camTo = target; this.camStart = performance.now(); this.wake() }
    else { this.cam = target; this.camTo = null; this.requestRender() }
  }

  zoomAt(sx, sy, factor) {
    const k = Math.max(0.25, Math.min(4, this.cam.k * factor))
    const wx = (sx - this.w / 2) / this.cam.k + this.cam.x
    const wy = (sy - this.h / 2) / this.cam.k + this.cam.y
    this.cam = { x: wx - (sx - this.w / 2) / k, y: wy - (sy - this.h / 2) / k, k }
    this.camTo = null
    this.userMoved = true
    this.autoFit = false
    this.requestRender()
  }

  zoomBy(factor) {
    this.zoomAt(this.w / 2, this.h / 2, factor)
  }

  wake() {
    if (this.raf) return
    if (this.reduced && this.bodies && this.alpha > ALPHA_MIN) { settle(this.bodies, 260, this.isVisible, this.physics()); this.alpha = 0 }
    const step = now => {
      this.raf = 0
      let busy = false
      if (this.alpha > ALPHA_MIN) {
        forceTick(this.bodies, this.alpha, this.isVisible, this.physics())
        forceTick(this.bodies, this.alpha, this.isVisible, this.physics())
        this.alpha *= ALPHA_DECAY
        busy = true
      }
      // While a layout is still unfolding, keep the whole graph in view; stop once it settles
      // or the visitor starts navigating.
      if (this.autoFit && this.alpha <= ALPHA_MIN) this.autoFit = false
      if (this.autoFit && !this.userMoved) this.fit(false)
      if (this.camTo) {
        const t = Math.min(1, (now - this.camStart) / 420)
        const eased = 1 - Math.pow(1 - t, 3)
        this.cam = { x: this.camFrom.x + (this.camTo.x - this.camFrom.x) * eased, y: this.camFrom.y + (this.camTo.y - this.camFrom.y) * eased, k: this.camFrom.k + (this.camTo.k - this.camFrom.k) * eased }
        if (t >= 1) this.camTo = null
        else busy = true
      }
      this.render()
      if (busy) this.raf = requestAnimationFrame(step)
    }
    this.raf = requestAnimationFrame(step)
  }

  requestRender() {
    if (this.raf) return
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.render() })
  }

  screenX(node) { return (node.x - this.cam.x) * this.cam.k + this.w / 2 }
  screenY(node) { return (node.y - this.cam.y) * this.cam.k + this.h / 2 }
  worldX(sx) { return (sx - this.w / 2) / this.cam.k + this.cam.x }
  worldY(sy) { return (sy - this.h / 2) / this.cam.k + this.cam.y }

  computeFocus() {
    const nodes = new Set()
    const edges = new Set()
    const addNode = id => {
      nodes.add(id)
      for (const edge of this.bodies.edges) if (edge.source === id || edge.target === id) { edges.add(edge.id); nodes.add(edge.source); nodes.add(edge.target) }
    }
    for (const selection of [this.hover, this.selected]) {
      if (selection?.type === 'node') addNode(selection.id)
      else if (selection?.type === 'edge') { const edge = this.bodies.edges.find(item => item.id === selection.id); if (edge) { edges.add(edge.id); nodes.add(edge.source); nodes.add(edge.target) } }
    }
    if (this.searchIds) for (const id of this.searchIds) addNode(id)
    return nodes.size ? { nodes, edges } : null
  }

  pick(sx, sy) {
    let best = null
    let bestDistance = Infinity
    for (const node of this.bodies.nodes) {
      if (!this.isVisible(node)) continue
      const distance = Math.hypot(sx - this.screenX(node), sy - this.screenY(node))
      const reach = Math.max(node.r * this.cam.k, 7) + 4
      if (distance <= reach && distance < bestDistance) { best = { type: 'node', id: node.id }; bestDistance = distance }
    }
    if (best) return best
    const threshold = this.computeFocus() ? 7 : 5
    for (const edge of this.bodies.edges) {
      if (!this.isVisible(edge.a) || !this.isVisible(edge.b)) continue
      const distance = distanceToSegment(sx, sy, this.screenX(edge.a), this.screenY(edge.a), this.screenX(edge.b), this.screenY(edge.b))
      if (distance <= threshold && distance < bestDistance) { best = { type: 'edge', id: edge.id }; bestDistance = distance }
    }
    return best
  }

  render() {
    const { ctx, w, h, dpr, cam, colors } = this
    if (!this.bodies) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = colors.bg
    ctx.fillRect(0, 0, w, h)
    this.drawGrid()

    const focus = this.computeFocus()
    const { nodes, edges } = this.bodies
    const isHotEdge = edge => (this.hover?.type === 'edge' && this.hover.id === edge.id) || (this.selected?.type === 'edge' && this.selected.id === edge.id)
    const hotEdges = []

    for (const edge of edges) {
      if (!this.isVisible(edge.a) || !this.isVisible(edge.b)) continue
      const inFocus = !focus || focus.edges.has(edge.id)
      const hot = isHotEdge(edge)
      if (hot) hotEdges.push(edge)
      ctx.beginPath()
      ctx.moveTo(this.screenX(edge.a), this.screenY(edge.a))
      ctx.lineTo(this.screenX(edge.b), this.screenY(edge.b))
      ctx.lineWidth = hot ? 2.4 : inFocus ? 1.2 : 0.8
      ctx.strokeStyle = hot ? colors.edgeHi : colors.edge
      ctx.globalAlpha = inFocus ? 1 : 0.12
      ctx.stroke()
    }
    ctx.globalAlpha = 1

    for (const node of nodes) {
      if (!this.isVisible(node)) continue
      const inFocus = !focus || focus.nodes.has(node.id)
      const hot = this.hover?.type === 'node' && this.hover.id === node.id
      const selected = this.selected?.type === 'node' && this.selected.id === node.id
      const x = this.screenX(node)
      const y = this.screenY(node)
      const r = Math.max(node.r * cam.k, 1.6)
      ctx.globalAlpha = inFocus ? 1 : 0.16
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = colors[node.className]
      ctx.fill()
      ctx.lineWidth = selected ? 2 : 1
      ctx.strokeStyle = hot || selected ? colors.select : colors.bg
      ctx.stroke()
      if (hot && !selected) { ctx.beginPath(); ctx.arc(x, y, r + 3.5, 0, Math.PI * 2); ctx.lineWidth = 1; ctx.strokeStyle = colors.select; ctx.globalAlpha *= 0.6; ctx.stroke(); ctx.globalAlpha = inFocus ? 1 : 0.16 }
      if (node.pinned && inFocus) { ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.setLineDash([2, 3]); ctx.lineWidth = 1; ctx.strokeStyle = colors.muted; ctx.stroke(); ctx.setLineDash([]) }
    }
    ctx.globalAlpha = 1

    if (this.edgeLabels) {
      ctx.font = EDGE_FONT
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'center'
      for (const edge of edges) {
        if (!this.isVisible(edge.a) || !this.isVisible(edge.b)) continue
        const inFocus = focus?.edges.has(edge.id)
        if (!inFocus || (!isHotEdge(edge) && cam.k < 0.9)) continue
        const x = (this.screenX(edge.a) + this.screenX(edge.b)) / 2
        const y = (this.screenY(edge.a) + this.screenY(edge.b)) / 2
        const text = edge.relation === 'HAS_FOCUS' ? 'focus' : 'uses'
        const width = ctx.measureText(text).width + 10
        ctx.fillStyle = colors.labelBg
        roundRect(ctx, x - width / 2, y - 7, width, 14, 3)
        ctx.fill()
        ctx.fillStyle = isHotEdge(edge) ? colors.edgeHi : colors.muted
        ctx.fillText(text, x, y + 0.5)
      }
      ctx.textAlign = 'left'
    }

    this.drawLabels(focus)
  }

  drawGrid() {
    const { ctx, w, h, cam, colors } = this
    const spacing = 40 * cam.k
    if (spacing < 12) return
    const offsetX = (((w / 2 - cam.x * cam.k) % spacing) + spacing) % spacing
    const offsetY = (((h / 2 - cam.y * cam.k) % spacing) + spacing) % spacing
    ctx.fillStyle = colors.grid
    for (let x = offsetX; x < w; x += spacing) for (let y = offsetY; y < h; y += spacing) ctx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5)
  }

  // Labels are placed greedily, most important nodes first, and skipped when they
  // would collide with a node or an already-placed label (as in kumokg's Explorer).
  drawLabels(focus) {
    const { ctx, cam, colors } = this
    const items = []
    for (const node of this.bodies.nodes) {
      if (!this.isVisible(node)) continue
      const x = this.screenX(node)
      const y = this.screenY(node)
      if (x < -90 || x > this.w + 90 || y < -50 || y > this.h + 50) continue
      const selected = this.selected?.type === 'node' && this.selected.id === node.id
      const hot = this.hover?.type === 'node' && this.hover.id === node.id
      const priority = selected || hot ? 3 : focus?.nodes.has(node.id) ? 2 : 1
      items.push({ node, x, y, r: Math.max(node.r * cam.k, 1.6), priority })
    }
    items.sort((a, b) => b.priority - a.priority || b.node.degree - a.node.degree)
    const nodeRects = items.map(item => ({ l: item.x - item.r - 3, t: item.y - item.r - 3, r: item.x + item.r + 3, b: item.y + item.r + 3 }))
    const placed = []
    ctx.textBaseline = 'middle'
    for (const item of items) {
      if (item.r < 2.2 && item.priority < 2) continue
      const label = item.node.label
      ctx.font = item.node.className === 'project' ? LABEL_FONT : HUB_FONT
      let width = this.labelCache.get(label)
      if (width === undefined) { width = ctx.measureText(label).width; this.labelCache.set(label, width) }
      const lw = width + 14
      const lh = 18
      const candidates = [{ l: item.x - lw / 2, t: item.y + item.r + 5 }, { l: item.x - lw / 2, t: item.y - item.r - 5 - lh }]
      let box = null
      for (const candidate of candidates) {
        const rect = { ...candidate, r: candidate.l + lw, b: candidate.t + lh }
        if (placed.some(other => overlaps(rect, other))) continue
        if (item.priority < 3 && nodeRects.some((other, index) => items[index] !== item && overlaps(rect, other))) continue
        box = rect
        break
      }
      if (!box) continue
      placed.push(box)
      const dimmed = focus && !focus.nodes.has(item.node.id)
      const strong = item.priority >= 2
      ctx.globalAlpha = dimmed ? 0.3 : 1
      ctx.fillStyle = colors.labelBg
      roundRect(ctx, box.l, box.t, lw, lh, 4)
      ctx.fill()
      if (strong) { ctx.lineWidth = 1; ctx.strokeStyle = colors[item.node.className]; ctx.stroke() }
      ctx.fillStyle = strong ? colors.label : colors.muted
      ctx.fillText(label, box.l + 7, box.t + lh / 2 + 0.5)
    }
    ctx.globalAlpha = 1
  }

  pointerPosition(event) {
    const rect = this.canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  onPointerDown = event => {
    if (!this.bodies) return
    this.canvas.setPointerCapture(event.pointerId)
    const position = this.pointerPosition(event)
    this.pointers.set(event.pointerId, position)
    if (this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      this.pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), k: this.cam.k }
      this.drag = null
      return
    }
    const hit = this.pick(position.x, position.y)
    if (hit?.type === 'node') {
      const node = this.bodies.byId.get(hit.id)
      this.drag = { kind: 'node', node, moved: false, startX: position.x, startY: position.y, offsetX: node.x - this.worldX(position.x), offsetY: node.y - this.worldY(position.y) }
    } else {
      this.drag = { kind: 'pan', moved: false, startX: position.x, startY: position.y, camX: this.cam.x, camY: this.cam.y, hit }
    }
  }

  onPointerMove = event => {
    if (!this.bodies) return
    const position = this.pointerPosition(event)
    if (this.pointers.has(event.pointerId)) this.pointers.set(event.pointerId, position)
    if (this.pinch && this.pointers.size === 2) {
      const [a, b] = [...this.pointers.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      this.zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (distance / this.pinch.distance) * (this.pinch.k / this.cam.k))
      return
    }
    if (this.drag) {
      const dx = position.x - this.drag.startX
      const dy = position.y - this.drag.startY
      if (Math.hypot(dx, dy) > 3) this.drag.moved = true
      if (this.drag.kind === 'node' && this.drag.moved) {
        const node = this.drag.node
        node.x = this.worldX(position.x) + this.drag.offsetX
        node.y = this.worldY(position.y) + this.drag.offsetY
        node.vx = 0
        node.vy = 0
        node.pinned = true
        this.alpha = Math.max(this.alpha, 0.35)
        this.autoFit = false
        this.wake()
      } else if (this.drag.kind === 'pan' && this.drag.moved) {
        this.cam = { ...this.cam, x: this.drag.camX - dx / this.cam.k, y: this.drag.camY - dy / this.cam.k }
        this.camTo = null
        this.userMoved = true
        this.autoFit = false
        this.requestRender()
      }
      return
    }
    const hit = this.pick(position.x, position.y)
    if (!sameSelection(hit, this.hover)) {
      this.hover = hit
      this.hooks.onHover?.(hit)
      this.canvas.style.cursor = hit ? 'pointer' : 'default'
      this.requestRender()
    }
  }

  onPointerUp = event => {
    this.pointers.delete(event.pointerId)
    if (this.pointers.size < 2) this.pinch = null
    const drag = this.drag
    this.drag = null
    if (!drag || drag.moved) return
    if (drag.kind === 'node') this.hooks.onSelect?.({ type: 'node', id: drag.node.id })
    else this.hooks.onSelect?.(drag.hit)
  }

  onPointerLeave = () => {
    if (this.pointers.size) return
    if (this.hover) { this.hover = null; this.hooks.onHover?.(null); this.requestRender() }
  }

  onWheel = event => {
    event.preventDefault()
    const position = this.pointerPosition(event)
    this.zoomAt(position.x, position.y, Math.exp(-event.deltaY * 0.0012))
  }

  onDoubleClick = event => {
    const position = this.pointerPosition(event)
    if (!this.pick(position.x, position.y)) this.fit(true)
  }
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax
  const dy = by - ay
  const length = dx * dx + dy * dy
  const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t))
}

function GraphIcon({ name }) {
  const paths = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m16 16 4 4" /></>,
    plus: <path d="M12 5v14M5 12h14" />,
    minus: <path d="M5 12h14" />,
    fit: <><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></>,
    arrow: <path d="M7 17 17 7M7 7h10v10" />,
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function Chip({ node }) {
  return <span className={`graph-chip cls-${node.className}`}><i />{node.label}</span>
}

function Evidence({ item }) {
  const verified = VERIFIED_KINDS.has(item.kind)
  return <div className="graph-evidence">
    <div className="graph-evidence-head mono"><span>{item.kind}{item.field !== item.kind && ` · ${item.field}`}</span><span className={`graph-pill ${verified ? 'ok' : 'warn'}`}>{verified ? 'verified' : 'inferred'}</span></div>
    <p>{item.context.slice(0, item.start)}<mark>{item.context.slice(item.start, item.end)}</mark>{item.context.slice(item.end)}</p>
  </div>
}

function DrawerHead({ onClose }) {
  return <div className="graph-drawer-head"><span className="eyebrow">PROVENANCE</span><button type="button" className="agent-close" onClick={onClose} aria-label="Close provenance panel">×</button></div>
}

function SiblingList({ graph, byId, hub, excludeId, onSelectNode }) {
  const siblings = graph.edges.filter(edge => edge.source === hub.id || edge.target === hub.id).map(edge => byId.get(edge.source === hub.id ? edge.target : edge.source)).filter(node => node.className === 'project' && node.id !== excludeId)
  if (!siblings.length) return null
  return <div className="graph-sibling-row"><Chip node={hub} /><span className="graph-sibling-note">{siblings.length} shared</span>{siblings.map(node => <button type="button" key={node.id} onClick={() => onSelectNode(node)}>{node.label}</button>)}</div>
}

function NodeDrawer({ node, graph, byId, onClose, onSelectEdge, onSelectNode }) {
  const links = graph.edges.filter(edge => edge.source === node.id || edge.target === node.id).map(edge => ({ edge, other: byId.get(edge.source === node.id ? edge.target : edge.source) }))
  const hubs = node.className === 'project' ? links.filter(link => link.other.className !== 'project').map(link => link.other) : []
  return <>
    <DrawerHead onClose={onClose} />
    <div className="graph-chip-row"><Chip node={node} />{node.curated === 'star' && <span className="graph-pill">★ Star project</span>}{node.curated === 'featured' && <span className="graph-pill">Featured</span>}</div>
    <h3 className="graph-title">{node.label}</h3>
    {node.tag && <p className="graph-tag mono">{node.tag}</p>}
    {node.description && <p className="graph-desc">{node.description}</p>}
    {node.className === 'focus' && node.summary && <p className="graph-desc">{node.summary}</p>}
    {node.className === 'project' && <div className="graph-meta mono">
      <a href={node.href} target="_blank" rel="noreferrer">Open on GitHub <GraphIcon name="arrow" /></a>
      {node.language && <span>{node.language}</span>}
      <span>★ {node.stars}</span>
      <span>⑂ {node.forks}</span>
      {node.pushedAt && <span>pushed {relativeTime(node.pushedAt)}</span>}
    </div>}
    <h4 className="eyebrow graph-sub">Connected via ({links.length})</h4>
    {links.length ? <ul className="graph-edges">{links.map(({ edge, other }) => <li key={edge.id}>
      <button type="button" className="graph-edge" onClick={() => onSelectEdge(edge)} title="Show the evidence for this connection">
        <Chip node={other} />
        <span className="graph-rel mono">{edge.source === node.id ? '→' : '←'} {edge.relation === 'HAS_FOCUS' ? 'focus' : 'uses'}</span>
        <span className={`graph-pill ${edge.status === 'verified' ? 'ok' : 'warn'}`}>{edge.confidence.toFixed(2)}</span>
      </button>
    </li>)}</ul> : <p className="graph-empty">No grounded connections yet.</p>}
    {hubs.length > 0 && <h4 className="eyebrow graph-sub">Also connected through</h4>}
    {hubs.length > 0 && <div className="graph-siblings">{hubs.map(hub => <SiblingList key={hub.id} graph={graph} byId={byId} hub={hub} excludeId={node.id} onSelectNode={onSelectNode} />)}</div>}
  </>
}

function EdgeDrawer({ edge, graph, byId, onClose, onSelectNode }) {
  const source = byId.get(edge.source)
  const target = byId.get(edge.target)
  return <>
    <DrawerHead onClose={onClose} />
    <div className="graph-edge-head"><Chip node={source} /><span className="graph-rel mono">→ {edge.relation} →</span><Chip node={target} /></div>
    <dl className="graph-facts mono">
      <div><dt>status</dt><dd><span className={`graph-pill ${edge.status === 'verified' ? 'ok' : 'warn'}`}>{edge.status}</span></dd></div>
      <div><dt>confidence</dt><dd>{edge.confidence.toFixed(2)}</dd></div>
      <div><dt>source</dt><dd>{[...new Set(edge.evidence.map(item => item.source))].join(' · ')}</dd></div>
      {source.pushedAt && <div><dt>observed</dt><dd>last push {relativeTime(source.pushedAt)} · GitHub API</dd></div>}
    </dl>
    <h4 className="eyebrow graph-sub">Evidence ({edge.evidence.length})</h4>
    {edge.evidence.map((item, index) => <Evidence key={`${item.field}-${index}`} item={item} />)}
    {target.className !== 'project' && <h4 className="eyebrow graph-sub">Also connected through {target.label}</h4>}
    {target.className !== 'project' && <div className="graph-siblings"><SiblingList graph={graph} byId={byId} hub={target} excludeId={source.id} onSelectNode={onSelectNode} /></div>}
  </>
}

export default function ProjectGraph({ starProjects, featuredAreas, skills, repos, loading, error }) {
  const graph = useMemo(() => buildGraph({ starProjects, featuredAreas, skills, repos }), [starProjects, featuredAreas, skills, repos])
  const byId = useMemo(() => new Map(graph.nodes.map(node => [node.id, node])), [graph])
  const [layout, setLayout] = useState('force')
  const [edgeLabels, setEdgeLabels] = useState(false)
  const [hidden, setHidden] = useState(() => new Set())
  const [liveRepos, setLiveRepos] = useState(true)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(null)
  const [hovered, setHovered] = useState(null)
  const canvasRef = useRef(null)
  const searchRef = useRef(null)
  const engineRef = useRef(null)

  const isVisible = useCallback(node => !hidden.has(node.className) && (liveRepos || node.className !== 'project' || !!node.curated), [hidden, liveRepos])
  const visibleNodes = useMemo(() => graph.nodes.filter(isVisible), [graph, isVisible])
  const visibleEdges = useMemo(() => graph.edges.filter(edge => isVisible(byId.get(edge.source)) && isVisible(byId.get(edge.target))), [graph, byId, isVisible])
  const searchIds = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return null
    return visibleNodes.filter(node => node.label.toLowerCase().includes(term) || (node.key || '').toLowerCase().includes(term)).map(node => node.id)
  }, [query, visibleNodes])
  const live = error ? 'off' : loading ? 'checking' : 'live'
  const liveLabel = { checking: 'SYNC · GITHUB API', off: 'OFFLINE · CURATED ONLY', live: 'LIVE · GITHUB API' }[live]
  const curatedEdges = visibleEdges.filter(edge => edge.evidence.some(item => item.kind === 'curated')).length

  useEffect(() => {
    const engine = new GraphEngine(canvasRef.current, { onSelect: setSelected, onHover: setHovered })
    engineRef.current = engine
    return () => engine.destroy()
  }, [])

  useEffect(() => { engineRef.current?.setGraph(graph) }, [graph])
  useEffect(() => { engineRef.current?.setLayout(layout) }, [layout])
  useEffect(() => { engineRef.current?.setFilter(isVisible) }, [isVisible])
  useEffect(() => { engineRef.current?.setEdgeLabels(edgeLabels) }, [edgeLabels])
  useEffect(() => { engineRef.current?.setSearch(searchIds) }, [searchIds])
  useEffect(() => { engineRef.current?.select(selected) }, [selected])
  useEffect(() => {
    if (!selected) return
    const onKey = event => { if (event.key === 'Escape') setSelected(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected])

  const toggleClass = className => setHidden(current => {
    const next = new Set(current)
    if (next.has(className)) next.delete(className)
    else next.add(className)
    return next
  })

  const selectNode = node => { setSelected({ type: 'node', id: node.id }); engineRef.current?.centerOn(node.id) }
  const selectEdge = edge => setSelected({ type: 'edge', id: edge.id })
  const close = () => setSelected(null)

  const onKeyDown = event => {
    if (event.key === 'Escape') { close(); event.currentTarget.blur() }
    else if (event.key === '/') { event.preventDefault(); searchRef.current?.focus() }
    else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const list = [...visibleNodes].sort((a, b) => b.degree - a.degree)
      if (!list.length) return
      const index = selected?.type === 'node' ? list.findIndex(node => node.id === selected.id) : -1
      const next = (index + (event.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length
      selectNode(list[next])
    }
  }

  const onSearchKey = event => {
    if (event.key !== 'Enter' || !searchIds?.length) return
    const first = visibleNodes.find(node => node.id === searchIds[0])
    if (first) { selectNode(first); event.currentTarget.blur() }
  }

  const selectedNode = selected?.type === 'node' ? byId.get(selected.id) : null
  const selectedEdge = selected?.type === 'edge' ? graph.edges.find(edge => edge.id === selected.id) : null
  const hoveredNode = hovered?.type === 'node' ? byId.get(hovered.id) : null
  const hoveredEdge = hovered?.type === 'edge' ? graph.edges.find(edge => edge.id === hovered.id) : null
  const statusText = hoveredNode
    ? `${hoveredNode.label} · ${CLASS_LABEL[hoveredNode.className]} · ${hoveredNode.degree} connection${hoveredNode.degree === 1 ? '' : 's'} — click to open provenance`
    : hoveredEdge
      ? `${byId.get(hoveredEdge.source).label} → ${byId.get(hoveredEdge.target).label} — click to see the evidence`
      : `${visibleNodes.length} nodes · ${visibleEdges.length} connectors · hover to focus`

  return <section className="section-wrap section-block" id="graph">
    <div className="section-heading">
      <div><p className="eyebrow">PROJECT GRAPH</p><h2>How the work connects.</h2></div>
      <p className="section-note">Projects linked through the focus areas and languages they share. Every connector is grounded in a project tag or its GitHub description — open one to see the quote behind it.</p>
    </div>

    <div className="graph-shell">
      <header className="graph-topbar mono">
        <span className="graph-brand"><i />MB · EXPLORER</span>
        <nav className="graph-layouts" role="tablist" aria-label="Graph layout">{LAYOUTS.map(([id, label]) => <button type="button" key={id} role="tab" aria-selected={layout === id} className={layout === id ? 'active' : ''} onClick={() => setLayout(id)}>{label}</button>)}</nav>
        <button type="button" className="graph-toggle" aria-pressed={edgeLabels} onClick={() => setEdgeLabels(value => !value)}>Edge labels</button>
        <button type="button" className="graph-toggle" onClick={() => engineRef.current?.fit(true)}>Fit view</button>
        <span className={`graph-live status-${live}`}><span className="status-dot" />{liveLabel}</span>
        <span className="graph-stats">{visibleNodes.length} nodes · {visibleEdges.length} edges · {curatedEdges} curated</span>
      </header>

      <div className={selected ? 'graph-body has-drawer' : 'graph-body'}>
        <aside className="graph-side">
          <label className="graph-search"><span className="sr-only">Search the graph</span><GraphIcon name="search" /><input ref={searchRef} value={query} onChange={event => setQuery(event.target.value)} onKeyDown={onSearchKey} placeholder="Search the graph…  ( / )" autoComplete="off" spellCheck="false" /></label>
          <div className="graph-legend">
            <p className="eyebrow">COLOUR BY · CLASS</p>
            {CLASS_ORDER.map(className => {
              const count = graph.nodes.filter(node => node.className === className && (className !== 'project' || liveRepos || node.curated)).length
              return <label key={className} className={hidden.has(className) ? 'off' : ''}><input type="checkbox" checked={!hidden.has(className)} onChange={() => toggleClass(className)} /><i className={`cls-${className}`} /><b>{CLASS_LABEL[className]}</b><small className="mono">{count}</small></label>
            })}
            <label className={liveRepos ? '' : 'off'}><input type="checkbox" checked={liveRepos} onChange={() => setLiveRepos(value => !value)} /><i className="cls-live" /><b>Live repositories</b><small className="mono">{graph.stats.live}</small></label>
          </div>
          <p className="graph-help">Hover a node to focus its neighbourhood · click to pin it and open provenance · drag to move · scroll to zoom · double-click the background to fit.</p>
        </aside>

        <div className="graph-canvas-wrap" tabIndex={0} onKeyDown={onKeyDown} aria-label="Project graph. Use arrow keys to move between nodes, Escape to clear the selection and slash to search.">
          <canvas ref={canvasRef} role="img" aria-label={`Knowledge graph of ${visibleNodes.length} nodes and ${visibleEdges.length} connections between Mihir's projects, focus areas and languages.`} />
          <p className="graph-status mono" aria-live="polite">{statusText}</p>
          <div className="graph-zoom">
            <button type="button" onClick={() => engineRef.current?.zoomBy(1.25)} aria-label="Zoom in"><GraphIcon name="plus" /></button>
            <button type="button" onClick={() => engineRef.current?.zoomBy(0.8)} aria-label="Zoom out"><GraphIcon name="minus" /></button>
            <button type="button" onClick={() => engineRef.current?.fit(true)} aria-label="Fit graph to view"><GraphIcon name="fit" /></button>
          </div>
        </div>

        {selectedNode && <aside className="graph-drawer" role="dialog" aria-label="Provenance">
          <NodeDrawer node={selectedNode} graph={graph} byId={byId} onClose={close} onSelectEdge={selectEdge} onSelectNode={selectNode} />
        </aside>}
        {selectedEdge && <aside className="graph-drawer" role="dialog" aria-label="Edge provenance">
          <EdgeDrawer edge={selectedEdge} graph={graph} byId={byId} onClose={close} onSelectNode={selectNode} />
        </aside>}
      </div>
    </div>
  </section>
}
