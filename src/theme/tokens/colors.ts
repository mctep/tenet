import { defineTokens } from '@chakra-ui/react'

/**
 * Raw palettes. Components never use these directly — use semantic tokens (`brand.fg`, `fg.muted`…).
 */
export const colors = defineTokens.colors({
  /** Signal green. 300 is the neon used on dark surfaces, 600–700 on light ones. */
  brand: {
    50: { value: '#EBFFF0' },
    100: { value: '#CFFFDC' },
    200: { value: '#A6FFBE' },
    300: { value: '#77FF9B' },
    400: { value: '#4AF07A' },
    500: { value: '#22D35A' },
    600: { value: '#12A846' },
    700: { value: '#0E8238' },
    800: { value: '#0D652F' },
    900: { value: '#0B4A24' },
    950: { value: '#062A14' },
  },
  /** Warm orange: drift, attention. */
  ember: {
    50: { value: '#FFF4EC' },
    100: { value: '#FFE4D1' },
    200: { value: '#FCC7A3' },
    300: { value: '#F8AA77' },
    400: { value: '#F39558' },
    500: { value: '#E7782F' },
    600: { value: '#C75F1C' },
    700: { value: '#9E4917' },
    800: { value: '#783916' },
    900: { value: '#542912' },
    950: { value: '#311709' },
  },
  /** Green-tinted greys for text, borders and surfaces. */
  ink: {
    50: { value: '#F6F8F6' },
    100: { value: '#ECEFEC' },
    200: { value: '#DCE1DC' },
    300: { value: '#C2C9C3' },
    400: { value: '#8A9B90' },
    500: { value: '#67766C' },
    600: { value: '#4E5B52' },
    700: { value: '#3A453E' },
    800: { value: '#232A25' },
    900: { value: '#141915' },
    950: { value: '#0A0D0B' },
  },
  /** Dark-mode surfaces. */
  night: {
    100: { value: '#1E2621' },
    200: { value: '#171D19' },
    300: { value: '#111612' },
    400: { value: '#0C100D' },
    500: { value: '#070908' },
  },
})
