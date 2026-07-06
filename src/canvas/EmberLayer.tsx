import { useEffect, useRef } from 'react'
import { useStore } from '../state/store'
import { heatColor } from '../shared/heat'

interface Source {
  x: number
  y: number
  heat: number
  r: number
}

interface Ember {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  heat: number
}

const MAX_EMBERS = 220

/** One shared Canvas2D overlay for the whole scene — embers rise from hot cards,
 *  intensity scales with heat. RAF pauses when nothing is hot. */
export function EmberLayer({
  width,
  height,
  sources,
}: {
  width: number
  height: number
  sources: Source[]
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const embersRef = useRef<Ember[]>([])
  const sourcesRef = useRef<Source[]>(sources)
  const theme = useStore((s) => s.theme)
  const themeRef = useRef(theme)
  sourcesRef.current = sources
  themeRef.current = theme

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = width * dpr
    canvas.height = height * dpr
    ctx.scale(dpr, dpr)

    let raf = 0
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const step = () => {
      ctx.clearRect(0, 0, width, height)
      const embers = embersRef.current
      const srcs = sourcesRef.current
      const dark = themeRef.current === 'dark'

      // spawn
      if (!reduced) {
        for (const s of srcs) {
          const rate = Math.max(0, (s.heat - 0.35) / 0.65) // 0..1
          if (Math.random() < rate * 0.9 && embers.length < MAX_EMBERS) {
            const a = Math.random() * Math.PI * 2
            const rr = Math.random() * s.r * 0.5
            embers.push({
              x: s.x + Math.cos(a) * rr,
              y: s.y + Math.sin(a) * rr * 0.6,
              vx: (Math.random() - 0.5) * 0.4,
              vy: -0.4 - Math.random() * 0.9 - s.heat * 0.6,
              life: 0,
              maxLife: 60 + Math.random() * 60,
              size: 0.8 + Math.random() * 1.8 * s.heat,
              heat: s.heat,
            })
          }
        }
      }

      // update + draw
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over'
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i]
        e.life++
        e.x += e.vx
        e.y += e.vy
        e.vy *= 0.99
        e.vx += (Math.random() - 0.5) * 0.06
        const t = e.life / e.maxLife
        if (t >= 1) {
          embers.splice(i, 1)
          continue
        }
        const c = heatColor(e.heat, dark ? 'dark' : 'light')
        const alpha = (1 - t) * (dark ? 0.8 : 0.5)
        ctx.beginPath()
        ctx.fillStyle = `rgba(${c.r},${c.g},${c.b},${alpha})`
        ctx.arc(e.x, e.y, e.size * (1 - t * 0.4), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'

      if (embers.length > 0 || srcs.some((s) => s.heat > 0.35)) {
        raf = requestAnimationFrame(step)
      } else {
        raf = requestAnimationFrame(step) // keep a slow heartbeat so new heat restarts
      }
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [width, height])

  return <canvas ref={canvasRef} className="cc-embers" style={{ width, height }} />
}
