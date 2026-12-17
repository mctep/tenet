import { defineLayerStyles } from '@chakra-ui/react'

export const layerStyles = defineLayerStyles({
  /** Main work surface. */
  panel: {
    value: {
      bg: 'bg.panel',
      borderWidth: '1px',
      borderColor: 'border',
      borderRadius: 'panel',
      boxShadow: 'panel',
    },
  },
  /** Outlined inner card. */
  card: { value: { bg: 'bg.panel', borderWidth: '1px', borderColor: 'border', borderRadius: 'l3' } },
  /** Code block surface. */
  code: { value: { bg: 'bg.code', borderWidth: '1px', borderColor: 'border', borderRadius: 'l2' } },
})
