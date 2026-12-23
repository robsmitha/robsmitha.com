<template>
    <!-- A field of points and links behind the home page hero. The larger points are the logos of the tools Rob builds
         with; pointing at one shows its name. The cursor lights up the links near it and sends pulses along them.
         Colors come from the theme, so it redraws when light/dark changes, and it stands still (no animation loop)
         when the device asks for reduced motion. The canvas is hidden from screen readers, which get the list as text. -->
    <canvas ref="canvas" class="synapse" aria-hidden="true"></canvas>
    <p class="d-sr-only">Tools I build with: {{ TOOLS.map(t => t.name).join(", ") }}.</p>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useTheme } from 'vuetify'

// The logos sit in two rows, one in the band the hero keeps clear above its content and one in the band below, so
// they never sit under the headline or the figures. x is a fraction of the hero's width; the rows zigzag a little.
// The files are Devicon's, from the same CDN the site has always loaded them from.
const TOOLS = [
    { name: 'C#', icon: 'csharp/csharp-original' },
    { name: '.NET', icon: 'dotnetcore/dotnetcore-original' },
    { name: 'SQL Server', icon: 'microsoftsqlserver/microsoftsqlserver-original' },
    { name: 'TypeScript', icon: 'typescript/typescript-original' },
    { name: 'Vue', icon: 'vuejs/vuejs-original' },
    { name: 'Vuetify', icon: 'vuetify/vuetify-original' },
    { name: 'React', icon: 'react/react-original' },
    { name: 'Vite', icon: 'vitejs/vitejs-original' },
    { name: 'Azure', icon: 'azure/azure-original' },
    { name: 'Azure DevOps', icon: 'azuredevops/azuredevops-original' },
    { name: 'GitHub Actions', icon: 'githubactions/githubactions-original' },
    { name: 'Docker', icon: 'docker/docker-original' },
    { name: 'HTML', icon: 'html5/html5-original' },
    { name: 'CSS', icon: 'css3/css3-original' },
]
const PER_ROW = 7
const TOP_Y = 52
const BOTTOM_Y = 56
const ZIG = 9
const DOTS = 100
const LINK = 140
const REACH = 180

// A logo node has i >= 0 (its place in TOOLS); a plain dot has i = -1. A logo's home is hx across and, for its row,
// a fixed distance from the top or the bottom (top), so the bands stay the same height however tall the hero is.
type Node = { hx: number, hy: number, top: boolean, x: number, y: number, vx: number, vy: number, r: number, ph: number, i: number, flash: number }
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
let colors = { line: '0,0,0', lit: '0,0,0', tile: '#fff', edge: '0,0,0', tag: '#000', tagText: '#fff' }
let resizeObserver: ResizeObserver | null = null
const motion = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null

const reduced = () => !!motion?.matches

