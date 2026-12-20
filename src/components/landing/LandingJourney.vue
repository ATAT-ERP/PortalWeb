<template>
  <svg
    v-if="geometry"
    class="landing-journey"
    :viewBox="`0 0 ${geometry.width} ${geometry.height}`"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <g class="landing-journey-track">
      <path v-if="geometry.track" :d="geometry.track" />
      <path
        v-for="segment in geometry.dashed"
        :key="segment.index"
        class="landing-journey-dashed"
        :d="segment.path"
      />
    </g>
    <template v-for="(segment, i) in geometry.segments" :key="i">
      <mask
        v-if="segment.dashed"
        :id="`${maskId}-${i}`"
        class="landing-journey-mask"
        maskUnits="userSpaceOnUse"
        x="0"
        y="0"
        :width="geometry.width"
        :height="geometry.height"
      >
        <path
          class="landing-journey-progress"
          :d="segment.path"
          pathLength="1"
          stroke-dasharray="1"
          :style="{ strokeDashoffset: 1 - segmentProgress(segment) }"
        />
      </mask>
      <path
        v-if="segment.dashed"
        class="landing-journey-dashed"
        :d="segment.path"
        :mask="`url(#${maskId}-${i})`"
      />
      <path
        v-else
        class="landing-journey-progress"
        :d="segment.path"
        pathLength="1"
        stroke-dasharray="1"
        :style="{ strokeDashoffset: 1 - segmentProgress(segment) }"
      />
    </template>
    <circle
      v-for="(point, i) in geometry.markers"
      :key="i"
      :cx="point.x"
      :cy="point.y"
    />
  </svg>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'

const props = defineProps({
  container: { type: HTMLElement, default: null },
  stops: { type: Array, required: true }
})

const defaults = { style: 'rounded', curvature: 28, offset: 48, dashed: false }
const maskId = `journey-${useId()}`
const geometry = shallowRef(null)
const progress = ref(0)
let observed = new Set()
let resizeObserver
let motion
let geometryFrame = 0
let scrollFrame = 0

function connector(from, to, corridor, options) {
  const { style, curvature, offset } = options
  const { top, bottom, width, inset, boxes } = corridor
  const gap = bottom - top
  const dx = to.x - from.x
  const start = `M ${from.x} ${from.y}`
  const direct = `${start} L ${to.x} ${to.y}`

  if (style === 'offset' && gap >= 8) {
    const shift = Math.max(-gap, Math.min(gap, offset))
    const x = Math.max(inset, Math.min(width - inset, (from.x + to.x) / 2 + shift))
    return `${start} V ${top + gap / 4} H ${x} V ${bottom - gap / 4} H ${to.x} V ${to.y}`
  }

  if (Math.abs(dx) < 1) return direct

  if (style === 'straight') {
    const blocked = boxes.some(box => {
      const entry = Math.max(from.y, box.top)
      const exit = Math.min(to.y, box.bottom)
      if (entry >= exit) return false
      const x1 = from.x + dx * (entry - from.y) / (to.y - from.y)
      const x2 = from.x + dx * (exit - from.y) / (to.y - from.y)
      return Math.min(x1, x2) < box.right + inset && Math.max(x1, x2) > box.left - inset
    })
    if (!blocked) return direct
  }

  if (style === 'angular' && gap >= 8) {
    return `${start} V ${top + gap / 4} L ${to.x} ${bottom - gap / 4} V ${to.y}`
  }

  if (style === 'curve' && gap >= 8 && curvature > 0) {
    const handle = Math.min(curvature, gap / 2, Math.abs(dx))
    return `${start} V ${top} C ${from.x} ${top + handle} ${to.x} ${bottom - handle} ${to.x} ${bottom} V ${to.y}`
  }

  const bendY = (top + bottom) / 2
  const radius = style === 'step' ? 0 : Math.min(Math.max(0, curvature), Math.abs(dx) / 2, gap / 2)
  if (radius === 0) return `${start} V ${bendY} H ${to.x} V ${to.y}`
  const turn = Math.sign(dx) * radius
  return `${start} V ${bendY - radius} Q ${from.x} ${bendY} ${from.x + turn} ${bendY} H ${to.x - turn} Q ${to.x} ${bendY} ${to.x} ${bendY + radius} V ${to.y}`
}

