import { useState } from 'react'
import { ART_MANIFEST, artUrl, type ArtName } from '@/assets/manifest'

interface ArtProps {
  name: ArtName
  alt?: string
  className?: string
  draggable?: boolean
}

/**
 * Renders a comic-book asset from `ART_MANIFEST` with a clean fallback so the
 * UI never breaks if an asset fails to load.
 */
export function Art({ name, alt, className = '', draggable = false }: ArtProps) {
  const [failed, setFailed] = useState(false)
  const meta = ART_MANIFEST[name]

  if (failed) {
    return (
      <span
        role="img"
        aria-label={alt ?? meta.alt}
        className={`inline-flex items-center justify-center rounded-[6px] border-2 border-ink bg-comic-yellow px-2 py-1 font-display text-xs font-black text-ink ${className}`}
      >
        {alt ?? meta.alt}
      </span>
    )
  }

  return (
    <img
      src={artUrl(name)}
      alt={alt ?? meta.alt}
      width={meta.width}
      height={meta.height}
      draggable={draggable}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className={`select-none object-contain ${className}`}
    />
  )
}
