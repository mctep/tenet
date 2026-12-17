import { defineTokens } from '@chakra-ui/react'

export const fonts = defineTokens.fonts({
  heading: { value: "'Geist Mono Variable', ui-monospace, SFMono-Regular, Menlo, monospace" },
  body: { value: "'Geist Variable', ui-sans-serif, system-ui, sans-serif" },
  mono: { value: "'Geist Mono Variable', ui-monospace, SFMono-Regular, Menlo, monospace" },
})

export const fontSizes = defineTokens.fontSizes({
  '2xs': { value: '0.6875rem' },
  display: { value: '2.75rem' },
})

export const letterSpacings = defineTokens.letterSpacings({
  display: { value: '-0.04em' },
  title: { value: '-0.03em' },
  heading: { value: '-0.015em' },
  eyebrow: { value: '0.02em' },
  caps: { value: '0.06em' },
})