function rgb (hex: string) {
    const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
    return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`
}

function readColors () {
    const c = theme.current.value.colors as Record<string, string>
    // Logos sit on a light tile in both modes, so the dark ones (GitHub Actions, the Vite and SQL Server outlines)
    // still show on the dark theme. The name tag is the page's text color on its background color.
    colors = { line: rgb(c.subtle), lit: rgb(c.primary), tile: c['inverse-ink'], edge: rgb(c['on-surface']), tag: c['on-background'], tagText: c.background }
}

const images = typeof Image === 'undefined'
    ? []
    : TOOLS.map(t => {
        const img = new Image()
        img.decoding = 'async'
        img.onload = () => draw()
        img.src = `https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/${t.icon}.svg`
        return img
    })

// Where a logo wants to be right now: its home, swayed a little over time so the rows feel alive
function home (n: Node, time = 0) {
    const zig = n.i % 2 ? ZIG : -ZIG
    const y = n.top ? TOP_Y + zig : h - BOTTOM_Y - zig
    return { x: n.hx * w + Math.sin(time * 0.0004 + n.ph) * 12, y: y + Math.cos(time * 0.00035 + n.ph) * 5 }
}

// Every logo on a wide hero; every other one on a narrow one, so the tiles don't crowd
const shown = (n: Node) => n.i >= 0 && (w >= 960 || n.i % 2 === 0)
const tileRadius = () => (w >= 600 ? 20 : 16)

// The same layout every visit: a small seeded generator instead of Math.random for where the dots start
function seed () {
    let a = 20161
    const rnd = () => {
        a |= 0; a = a + 0x6D2B79F5 | 0
        let t = Math.imul(a ^ a >>> 15, 1 | a)
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
        return ((t ^ t >>> 14) >>> 0) / 4294967296
    }
    nodes = TOOLS.map((_, i) => {
        const col = i % PER_ROW
        return { hx: (col + 0.6 + (i >= PER_ROW ? -0.1 : 0.1)) / (PER_ROW + 0.2), hy: 0, top: i < PER_ROW, x: 0, y: 0, vx: 0, vy: 0, r: 0, ph: rnd() * 6.28, i, flash: 0 }
    })
    for (let i = 0; i < DOTS; i++) {
        nodes.push({ hx: rnd(), hy: rnd(), top: false, x: 0, y: 0, vx: (rnd() - 0.5) * 0.3, vy: (rnd() - 0.5) * 0.3, r: 1.1 + rnd() * 1.3, ph: 0, i: -1, flash: 0 })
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
    const ow = w
    const oh = h
    w = cw
    h = ch
    for (const n of nodes) {
        if (n.i >= 0) {
            const at = home(n)
            n.x = at.x
            n.y = at.y
        } else if (!ow) {
            n.x = n.hx * cw
            n.y = n.hy * ch
        } else {
            n.x = n.x / ow * cw
            n.y = n.y / oh * ch
        }
    }
    draw()
}

// The nodes that take part right now: the dots and the logos shown at this width
const live = () => nodes.filter(n => n.i < 0 || shown(n))

function fire (a: Node, hops: number) {
    const near = live().filter(n => n !== a && Math.hypot(n.x - a.x, n.y - a.y) < LINK)
    if (!near.length) return
    pulses.push({ a, b: near[Math.floor(Math.random() * near.length)], t: 0, speed: 0.035 + Math.random() * 0.03, hops })
}

function step (time: number) {
    for (const n of nodes) {
        if (n.i >= 0) {
            // Logos sway around their home spot and spring back, so they never drift under the content
            const at = home(n, time)
            n.x += (at.x - n.x) * 0.04
            n.y += (at.y - n.y) * 0.04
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
            if (d < REACH && d > 34) {
                const k = n.i >= 0 ? 0.45 : 0.3
                n.x += dx / d * k
                n.y += dy / d * k
            }
        }
        n.flash *= 0.94
    }
    if (mouse.on && time - lastSpawn > 90 && pulses.length < 60) {
        lastSpawn = time
        const near = live().filter(n => Math.hypot(n.x - mouse.x, n.y - mouse.y) < 160)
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
    const all = live()

    for (let i = 0; i < all.length; i++) {
        const a = all[i]
        for (let j = i + 1; j < all.length; j++) {
            const b = all[j]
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
        for (const n of all) {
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

    const lightOf = (n: Node) => {
        const d = mouse.on ? Math.hypot(n.x - mouse.x, n.y - mouse.y) : Infinity
        return Math.max(n.flash, d < 200 ? 1 - d / 200 : 0)
    }

    for (const n of all) {
        if (n.i >= 0) continue
        const lit = lightOf(n)
        c.fillStyle = lit > 0.15 ? `rgba(${colors.lit},${0.4 + lit * 0.6})` : `rgba(${colors.line},0.4)`
        c.beginPath()
        c.arc(n.x, n.y, n.r + lit, 0, Math.PI * 2)
        c.fill()
    }

    // The logos go on top: a round tile with the logo in it. The one under the pointer grows and shows its name.
    let hover: Node | null = null
    let best = 46
    if (mouse.on) {
        for (const n of all) {
            if (n.i < 0) continue
            const d = Math.hypot(n.x - mouse.x, n.y - mouse.y)
            if (d < best) {
                best = d
                hover = n
            }
        }
    }
    const base = tileRadius()
    for (const n of all) {
        if (n.i < 0) continue
        const lit = lightOf(n)
        const on = lit > 0.2 || n === hover
        const r = base + lit * 3 + (n === hover ? 4 : 0)
        c.fillStyle = `rgba(${colors.lit},${0.06 + lit * 0.18})`
        c.beginPath()
        c.arc(n.x, n.y, r + 8, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = colors.tile
        c.beginPath()
        c.arc(n.x, n.y, r, 0, Math.PI * 2)
        c.fill()
        c.lineWidth = on ? 2 : 1
        c.strokeStyle = on ? `rgba(${colors.lit},0.9)` : `rgba(${colors.edge},0.12)`
        c.stroke()
        const img = images[n.i]
        const size = r * 1.15
        if (img?.complete && img.naturalWidth) c.drawImage(img, n.x - size / 2, n.y - size / 2, size, size)
    }

    if (hover) {
        const name = TOOLS[hover.i].name
        c.font = '700 13px "Plus Jakarta Sans", sans-serif'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        const tw = c.measureText(name).width + 20
        // Under a top logo, above a bottom one, and kept inside the hero
        const x = Math.min(Math.max(hover.x, tw / 2 + 4), w - tw / 2 - 4)
        const y = hover.top ? hover.y + 44 : hover.y - 44
        c.fillStyle = colors.tag
        c.beginPath()
        c.roundRect(x - tw / 2, y - 13, tw, 26, 13)
        c.fill()
        c.fillStyle = colors.tagText
        c.fillText(name, x, y + 1)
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
    // The name tag is drawn in Plus Jakarta Sans; draw again once it has loaded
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
