import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CardFace } from '@/components/CardFace'
import { ComicCross } from '@/components/ComicIcons'
import { ComicRays } from '@/components/ComicRays'
import { useCardBook, type BookCard } from '@/hooks/useCardBook'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import { CARD_GOAL, cardRoute, RARITY, type Rarity } from '@/lib/cards'
import { buzz } from '@/lib/haptics'
import { sfx } from '@/lib/sfx'
import { speak } from '@/lib/voice'

export function RarityLegend({ className = '' }: { className?: string }) {
  return (
    <ul className={`flex items-center gap-3 text-xs font-black text-ink ${className}`}>
      {(Object.keys(RARITY) as Rarity[]).map((r) => (
        <li key={r} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={`h-3.5 w-3.5 rounded-[3px] border-2 border-ink ${RARITY[r].bg}`} />
          {RARITY[r].label}
        </li>
      ))}
    </ul>
  )
}

export function BookProgress({ earned, total }: { earned: number; total: number }) {
  return (
    <div
      role="progressbar"
      aria-valuenow={earned}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-label={`${earned} van ${total} kaarten`}
      className="h-3 shrink-0 overflow-hidden rounded-[3px] border-[2.5px] border-ink bg-white"
    >
      <div className="h-full bg-comic-yellow" style={{ width: `${(earned / total) * 100}%` }} />
    </div>
  )
}

