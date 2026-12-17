import { Box, HStack, Text } from '@chakra-ui/react'
import { Link } from 'react-router'

/** Neutral product mark: a "T" in a dark tile + wordmark. */
export function Logo() {
  return (
    <HStack asChild gap="2" px="2.5" py="1" borderRadius="l2">
      <Link to="/" aria-label="Tenet home">
        <Box
          as="span"
          boxSize="6"
          borderRadius="l2"
          bg="ink.950"
          borderWidth="1px"
          borderColor="border.emphasized"
          display="inline-flex"
          alignItems="center"
          justifyContent="center"
        >
          <svg width="14" height="14" viewBox="0 0 32 32" aria-hidden>
            <path d="M6 6h20M16 6v20M10 26h12" stroke="#77FF9B" strokeWidth="4" fill="none" />
          </svg>
        </Box>
        <Text fontFamily="mono" fontWeight="600" fontSize="md" letterSpacing="-0.03em">
          tenet
        </Text>
      </Link>
    </HStack>
  )
}
