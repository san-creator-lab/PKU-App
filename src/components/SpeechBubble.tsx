import { motion } from 'framer-motion'
import { useEffect, useState, type ReactNode } from 'react'
import { speak, voiceEnabled } from '@/lib/voice'

/**
 * Classic oval comic-book speech balloon with thick ink border, pointer tail,
 * punchy comic typography, and optional read-aloud speaker button (`say`).
 */
export function SpeechBubble({
  children,
  say,
}: {
  children: ReactNode
  say?: string
}) {
  const [canSpeak, setCanSpeak] = useState(false)
  useEffect(() => setCanSpeak(voiceEnabled()), [])

  return (
    <motion.div
      key={say}
      className="relative inline-flex max-w-[240px] items-center gap-2 rounded-[999px] border-[3px] border-ink bg-white px-4 py-2 text-ink shadow-[4px_4px_0_#141414]"
      initial={{ opacity: 0, scale: 0.65, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 18 }}
    >
      <span className="comic-heading flex-1 text-center text-base leading-tight sm:text-lg">
        {children}
      </span>
      {say && canSpeak && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            speak(say)
          }}
          aria-label="Lees voor"
          className="-mr-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-comic-yellow text-ink transition active:scale-90"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" />
            <path
              d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
              stroke="currentColor"
              strokeWidth="2.5"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}

      {/* Comic speech pointer tail */}
      <svg
        className="pointer-events-none absolute -bottom-[14px] left-7"
        width="24"
        height="16"
        viewBox="0 0 24 16"
        aria-hidden="true"
      >
        <path
          d="M4 0 L20 0 L6 14 Z"
          fill="#FFFFFF"
          stroke="#141414"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <rect x="4" y="0" width="16" height="3" fill="#FFFFFF" />
      </svg>
    </motion.div>
  )
}
