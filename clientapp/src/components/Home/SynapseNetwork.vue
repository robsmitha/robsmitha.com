<template>
    <!-- Decoration only: a field of points and links behind the home page hero. Labelled points are tools Rob builds
         with. The cursor lights up the links near it and sends pulses along them. Colors come from the theme, so it
         redraws when light/dark changes, and it stands still (no animation loop) when the device asks for reduced
         motion. -->
    <canvas ref="canvas" class="synapse" aria-hidden="true"></canvas>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTheme } from 'vuetify'

// Each label sits at a home spot, as a fraction of the hero's width and height. The hero keeps clear bands along
// its top and bottom for them, so they never sit under the headline or the figures.
const LABELS: [string, number, number][] = [
    ['C#', 0.10, 0.075], ['.NET', 0.24, 0.06], ['SQL Server', 0.40, 0.08], ['EF Core', 0.57, 0.06], ['Hangfire', 0.72, 0.075], ['Docker', 0.87, 0.06],
    ['TypeScript', 0.07, 0.92], ['Vue', 0.21, 0.94], ['Vuetify', 0.32, 0.915], ['React', 0.45, 0.94], ['Vite', 0.56, 0.915], ['Azure', 0.66, 0.94],
    ['Azure DevOps', 0.76, 0.915], ['GitHub Actions', 0.885, 0.94],
]
const DOTS = 100
const LINK = 140
const REACH = 180

type Node = { hx: number, hy: number, x: number, y: number, vx: number, vy: number, r: number, ph: number, label: string | null, i: number, flash: number }
type Pulse = { a: Node, b: Node, t: number, speed: number, hops: number }

const canvas = ref<HTMLCanvasElement>()
const theme = useTheme()

let ctx: CanvasRenderingContext2D | null = null
let nodes: Node[] = []
let pulses: Pulse[] = []
let w = 0
let h = 0
let raf = 0
let lastSpawn = 0
const mouse = { x: 0, y: 0, on: false }
let colors = { line: '0,0,0', lit: '0,0,0', label: '#000', labelLit: '#000', dot: '#000' }
let resizeObserver: ResizeObserver | null = null
const motion = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

const reduced = () => !!motion?.matches

