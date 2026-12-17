import { defineTextStyles } from '@chakra-ui/react'

export const textStyles = defineTextStyles({
  display: {
    value: {
      fontFamily: 'heading',
      fontSize: 'display',
      fontWeight: '700',
      letterSpacing: 'display',
      lineHeight: '1.05',
    },
  },
  h1: {
    value: {
      fontFamily: 'heading',
      fontSize: { base: 'xl', md: '2xl' },
      fontWeight: '600',
      letterSpacing: 'title',
      lineHeight: '1.2',
    },
  },
  h2: {
    value: {
      fontFamily: 'heading',
      fontSize: 'lg',
      fontWeight: '600',
      letterSpacing: 'heading',
      lineHeight: '1.3',
    },
  },
  h3: { value: { fontSize: 'sm', fontWeight: '600', lineHeight: '1.4' } },
  /** "// section" label, mono. */
  eyebrow: {
    value: {
      fontFamily: 'mono',
      fontSize: 'xs',
      fontWeight: '500',
      letterSpacing: 'eyebrow',
      lineHeight: '1rem',
    },
  },
  /** Requirement text: the most important reading surface in the app. */
  requirement: { value: { fontSize: 'md', lineHeight: '1.6', letterSpacing: '-0.005em' } },
  body: { value: { fontSize: 'sm', lineHeight: '1.6' } },
  mono: { value: { fontFamily: 'mono', fontSize: 'sm', letterSpacing: '-0.01em' } },
  monoSm: { value: { fontFamily: 'mono', fontSize: 'xs', letterSpacing: '-0.01em' } },
  caption: { value: { fontSize: 'xs', lineHeight: '1.4' } },
})
