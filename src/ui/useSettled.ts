import { useCallback, useEffect, useRef, useState } from 'react'

/** How long the pointer has to rest on a card to light it, and how long the light stays after it leaves. */
const LIGHT_MS = 100
const FADE_MS = 250

/**
 * Hover that waits for the pointer to settle. Crossing the gap between two cards goes straight from one to
 * the other, and a card the pointer only passes over never lights: without this the whole map blinks.
 */
export function useSettled<T>() {
  const [value, setValue] = useState<T | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const settle = useCallback((next: T | null) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setValue(next), next ? LIGHT_MS : FADE_MS)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return [value, settle] as const
}
