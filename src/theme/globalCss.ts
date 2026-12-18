import { defineGlobalStyles } from '@chakra-ui/react'

export const globalCss = defineGlobalStyles({
  html: { colorPalette: 'brand', scrollbarGutter: 'stable' },
  body: {
    minHeight: '100dvh',
    color: 'fg',
    bg: 'bg',
    _dark: { bgImage: 'glow', bgRepeat: 'no-repeat', bgAttachment: 'fixed' },
  },
  '::selection': { bg: 'brand.muted', color: 'brand.fg' },
  'code, kbd, pre': { fontFamily: 'mono' },
  'button:not(:disabled)': { cursor: 'pointer' },
  // Icons next to text that wraps keep their size.
  svg: { flexShrink: 0 },
})
