export interface SwatchStyle {
  background: string
  ringColor: string
  borderColor: string
  isLight: boolean
  label: string
}

const SWATCH_MAP: { match: string; bg: string; ring: string; light?: boolean }[] = [
  { match: 'navy-red pattern', bg: 'linear-gradient(135deg, #1b2a6b 52%, #d7263d 52%)', ring: '#1b2a6b' },
  { match: 'navy-red', bg: 'linear-gradient(135deg, #1b2a6b 58%, #d7263d 58%)', ring: '#1b2a6b' },
  { match: 'multicolor', bg: 'conic-gradient(#1b2a6b, #d7263d, #f4a6b8, #2453b5, #f4f1ea, #1b2a6b)', ring: '#1b2a6b' },
  { match: 'cream/white with red-navy', bg: 'linear-gradient(135deg, #f4f1ea 62%, #1b2a6b 62%, #1b2a6b 81%, #d7263d 81%)', ring: '#1b2a6b', light: true },
  { match: 'cream/white with navy and royal blue', bg: 'linear-gradient(135deg, #f4f1ea 56%, #1b2a6b 56%, #1b2a6b 78%, #2453b5 78%)', ring: '#1b2a6b', light: true },
  { match: 'forest green', bg: '#1f513b', ring: '#1f513b' },
  { match: 'dark green', bg: '#164234', ring: '#164234' },
  { match: 'royal blue', bg: '#2453b5', ring: '#2453b5' },
  { match: 'navy blue', bg: '#1b2a6b', ring: '#1b2a6b' },
  { match: 'midnight navy', bg: '#101b4b', ring: '#101b4b' },
  { match: 'navy', bg: '#1b2a6b', ring: '#1b2a6b' },
  { match: 'lavender', bg: '#c3b4df', ring: '#7e66a8', light: true },
  { match: 'maroon', bg: '#7a1f32', ring: '#7a1f32' },
  { match: 'pink', bg: '#f1a7b8', ring: '#c95c78', light: true },
  { match: 'red', bg: '#d7263d', ring: '#d7263d' },
  { match: 'cream', bg: '#f4f1ea', ring: '#1b2a6b', light: true },
  { match: 'ivory', bg: '#f5f0e6', ring: '#1b2a6b', light: true },
  { match: 'stone', bg: '#d9d3c7', ring: '#6f6a60', light: true },
  { match: 'white', bg: '#ffffff', ring: '#1b2a6b', light: true },
]

export function getSwatchStyle(colorName: string): SwatchStyle {
  const normalized = colorName.trim().toLowerCase()
  const hit = SWATCH_MAP.find((entry) => normalized.includes(entry.match))
  if (hit) {
    return {
      background: hit.bg,
      ringColor: hit.ring,
      borderColor: hit.light ? '#cfd2de' : 'rgba(16, 27, 75, 0.14)',
      isLight: Boolean(hit.light),
      label: colorName,
    }
  }
  return {
    background: '#1b2a6b',
    ringColor: '#1b2a6b',
    borderColor: 'rgba(16, 27, 75, 0.14)',
    isLight: false,
    label: colorName,
  }
}

export function getShortColorLabel(colorName: string): string {
  const lower = colorName.toLowerCase()
  if (lower.includes('cream/white with red-navy')) return 'Cream / Red-Navy'
  if (lower.includes('cream/white with navy and royal')) return 'Cream / Navy-Blue'
  if (lower.includes('navy pu emblem')) return 'Navy Emblem'
  if (lower.includes('red pu emblem')) return 'Red Emblem'
  if (lower.includes('white crest')) return 'White Crest'
  if (lower.includes('navy-red pattern')) return 'Navy-Red'
  if (lower.includes('multicolor')) return 'Multicolor'
  if (lower.includes('navy-red accents')) return 'Navy-Red'
  return colorName
}

export function isVariablePriceProduct(product: { price: number; slug?: string }): boolean {
  return product.price <= 0 || product.slug === 'textbooks-and-study-materials'
}
