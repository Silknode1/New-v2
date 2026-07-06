// Heat ramp + salience→visual mapping. The bonfire model: a card's salience IS
// its heat (0..1). Heat lives behind the text as glow — it never recolors the text.

export interface RGB {
  r: number
  g: number
  b: number
}

const hex = (h: string): RGB => ({
  r: parseInt(h.slice(1, 3), 16),
  g: parseInt(h.slice(3, 5), 16),
  b: parseInt(h.slice(5, 7), 16),
})

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerpRGB = (a: RGB, b: RGB, t: number): RGB => ({
  r: Math.round(lerp(a.r, b.r, t)),
  g: Math.round(lerp(a.g, b.g, t)),
  b: Math.round(lerp(a.b, b.b, t)),
})

export const rgbStr = (c: RGB, alpha = 1) =>
  alpha >= 1 ? `rgb(${c.r},${c.g},${c.b})` : `rgba(${c.r},${c.g},${c.b},${alpha})`

// Ramp stops for the glow color, ash → ember → flame → blaze.
// Tuned to read on a light canvas via saturation, and to glow on dark.
const RAMP_LIGHT: { at: number; c: RGB }[] = [
  { at: 0.0, c: hex('#C9C5BE') }, // ash
  { at: 0.35, c: hex('#E8672C') }, // ember
  { at: 0.65, c: hex('#F2892B') }, // flame
  { at: 1.0, c: hex('#F2A53D') }, // blaze
]

const RAMP_DARK: { at: number; c: RGB }[] = [
  { at: 0.0, c: hex('#3A3A42') },
  { at: 0.35, c: hex('#FF6A00') },
  { at: 0.65, c: hex('#FFA51F') },
  { at: 1.0, c: hex('#FFD23F') },
]

/** Interpolated glow color for a given heat (0..1) and theme. */
export function heatColor(heat: number, theme: 'light' | 'dark'): RGB {
  const ramp = theme === 'dark' ? RAMP_DARK : RAMP_LIGHT
  const h = Math.max(0, Math.min(1, heat))
  for (let i = 0; i < ramp.length - 1; i++) {
    const a = ramp[i]
    const b = ramp[i + 1]
    if (h >= a.at && h <= b.at) {
      const t = (h - a.at) / (b.at - a.at || 1)
      return lerpRGB(a.c, b.c, t)
    }
  }
  return ramp[ramp.length - 1].c
}

// --- Salience → visual mapping (all continuous, per the spec) ---

/** Card scale multiplier. sqrt-ish so mid-salience stays legible. */
export const salienceToScale = (s: number, min = 0.7, max = 1.32) =>
  min + (max - min) * Math.pow(clamp01(s), 0.6)

/** Card opacity: fades as topics pass but never fully vanishes until removed. */
export const salienceToOpacity = (s: number) => 0.28 + 0.72 * clamp01(s)

/** Three discrete weight steps — weight never animates continuously (it flickers). */
export function salienceToWeight(s: number): number {
  if (s >= 0.85) return 700
  if (s >= 0.6) return 600
  if (s >= 0.3) return 500
  return 420
}

/** Glow radius (px) and opacity for the CSS drop-shadow layer. */
export const glowRadius = (heat: number) => 4 + 26 * clamp01(heat)
export const glowOpacity = (heat: number) => 0.12 + 0.5 * clamp01(heat)

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
