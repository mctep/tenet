import { defineRecipe } from '@chakra-ui/react'

const buttonRecipe = defineRecipe({
  base: { fontWeight: '500', borderRadius: 'l2' },
  variants: {
    variant: {
      outline: {
        borderColor: 'border.emphasized',
        color: 'fg',
        _hover: { bg: 'bg.muted' },
        _expanded: { bg: 'bg.muted' },
      },
      ghost: { color: 'fg.muted', _hover: { bg: 'bg.muted', color: 'fg' } },
    },
  },
})

const badgeRecipe = defineRecipe({
  base: { borderRadius: 'l1', fontWeight: '500', fontFamily: 'mono', letterSpacing: '-0.01em' },
})

/** Requirement id chip: `DLV-3`. Clickable when rendered as a link. */
const reqIdRecipe = defineRecipe({
  className: 'req-id',
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1',
    fontFamily: 'mono',
    fontSize: 'xs',
    fontWeight: '500',
    lineHeight: '1.25rem',
    px: '1.5',
    borderRadius: 'l1',
    borderWidth: '1px',
    borderColor: 'border.emphasized',
    color: 'fg.muted',
    whiteSpace: 'nowrap',
    transition: 'color 120ms, border-color 120ms',
    _hover: { color: 'brand.fg', borderColor: 'brand.fg' },
  },
})

/** Small status dot + label. Palette comes from `colorPalette`. */
const statusRecipe = defineRecipe({
  className: 'status-tag',
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    fontSize: 'xs',
    fontWeight: '500',
    color: 'colorPalette.fg',
    whiteSpace: 'nowrap',
    _before: { content: '""', boxSize: '1.5', borderRadius: 'full', bg: 'colorPalette.solid', flexShrink: 0 },
  },
})

export const recipes = {
  button: buttonRecipe,
  badge: badgeRecipe,
  reqId: reqIdRecipe,
  statusTag: statusRecipe,
}