// Rounded orthogonal routes also support horizontal and upward-facing stops.
function roundedRoute(points, curvature) {
  let path = `M ${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length - 1; i++) {
    const before = points[i - 1]
    const corner = points[i]
    const after = points[i + 1]
    const incoming = Math.hypot(corner.x - before.x, corner.y - before.y)
    const outgoing = Math.hypot(after.x - corner.x, after.y - corner.y)
    const radius = Math.min(curvature, incoming / 2, outgoing / 2)
    if (!radius) continue
    const start = { x: corner.x + (before.x - corner.x) * radius / incoming, y: corner.y + (before.y - corner.y) * radius / incoming }
    const end = { x: corner.x + (after.x - corner.x) * radius / outgoing, y: corner.y + (after.y - corner.y) * radius / outgoing }
    path += ` L ${start.x} ${start.y} Q ${corner.x} ${corner.y} ${end.x} ${end.y}`
  }
  const last = points.at(-1)
  return `${path} L ${last.x} ${last.y}`
}

function calculateGeometry() {
  geometryFrame = 0
  const container = props.container
  const groups = props.stops.flatMap(stop => {
    const { target, ...options } = stop && Object.hasOwn(stop, 'target') ? stop : { target: stop }
    const elements = [target].flat().map(value => value?.$el ?? value).filter(Boolean)
    return elements.length ? [{ elements, options: { ...defaults, ...options } }] : []
  })
  const targets = new Set(container ? [container, ...groups.flatMap(group => group.elements), ...groups.map(group => group.options.avoid).filter(Boolean)] : [])
  for (const target of observed) {
    if (!targets.has(target)) resizeObserver.unobserve(target)
  }
  for (const target of targets) {
    if (!observed.has(target)) resizeObserver.observe(target)
  }
  observed = targets

  if (!container) {
    geometry.value = null
    return
  }

  const bounds = container.getBoundingClientRect()
  const css = getComputedStyle(container)
  const markerRadius = parseFloat(css.getPropertyValue('--journey-marker-radius'))
  const inset = parseFloat(css.getPropertyValue('--journey-stroke-width')) / 2
  const rows = groups.flatMap(({ elements, options }) => {
    const boxes = elements.map(element => {
      const rect = element.getBoundingClientRect()
      const transform = getComputedStyle(options.feature || options.benefit ? element.parentElement : element).transform
      // Reveal and hover translations do not change the layout corridors.
      const shift = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42
      const left = rect.left - bounds.left
      const top = rect.top - bounds.top - shift
      const article = options.feature || options.benefit ? element.parentElement.getBoundingClientRect() : null
      return { left, right: left + rect.width, top, bottom: top + rect.height,
        contentBottom: article ? article.bottom - bounds.top - shift : top + rect.height }
    }).filter(box => box.right > box.left && box.bottom > box.top)
      .sort((a, b) => a.top - b.top || a.left - b.left)

    const groupRows = []
    for (const box of boxes) {
      const row = groupRows.at(-1)
      if (row?.every(item =>
        box.top < item.bottom && (box.left >= item.right || box.right <= item.left)
      )) {
        row.push(box)
      } else {
        groupRows.push([box])
      }
    }
    return groupRows.map(boxes => ({ boxes, options }))
  })

  const segments = []
  for (let i = 1; i < rows.length; i++) {
    const previousRow = rows[i - 1]
    const previous = previousRow.boxes
    const { boxes: next, options } = rows[i]

    // Benefit icons share a vertical axis; their text sits outside the route.
    if (options.benefit || options.fromBenefit) {
      const a = previous[0]
      const b = next[0]
      const ax = (a.left + a.right) / 2
      const bx = (b.left + b.right) / 2
      let from
      let to
      let path
      if (previousRow.options.feature) {
        from = { x: a.left, y: (a.top + a.bottom) / 2 }
        to = { x: bx, y: b.top }
        // The outgoing lane follows the measured axis of the benefit icons.
        path = roundedRoute([from, { x: bx, y: from.y }, to], options.curvature)
      } else {
        from = { x: ax, y: a.bottom }
        to = { x: bx, y: b.top }
        const corridor = { top: options.fromBenefit ? a.contentBottom : from.y,
          bottom: to.y, width: bounds.width, inset, boxes: [...previous, ...next] }
        path = connector(from, to, corridor, options)
      }
      segments.push({ from, to, path, dashed: options.dashed, index: segments.length })
      continue
    }

    // Feature stops use icon edges: horizontal on a row and a clear side lane
    // between rows. `avoid` identifies the heading above the first icon.
    if (options.feature || options.fromFeature) {
      const a = previous[0]
      const b = next[0]
      const ac = { x: (a.left + a.right) / 2, y: (a.top + a.bottom) / 2 }
      const bc = { x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 }
      let points
      if (!previousRow.options.feature) {
        const heading = options.avoid.getBoundingClientRect()
        const bendY = (a.bottom + markerRadius + heading.top - bounds.top) / 2
        points = [{ x: ac.x, y: a.bottom + markerRadius }, { x: ac.x, y: bendY },
          { x: inset, y: bendY }, { x: inset, y: bc.y }, { x: b.left, y: bc.y }]
      } else if (options.fromFeature) {
        const bendY = (a.contentBottom + b.top) / 2
        points = [{ x: a.left, y: ac.y }, { x: inset, y: ac.y },
          { x: inset, y: bendY }, { x: bc.x, y: bendY }, { x: bc.x, y: b.top }]
      } else if (Math.abs(ac.y - bc.y) < 1) {
        const direction = Math.sign(bc.x - ac.x)
        points = [{ x: direction > 0 ? a.right : a.left, y: ac.y },
          { x: direction > 0 ? b.left : b.right, y: bc.y }]
      } else {
        const rightward = bc.x < ac.x && Math.abs(bc.x - ac.x) > 1
        const lane = rightward ? bounds.width - inset : inset
        points = [{ x: rightward ? a.right : a.left, y: ac.y }, { x: lane, y: ac.y },
          { x: lane, y: bc.y }, { x: rightward ? b.right : b.left, y: bc.y }]
      }
      const path = roundedRoute(points, options.curvature)
      segments.push({ from: points[0], to: points.at(-1), path, dashed: options.dashed, index: segments.length })
      continue
    }

    const sources = previous.map(box => ({
      x: (box.left + box.right) / 2,
      y: box.bottom + (i === 1 && previous.length === 1 ? markerRadius : 0)
    }))
    const destinations = next.map(box => ({ x: (box.left + box.right) / 2, y: box.top }))
    const top = Math.max(...sources.map(point => point.y))
    const bottom = Math.min(...destinations.map(point => point.y))
    if (top >= bottom) continue

    function addSegment(from, to, top, bottom) {
      const corridor = { top, bottom, width: bounds.width, inset, boxes: [...previous, ...next] }
      const path = connector(from, to, corridor, options)
      segments.push({ from, to, path, dashed: options.dashed, index: segments.length })
    }

    if (sources.length > 1 && destinations.length > 1) {
      // A junction links consecutive rows of cards without crossing separate branches.
      const xs = [...sources, ...destinations].map(point => point.x)
      const junction = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (top + bottom) / 2 }
      for (const source of sources) addSegment(source, junction, top, junction.y)
      for (const destination of destinations) addSegment(junction, destination, junction.y, bottom)
    } else {
      for (const source of sources) {
        for (const destination of destinations) addSegment(source, destination, top, bottom)
      }
    }
  }

  if (!segments.length) {
    geometry.value = null
    return
  }

  const first = segments[0].from
  const last = segments.at(-1).to
  geometry.value = {
    width: bounds.width,
    height: bounds.height,
    segments,
    track: segments.filter(segment => !segment.dashed).map(segment => segment.path).join(' '),
    dashed: segments.filter(segment => segment.dashed),
    markers: [first, last],
    start: Math.min(...segments.map(segment => segment.from.y)),
    end: Math.max(...segments.map(segment => segment.to.y))
  }
  scheduleProgress()
}

function segmentProgress({ from, to }) {
  const { start, end } = geometry.value
  const y = start + progress.value * (end - start)
  if (Math.abs(to.y - from.y) < 1) return y >= from.y ? 1 : 0
  return Math.max(0, Math.min(1, (y - from.y) / (to.y - from.y)))
}

function scheduleGeometry() {
  if (!geometryFrame) geometryFrame = requestAnimationFrame(calculateGeometry)
}

function updateProgress() {
  scrollFrame = 0
  if (!props.container || motion.matches) {
    progress.value = 1
    return
  }
  const rect = props.container.getBoundingClientRect()
  const distance = Math.max(1, rect.height - window.innerHeight * 0.55)
  const linear = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / distance))
  progress.value = linear ** 1.35
}

function scheduleProgress() {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(updateProgress)
}

watch(() => [props.container, props.stops], scheduleGeometry, { flush: 'post' })

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  resizeObserver = new ResizeObserver(scheduleGeometry)
  window.addEventListener('resize', scheduleGeometry)
  window.addEventListener('scroll', scheduleProgress, { passive: true })
  motion.addEventListener('change', scheduleProgress)
  scheduleGeometry()
})

onBeforeUnmount(() => {
  cancelAnimationFrame(geometryFrame)
  cancelAnimationFrame(scrollFrame)
  resizeObserver.disconnect()
  window.removeEventListener('resize', scheduleGeometry)
  window.removeEventListener('scroll', scheduleProgress)
  motion.removeEventListener('change', scheduleProgress)
})
</script>
