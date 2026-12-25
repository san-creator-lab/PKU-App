import { useEffect, useState } from 'react'

const QUERY = '(min-width: 1024px)'

/**
 * Matches Tailwind's `lg` breakpoint (1024 px) so tablet vs. phone layouts
 * never render duplicate hidden headings, forms, or animations in the DOM.
 */
export function useIsTablet(): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia(QUERY).matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const mql = window.matchMedia(QUERY)
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches)
    setMatches(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])

  return matches
}