/** Card groups; the open card lives in the URL (`?kaart=`) so rewards can link to it. */
export function CardGrid({ columns }: { columns: string }) {
  const { groups, find } = useCardBook()
  const [params, setParams] = useSearchParams()
  const open = find(params.get('kaart') ?? '') ?? null

  function show(type: string | null) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (type) next.set('kaart', type)
        else next.delete('kaart')
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  }

  return (
    <>
      {groups.map((group) => (
        <section key={group.title} aria-label={group.title} className="mb-4 last:mb-1">
          <h2 className="log-label mb-2.5">
            {group.title} <span className="text-muted">({group.cards.length})</span>
          </h2>
          <ul className={`grid gap-3 ${columns}`}>
            {group.cards.map((card) => (
              <li key={card.badge.type}>
                <button
                  type="button"
                  onClick={() => {
                    sfx.pop()
                    buzz()
                    speak(
                      card.earnedAt
                        ? `${card.badge.name}. Gehaald!`
                        : `${card.badge.name}. ${card.badge.description}`,
                    )
                    show(card.badge.type)
                  }}
                  aria-label={`${card.badge.name}, ${card.earnedAt ? 'verdiend' : (card.progress?.hint ?? 'nog te verdienen')}`}
                  className={`relative block w-full rounded-[10px] transition active:scale-[0.97] ${card.isNew ? '-rotate-2' : ''}`}
                >
                  <CardFace
                    badge={card.badge}
                    locked={!card.earnedAt}
                    hint={card.progress?.hint ?? CARD_GOAL[card.badge.type]}
                    soon={group.title === 'Bijna binnen'}
                    className={card.earnedAt ? 'shadow-[3px_3px_0_#141414]' : ''}
                  />
                  {card.isNew && (
                    <span className="absolute -right-1.5 -top-2 rotate-[8deg] rounded-[5px] border-[2.5px] border-ink bg-comic-red px-1.5 text-xs font-black leading-5 text-white">
                      NIEUW
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <AnimatePresence>
        {open && <CardDetail key={open.badge.type} card={open} onClose={() => show(null)} />}
      </AnimatePresence>
    </>
  )
}

/** One card, big: it tilts under your finger and tells how it was won. */
function CardDetail({ card, onClose }: { card: BookCard; onClose: () => void }) {
  const navigate = useNavigate()
  const panel = useRef<HTMLDivElement>(null)
  useDialogFocus(true, panel, onClose)
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const spring = { stiffness: 220, damping: 18 }
  const rotateY = useSpring(useTransform(px, [0, 1], [-16, 16]), spring)
  const rotateX = useSpring(useTransform(py, [0, 1], [14, -14]), spring)
  const glow = useSpring(0, spring)
  const shine = useTransform(px, [0, 1], ['-60%', '260%'])
  const route = cardRoute(card.badge.type)

  return (
    <motion.div
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={card.badge.name}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-night p-5 outline-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <ComicRays cy={40} />
      <button
        type="button"
        onClick={onClose}
        aria-label="Sluiten"
        className="absolute right-5 top-5 z-10 flex h-12 w-12 items-center justify-center rounded-[10px] border-[3px] border-ink bg-white shadow-[3px_3px_0_#0C1020]"
      >
        <ComicCross className="h-6 w-6" />
      </button>
      <motion.div
        className="relative w-[min(64vw,38dvh,290px)] touch-none [perspective:900px]"
        initial={{ scale: 0.5, rotate: -10 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 18 }}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          px.set((e.clientX - box.left) / box.width)
          py.set((e.clientY - box.top) / box.height)
          glow.set(1)
        }}
        onPointerLeave={() => {
          px.set(0.5)
          py.set(0.5)
          glow.set(0)
        }}
      >
        <motion.div style={{ rotateX, rotateY }} className="relative">
          <CardFace
            badge={card.badge}
            locked={!card.earnedAt}
            hint={card.progress?.hint ?? CARD_GOAL[card.badge.type]}
            large
            className="shadow-[8px_8px_0_#0C1020]"
          />
          {card.earnedAt && (
            <span className="pointer-events-none absolute inset-[3px] overflow-hidden rounded-[8px]" aria-hidden="true">
              <motion.span
                className="absolute -inset-y-6 left-0 w-1/3 -skew-x-12 bg-white/35"
                style={{ x: shine, opacity: glow }}
              />
            </span>
          )}
        </motion.div>
      </motion.div>

      <div className="relative mt-6 w-full max-w-[380px] text-center text-white">
        <p className="text-lg font-extrabold leading-6">{card.badge.description}</p>
        {card.earnedAt ? (
          <p className="mt-3 inline-block rounded-[6px] border-[2.5px] border-ink bg-comic-green px-3 py-1 text-sm font-black text-ink">
            Verdiend op{' '}
            {new Date(card.earnedAt).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}
          </p>
        ) : (
          card.progress && (
            <div className="mx-auto mt-3 flex max-w-[300px] items-center gap-3">
              <span className="h-4 flex-1 overflow-hidden rounded-[4px] border-[3px] border-ink bg-white">
                <span
                  className="block h-full bg-comic-yellow"
                  style={{ width: `${(card.progress.current / card.progress.target) * 100}%` }}
                />
              </span>
              <span className="text-sm font-black tabular-nums">
                {card.progress.current} van {card.progress.target}
              </span>
            </div>
          )
        )}
      </div>

      <div className="relative mt-6 flex w-full max-w-[380px] gap-3">
        {!card.earnedAt && (
          <button
            type="button"
            data-autofocus
            onClick={() => navigate(route)}
            className="comic-heading flex h-14 flex-1 items-center justify-center rounded-[10px] border-[3px] border-ink bg-comic-yellow text-[24px] text-ink shadow-[4px_4px_0_#0C1020] focus-visible:outline-white active:translate-x-px active:translate-y-px"
          >
            Ga ervoor!
          </button>
        )}
        <button
          type="button"
          data-autofocus={card.earnedAt ? true : undefined}
          onClick={onClose}
          className={`comic-heading flex h-14 flex-1 items-center justify-center rounded-[10px] border-[3px] text-[24px] shadow-[4px_4px_0_#0C1020] focus-visible:outline-white active:translate-x-px active:translate-y-px ${
            card.earnedAt ? 'border-ink bg-comic-yellow text-ink' : 'border-white bg-night text-white'
          }`}
        >
          Terug
        </button>
      </div>
    </motion.div>
  )
}
