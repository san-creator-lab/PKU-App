import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ComicButton, type ComicButtonProps } from '@/components/ui/ComicButton'
import type { PowerInfo } from '../career'
import { BoltMark, PowerIcon } from './icons'

/** Side sheet over the live city: right on tablets, bottom on phones. */
export function Sheet({ label, children, wide = false, tall = false }: { label: string; children: ReactNode; wide?: boolean; tall?: boolean }) {
  return (
    <section
      aria-label={label}
      className={`flight-sheet absolute inset-x-0 bottom-0 flex ${tall ? 'max-h-[70%]' : 'max-h-[62%]'} flex-col overflow-y-auto overscroll-contain rounded-t-[20px] border-t-[4px] border-ink bg-paper px-4 pb-[max(env(safe-area-inset-bottom),18px)] pt-4 lg:inset-y-5 lg:left-auto lg:right-5 lg:my-auto lg:h-fit lg:max-h-[calc(100dvh-40px)] lg:rounded-[18px] lg:border-[4px] lg:px-6 lg:py-6 lg:shadow-comic-lg landscape:max-lg:inset-y-2 landscape:max-lg:left-auto landscape:max-lg:right-2 landscape:max-lg:my-auto landscape:max-lg:h-fit landscape:max-lg:max-h-[calc(100dvh-16px)] landscape:max-lg:w-[52%] landscape:max-lg:rounded-[16px] landscape:max-lg:border-[4px] ${wide ? 'lg:w-[500px]' : 'lg:w-[430px]'}`}
    >
      {children}
    </section>
  )
}

export function Bolts({ got, size = 'h-6 w-6', label }: { got: readonly boolean[]; size?: string; label?: string }) {
  return (
    <span className="inline-flex shrink-0" role="img" aria-label={label ?? `${got.filter(Boolean).length} van 3 bliksems`}>
      {got.map((g, i) => <BoltMark key={i} on={g} className={size} />)}
    </span>
  )
}

/** Small square button on top of the picture. */
export function CornerButton({ label, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} className={`flex h-14 w-14 items-center justify-center rounded-[12px] border-[3px] border-ink bg-white shadow-comic-sm active:translate-y-px ${className}`} {...rest}>
      {children}
    </button>
  )
}

export function Tile({ icon, title, sub, tone = 'bg-white', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: ReactNode; title: string; sub: string; tone?: string }) {
  return (
    <button type="button" className={`flex min-h-[66px] items-center gap-2.5 rounded-[12px] border-[3px] border-ink px-3 py-2 text-left shadow-comic-sm transition active:translate-x-px active:translate-y-px active:shadow-none disabled:opacity-45 ${tone}`} {...rest}>
      {icon}
      <span className="min-w-0">
        <span className="comic-heading block whitespace-nowrap text-[19px] leading-none text-ink">{title}</span>
        <span className="mt-1 block text-[13px] font-extrabold leading-tight text-ink">{sub}</span>
      </span>
    </button>
  )
}

/** What the diary switched on for today. Off is never a problem, only an extra waiting. */
export function PowerRow({ powers, compact = false }: { powers: PowerInfo[]; compact?: boolean }) {
  const off = powers.filter((p) => !p.on)
  return (
    <section aria-label="Krachten uit je dagboek">
      <h3 className="mb-1.5 font-display text-sm font-black text-ink">Krachten uit je dagboek</h3>
      <ul className="grid grid-cols-5 gap-1.5">
        {powers.map((p) => (
          <li key={p.id} className={`relative flex flex-col items-center rounded-[10px] border-[2.5px] border-ink px-0.5 pb-1 pt-1.5 text-center ${p.on ? 'bg-white' : 'border-dashed bg-transparent'}`}>
            <span className={p.on ? '' : 'opacity-35 grayscale'}><PowerIcon id={p.id} className="h-7 w-7" /></span>
            <span className="mt-0.5 text-[11px] font-black leading-tight text-ink">{p.name}</span>
            {p.count !== undefined && <span className="absolute -right-1.5 -top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 border-ink bg-comic-yellow text-xs font-black text-ink">{p.count}</span>}
            <span className="sr-only">{p.on ? `aan: ${p.effect}` : `komt van ${p.source}`}</span>
          </li>
        ))}
      </ul>
      {!compact && off.length > 0 && (
        <Link to={`/add${off[0].meal ? `?meal=${off[0].meal}` : ''}`} className="mt-1 flex min-h-[48px] items-center justify-between gap-2 rounded-[10px] px-1 font-display text-sm font-black text-ink underline decoration-[2px] underline-offset-4">
          {off[0].source} loggen geeft {off[0].name}
        </Link>
      )}
    </section>
  )
}

export function BigButton({ children, className = '', ...rest }: ComicButtonProps) {
  return <ComicButton size="lg" className={`w-full text-[28px] ${className}`} {...rest}>{children}</ComicButton>
}

export function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`-rotate-3 select-none ${className}`} role="img" aria-label="Bliksemvlucht">
      <div className="comic-heading leading-[.78] text-comic-yellow [-webkit-text-stroke:.09em_#141414] [paint-order:stroke_fill] [text-shadow:.07em_.08em_0_#141414]" aria-hidden="true">Bliksem</div>
      <div className="comic-heading ml-[.9em] leading-[.86] text-white [-webkit-text-stroke:.09em_#141414] [paint-order:stroke_fill] [text-shadow:.07em_.08em_0_#D92B2A]" aria-hidden="true">vlucht</div>
    </div>
  )
}