function rgb (hex: string) {
    const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`
}

function readColors () {
    const c = theme.current.value.colors as Record<string, string>
    colors = { line: rgb(c.subtle), lit: rgb(c.primary), label: c.muted, labelLit: c.primary, dot: c.subtle }
}

// The same layout every visit: a small seeded generator instead of Math.random for where the dots start
function seed () {
    let a = 20161
    const rnd = () => {
        a |= 0; a = a + 0x6D2B79F5 | 0
        let t = Math.imul(a ^ a >>> 15, 1 | a)
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
        return ((t ^ t >>> 14) >>> 0) / 4294967296
    }
    nodes = LABELS.map(([label, hx, hy], i) => ({ hx, hy, x: 0, y: 0, vx: 0, vy: 0, r: 3.6, ph: rnd() * 6.28, label, i, flash: 0 }))
    for (let i = 0; i < DOTS; i++) {
        nodes.push({ hx: rnd(), hy: rnd(), x: 0, y: 0, vx: (rnd() - 0.5) * 0.3, vy: (rnd() - 0.5) * 0.3, r: 1.1 + rnd() * 1.3, ph: 0, label: null, i: -1, flash: 0 })
    }
}

function resize () {
    const el = canvas.value
    if (!el) return
    const cw = el.clientWidth
    const ch = el.clientHeight
    if (!cw || !ch) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    el.width = Math.round(cw * dpr)
    el.height = Math.round(ch * dpr)
    ctx = el.getContext('2d')
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    const first = !w
    for (const n of nodes) {
        if (n.label || first) {
            n.x = n.hx * cw
            n.y = n.hy * ch
        } else {
            n.x = n.x / w * cw
            n.y = n.y / h * ch
        }
    }
    w = cw
    h = ch
    draw()
}

function fire (a: Node, hops: number) {
    const near = nodes.filter(n => n !== a && Math.hypot(n.x - a.x, n.y - a.y) < LINK)
    if (!near.length) return
    pulses.push({ a, b: near[Math.floor(Math.random() * near.length)], t: 0, speed: 0.035 + Math.random() * 0.03, hops })
}

function step (time: number) {
    for (const n of nodes) {
        if (n.label) {
            // Labels sway around their home spot and spring back, so they never drift under the content
            const tx = n.hx * w + Math.sin(time * 0.0004 + n.ph) * 14
            const ty = n.hy * h + Math.cos(time * 0.00035 + n.ph) * 6
            n.x += (tx - n.x) * 0.04
            n.y += (ty - n.y) * 0.04
        } else {
            n.x += n.vx
            n.y += n.vy
            if (n.x < 0 || n.x > w) n.vx *= -1
            if (n.y < 0 || n.y > h) n.vy *= -1
        }
        if (mouse.on) {
            const dx = mouse.x - n.x
            const dy = mouse.y - n.y
            const d = Math.hypot(dx, dy)
            if (d < REACH && d > 30) {
                const k = n.label ? 0.5 : 0.3
                n.x += dx / d * k
                n.y += dy / d * k
            }
        }
        n.flash *= 0.94
    }
    if (mouse.on && time - lastSpawn > 90 && pulses.length < 60) {
        lastSpawn = time
        const near = nodes.filter(n => Math.hypot(n.x - mouse.x, n.y - mouse.y) < 160)
        if (near.length) fire(near[Math.floor(Math.random() * near.length)], 3)
    }
    for (const p of pulses) p.t += p.speed
    const arrived = pulses.filter(p => p.t >= 1)
    pulses = pulses.filter(p => p.t < 1)
    for (const p of arrived) {
        p.b.flash = 1
        if (p.hops > 0 && Math.random() < 0.7) fire(p.b, p.hops - 1)
    }
}

function draw () {
    if (!ctx || !w) return
    const c = ctx
    c.clearRect(0, 0, w, h)

    for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]
        for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j]
            const dx = a.x - b.x
            const dy = a.y - b.y
            if (Math.abs(dx) > LINK || Math.abs(dy) > LINK) continue
            const d = Math.hypot(dx, dy)
            if (d > LINK) continue
            const near = mouse.on ? Math.max(0, 1 - Math.hypot((a.x + b.x) / 2 - mouse.x, (a.y + b.y) / 2 - mouse.y) / 220) : 0
            const alpha = (1 - d / LINK) * (0.16 + near * 0.55)
            c.strokeStyle = `rgba(${near > 0.05 ? colors.lit : colors.line},${alpha})`
            c.lineWidth = 0.8 + near
            c.beginPath()
            c.moveTo(a.x, a.y)
            c.lineTo(b.x, b.y)
            c.stroke()
        }
    }

    if (mouse.on) {
        for (const n of nodes) {
            const d = Math.hypot(n.x - mouse.x, n.y - mouse.y)
            if (d >= REACH) continue
            c.strokeStyle = `rgba(${colors.lit},${(1 - d / REACH) * 0.5})`
            c.lineWidth = 1
            c.beginPath()
            c.moveTo(mouse.x, mouse.y)
            c.lineTo(n.x, n.y)
            c.stroke()
        }
        const g = c.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 24)
        g.addColorStop(0, `rgba(${colors.lit},0.45)`)
        g.addColorStop(1, `rgba(${colors.lit},0)`)
        c.fillStyle = g
        c.beginPath()
        c.arc(mouse.x, mouse.y, 24, 0, Math.PI * 2)
        c.fill()
    }

    for (const p of pulses) {
        const x = p.a.x + (p.b.x - p.a.x) * p.t
        const y = p.a.y + (p.b.y - p.a.y) * p.t
        const g = c.createRadialGradient(x, y, 0, x, y, 8)
        g.addColorStop(0, `rgba(${colors.lit},1)`)
        g.addColorStop(0.4, `rgba(${colors.lit},0.5)`)
        g.addColorStop(1, `rgba(${colors.lit},0)`)
        c.fillStyle = g
        c.beginPath()
        c.arc(x, y, 8, 0, Math.PI * 2)
        c.fill()
    }

    // Every label on a wide hero; every other one on a narrow one, so they don't run into each other
    const allLabels = w >= 960
    c.textBaseline = 'middle'
    c.font = '600 13px "Plus Jakarta Sans", sans-serif'
    for (const n of nodes) {
        const d = mouse.on ? Math.hypot(n.x - mouse.x, n.y - mouse.y) : Infinity
        const lit = Math.max(n.flash, d < 200 ? 1 - d / 200 : 0)
        if (n.label) {
            if (!allLabels && n.i % 2) continue
            c.fillStyle = `rgba(${colors.lit},${0.08 + lit * 0.16})`
            c.beginPath()
            c.arc(n.x, n.y, 10 + lit * 7, 0, Math.PI * 2)
            c.fill()
            c.fillStyle = lit > 0.2 ? colors.labelLit : colors.dot
            c.beginPath()
            c.arc(n.x, n.y, n.r + lit * 1.5, 0, Math.PI * 2)
            c.fill()
            c.fillStyle = lit > 0.2 ? colors.labelLit : colors.label
            c.fillText(n.label, n.x + 13, n.y)
        } else {
            c.fillStyle = lit > 0.15 ? `rgba(${colors.lit},${0.4 + lit * 0.6})` : `rgba(${colors.line},0.4)`
            c.beginPath()
            c.arc(n.x, n.y, n.r + lit, 0, Math.PI * 2)
            c.fill()
        }
    }
}

function start () {
    cancelAnimationFrame(raf)
    if (reduced()) {
        pulses = []
        draw()
        return
    }
    const loop = (time: number) => {
        step(time)
        draw()
        raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
}

// The hero passes its own pointer events here, so the text and buttons above the canvas stay clickable
function move (e: PointerEvent) {
    const el = canvas.value
    if (!el || e.pointerType === 'touch') return
    const r = el.getBoundingClientRect()
    mouse.x = e.clientX - r.left
    mouse.y = e.clientY - r.top
    mouse.on = true
    if (reduced()) draw()
}

function leave () {
    mouse.on = false
    if (reduced()) draw()
}

defineExpose({ move, leave })

watch(() => theme.current.value.colors, () => {
    readColors()
    draw()
})

onMounted(() => {
    readColors()
    seed()
    resize()
    if (window.ResizeObserver && canvas.value) {
        resizeObserver = new ResizeObserver(resize)
        resizeObserver.observe(canvas.value)
    }
    motion?.addEventListener('change', start)
    // The labels are drawn in Plus Jakarta Sans; draw again once it has loaded
    document.fonts?.ready.then(() => draw())
    start()
})

onBeforeUnmount(() => {
    cancelAnimationFrame(raf)
    resizeObserver?.disconnect()
    motion?.removeEventListener('change', start)
})
</script>

<style scoped>
.synapse {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
}
</style>
