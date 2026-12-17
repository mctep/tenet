import { defineTokens } from '@chakra-ui/react'

export const gradients = defineTokens.gradients({
  /** Soft glow behind the top of the app in dark mode. */
  glow: { value: 'radial-gradient(ellipse 80% 40% at 50% -10%, rgba(119, 255, 155, 0.10), transparent 70%)' },
})
