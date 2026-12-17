import { defineSlotRecipe } from '@chakra-ui/react'
import { tooltipRecipe } from './slotRecipes/tooltip'

/** Left navigation. */
const sidebarNavRecipe = defineSlotRecipe({
  className: 'sidebar-nav',
  slots: ['root', 'group', 'groupLabel', 'item', 'count', 'footer'],
  base: {
    root: { display: 'flex', flexDirection: 'column', gap: '6', height: '100%' },
    group: { display: 'flex', flexDirection: 'column', gap: '0.5' },
    groupLabel: { textStyle: 'eyebrow', color: 'fg.subtle', px: '2.5', mb: '1' },
    item: {
      display: 'flex',
      alignItems: 'center',
      gap: '2.5',
      px: '2.5',
      py: '1.5',
      borderRadius: 'l2',
      fontSize: 'sm',
      color: 'fg.muted',
      transition: 'background 120ms, color 120ms',
      _hover: { bg: 'bg.muted', color: 'fg' },
      '&[aria-current=page]': { bg: 'bg.muted', color: 'fg', fontWeight: '500' },
      '&[aria-current=page] svg': { color: 'brand.fg' },
      '& svg': { boxSize: '4', flexShrink: 0 },
    },
    count: {
      ml: 'auto',
      fontFamily: 'mono',
      fontSize: '2xs',
      px: '1.5',
      borderRadius: 'l1',
      lineHeight: '1.125rem',
      bg: 'colorPalette.muted',
      color: 'colorPalette.fg',
    },
    footer: { mt: 'auto', display: 'flex', flexDirection: 'column', gap: '1' },
  },
})

export const slotRecipes = { sidebarNav: sidebarNavRecipe, tooltip: tooltipRecipe }
