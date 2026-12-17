import { defineTokens } from '@chakra-ui/react'

/** Tighter radii than Chakra's default: a tool, not a marketing page. */
export const radii = defineTokens.radii({
  l1: { value: '0.1875rem' }, // 3px
  l2: { value: '0.375rem' }, // 6px
  l3: { value: '0.5rem' }, // 8px
  panel: { value: '0.625rem' },
})
