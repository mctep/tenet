import { defineSemanticTokens } from '@chakra-ui/react'

/** `_light`, not `base`: Chakra's defaults are set under `_light`, and would win over `base` in the light theme. */
type Mode = { _light: string; _dark: string }
const m = (light: string, dark: string): { value: Mode } => ({ value: { _light: light, _dark: dark } })

/** Standard Chakra palette contract so `colorPalette="<name>"` works on built-in components. */
function palette(name: string, light: { solid: string; fg: string }, dark: { solid: string; fg: string }) {
  return {
    solid: m(`{colors.${name}.${light.solid}}`, `{colors.${name}.${dark.solid}}`),
    contrast: m('white', `{colors.${name}.950}`),
    fg: m(`{colors.${name}.${light.fg}}`, `{colors.${name}.${dark.fg}}`),
    muted: m(`{colors.${name}.100}`, `{colors.${name}.900}`),
    subtle: m(`{colors.${name}.50}`, `{colors.${name}.950}`),
    emphasized: m(`{colors.${name}.200}`, `{colors.${name}.800}`),
    focusRing: m(`{colors.${name}.500}`, `{colors.${name}.400}`),
  }
}

function alias(target: string) {
  const keys = ['solid', 'contrast', 'fg', 'muted', 'subtle', 'emphasized', 'focusRing'] as const
  return Object.fromEntries(keys.map((k) => [k, { value: `{colors.${target}.${k}}` }]))
}

export const semanticColors = defineSemanticTokens.colors({
  brand: palette('brand', { solid: '600', fg: '700' }, { solid: '300', fg: '300' }),
  ember: palette('ember', { solid: '500', fg: '600' }, { solid: '400', fg: '400' }),

  // ── Requirement check and source → palette (use with colorPalette, see domain/labels.ts) ──
  verified: alias('brand'),
  drift: alias('ember'),
  conflict: alias('red'),
  untested: alias('yellow'),
  /** Inferred by an agent, not confirmed by a person. */
  inferred: alias('purple'),
  // ── Diffs ──
  added: alias('brand'),
  removed: alias('red'),
  modified: alias('blue'),

  bg: {
    DEFAULT: m('{colors.ink.50}', '{colors.night.500}'),
    panel: m('white', '{colors.night.400}'),
    subtle: m('{colors.ink.50}', '{colors.night.300}'),
    muted: m('{colors.ink.100}', '{colors.night.200}'),
    emphasized: m('{colors.ink.200}', '{colors.night.100}'),
    selected: m('{colors.brand.50}', 'rgba(119, 255, 155, 0.08)'),
    code: m('{colors.ink.50}', '#050706'),
  },
  fg: {
    DEFAULT: m('{colors.ink.900}', '#CBD1CD'),
    muted: m('{colors.ink.600}', '#98A49C'),
    subtle: m('{colors.ink.500}', '#6F7D74'),
  },
  border: {
    DEFAULT: m('#B9C1BB', 'rgba(237, 255, 242, 0.22)'),
    muted: m('#D2D8D3', 'rgba(237, 255, 242, 0.12)'),
    subtle: m('{colors.ink.200}', 'rgba(237, 255, 242, 0.08)'),
    emphasized: m('#98A39B', 'rgba(237, 255, 242, 0.32)'),
  },

})

export const semanticShadows = defineSemanticTokens.shadows({
  panel: m('0 1px 2px rgba(10, 13, 11, 0.05)', '0 0 0 1px rgba(0, 0, 0, 0.6)'),
  pop: m('0 12px 40px rgba(10, 13, 11, 0.16)', '0 16px 48px rgba(0, 0, 0, 0.7)'),
})
