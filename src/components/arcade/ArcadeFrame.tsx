import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ComicArrowLeft, ComicBolt, ComicPlus, ComicStar } from '@/components/ComicIcons'

/** Page around an arcade game: back, what is on the meter, and the canvas. */
export function ArcadeFrame({
  label,
  tokens,
  children,
}: {
  label: string
  tokens: number
  children: ReactNode
}) {
  const navigate = useNavigate()
  return (
    <main className="min-h-dvh bg-night-deep" aria-label={label}>
      <div className="relative mx-auto h-dvh max-w-lg select-none overflow-hidden bg-night text-white lg:border-x-[3px] lg:border-ink">
        {children}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between p-3 pt-[max(12px,env(safe-area-inset-top))]">
          <button
            type="button"
            className="pointer-events-auto flex h-12 w-12 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white text-ink shadow-comic-sm active:translate-x-px active:translate-y-px"
            onClick={() => navigate('/avatar')}
            aria-label="Terug naar je held"
          >
            <ComicArrowLeft className="h-5 w-5" />
          </button>
          <span
            className="flex h-12 items-center gap-1.5 rounded-[8px] border-[3px] border-ink bg-white px-3 font-display text-base font-black text-ink shadow-comic-sm"
            aria-label={`${tokens} ${tokens === 1 ? 'speelbeurt' : 'speelbeurten'}`}
          >
            <ComicBolt className="h-5 w-5" />
            {tokens}
          </span>
        </div>
      </div>
    </main>
  )
}

function Card({ children }: { children: ReactNode }) {
  return (
    <motion.div
      className="absolute inset-0 z-10 flex items-center justify-center bg-night-deep/70 p-5"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="comic-panel flex w-full max-w-[340px] flex-col items-center gap-3.5 p-5 text-center text-ink"
        initial={{ scale: 0.92 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 26 }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

const RED =
  'comic-heading flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[10px] border-[3px] border-ink bg-[#D92B2A] px-4 text-xl text-white shadow-[4px_4px_0_#141414] active:translate-x-px active:translate-y-px active:shadow-[2px_2px_0_#141414]'
const WHITE =
  'min-h-[48px] w-full rounded-[10px] border-[3px] border-ink bg-white px-4 text-[15px] font-black text-ink active:translate-y-px'

/** Meteor for the rules, the same one the canvas draws. */
export function MeteorArt() {
  return (
    <svg viewBox="0 0 28 38" className="h-10" aria-hidden="true">
      <path
        d="M6 22 L4 8 L10 13 L14 2 L18 13 L24 8 L22 22 Z"
        fill="#FF9F1C"
        stroke="#141414"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="26" r="10" fill="#7C86A8" stroke="#141414" strokeWidth="2.6" />
      <circle cx="10.5" cy="24" r="2.6" fill="#535C7C" />
      <circle cx="17.5" cy="28.5" r="2" fill="#535C7C" />
    </svg>
  )
}

/** Start card: what to do in three pictures, then one button. */
export function IntroCard({
  title,
  rules,
  record,
  tokens,
  onStart,
}: {
  title: string
  rules: ReadonlyArray<{ art: ReactNode; text: string }>
  record: number
  tokens: number
  onStart: () => void
}) {
  const navigate = useNavigate()
  return (
    <Card>
      <h1 className="comic-heading text-[40px] leading-none text-ink">{title}</h1>
      <ul className="grid w-full grid-cols-3 gap-2">
        {rules.map((r) => (
          <li
            key={r.text}
            className="flex flex-col items-center gap-1 rounded-[10px] border-2 border-ink bg-paper-calm px-1.5 py-2.5 text-[13px] font-black leading-4"
          >
            <span className="flex h-10 items-center">{r.art}</span>
            {r.text}
          </li>
        ))}
      </ul>
      <p className="text-[15px] font-black">
        {record > 0 ? `Jouw record: ${record}` : 'Zet je eerste record!'}
      </p>
      {tokens > 0 ? (
        <button type="button" className={RED} onClick={onStart}>
          <ComicBolt className="h-6 w-6" fill="#FFD60A" />
          Start!
        </button>
      ) : (
        <>
          <p className="text-[15px] font-bold leading-5">
            Je speelbeurten zijn op. Log je brandstof, dan krijg je er een bij.
          </p>
          <button type="button" className={RED} onClick={() => navigate('/add')}>
            <ComicPlus className="h-5 w-5" />
            Loggen
          </button>
        </>
      )}
    </Card>
  )
}

export function PauseCard({ onResume }: { onResume: () => void }) {
  return (
    <Card>
      <h2 className="comic-heading text-3xl">Even pauze</h2>
      <button type="button" className={RED} onClick={onResume}>
        Verder spelen
      </button>
    </Card>
  )
}

export function ResultCard({
  score,
  record,
  isRecord,
  coins,
  tokens,
  onAgain,
}: {
  score: number
  record: number
  isRecord: boolean
  coins: number | null
  tokens: number
  onAgain: () => void
}) {
  const navigate = useNavigate()
  return (
    <Card>
      <h2 className="comic-heading text-3xl">{isRecord ? 'Nieuw record!' : 'Goed gevlogen!'}</h2>
      <p
        className={`w-full rounded-[10px] border-[3px] border-ink py-3 font-comic text-[64px] font-extrabold leading-none ${
          isRecord ? 'bg-comic-yellow' : 'bg-paper-calm'
        }`}
      >
        {score}
        {!isRecord && record > 0 && (
          <span className="mt-1 block font-sans text-[13px] font-black">Record: {record}</span>
        )}
      </p>
      <p className="flex min-h-[24px] items-center gap-1.5 text-[15px] font-black" aria-live="polite">
        {coins !== null && (
          <>
            <ComicStar className="h-5 w-5" />+{coins} sterren en +10 XP
          </>
        )}
      </p>
      {tokens > 0 ? (
        <button type="button" className={RED} onClick={onAgain}>
          <ComicBolt className="h-6 w-6" fill="#FFD60A" />
          Nog een keer!
        </button>
      ) : (
        <p className="text-[15px] font-bold leading-5">
          Dat was je laatste beurt. Loggen geeft je een nieuwe.
        </p>
      )}
      <button type="button" className={WHITE} onClick={() => navigate('/avatar')}>
        Terug naar je held
      </button>
    </Card>
  )
}
