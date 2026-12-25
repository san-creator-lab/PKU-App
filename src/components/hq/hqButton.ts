const TONE = {
  white: 'bg-white shadow-none',
  yellow: 'bg-comic-yellow shadow-[3px_3px_0_#141414] active:translate-x-px active:translate-y-px active:shadow-[2px_2px_0_#141414]',
  blue: 'bg-blue-soft shadow-none',
  green: 'bg-comic-green shadow-none',
} as const

export type HqTone = keyof typeof TONE

/** Classes of a parent button, for links and buttons alike. */
export const hqButton = (tone: HqTone = 'white') =>
  `inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[8px] border-2 border-ink px-4 text-[15px] font-black leading-5 text-ink transition active:translate-y-px disabled:border-locked disabled:bg-white disabled:text-muted ${TONE[tone]}`
