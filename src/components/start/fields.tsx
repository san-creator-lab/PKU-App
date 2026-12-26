import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import { ComicBolt } from '@/components/ComicIcons'

export function Heading({ title, text }: { title: string; text: string }) {
  return (
    <div className="mt-5">
      <h1 className="comic-heading text-[40px] lg:text-[56px]">{title}</h1>
      <p className="mt-2 text-base font-bold leading-[22px] text-muted">{text}</p>
    </div>
  )
}

export function Field({ label, id, hint, ...input }: { label: string; id: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="log-label block" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="mt-1.5 h-14 w-full rounded-[10px] border-[3px] border-ink bg-white px-4 text-lg font-extrabold text-ink placeholder:font-bold placeholder:text-muted lg:text-xl"
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] font-bold leading-[18px] text-muted">
          {hint}
        </p>
      )}
    </div>
  )
}

/** Six boxes drawn over one real input, so pasting and autofill keep working. */
export function TeamCodeInput({
  id,
  value,
  onChange,
  label,
  hint,
}: {
  id: string
  value: string
  onChange: (code: string) => void
  label: string
  hint?: string
}) {
  return (
    <div>
      <label className="log-label block" htmlFor={id}>
        {label}
      </label>
      <div className="relative mt-1.5 max-w-[434px]">
        <input
          id={id}
          className="peer absolute inset-0 z-10 h-full w-full cursor-text bg-transparent text-transparent caret-transparent outline-none selection:bg-transparent"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        />
        <div aria-hidden="true" className="group grid grid-cols-6 gap-2 lg:gap-2.5">
          {Array.from({ length: 6 }, (_, i) => (
            <span
              key={i}
              className={`comic-heading flex h-[60px] items-center justify-center rounded-[10px] border-[3px] text-[34px] tabular-nums text-ink lg:h-16 ${
                value[i]
                  ? 'border-ink bg-white'
                  : i === value.length
                    ? 'code-next border-ink bg-paper'
                    : 'border-dashed border-locked bg-white'
              }`}
            >
              {value[i] ?? ''}
            </span>
          ))}
        </div>
      </div>
      {hint && <p className="mt-2 text-[13px] font-bold leading-[18px] text-muted">{hint}</p>}
    </div>
  )
}

export function BigButton({
  children,
  tone = 'red',
  bolt = false,
  ...rest
}: {
  children: ReactNode
  tone?: 'red' | 'yellow' | 'white'
  bolt?: boolean
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const color = { red: 'bg-comic-red text-white', yellow: 'bg-comic-yellow text-ink', white: 'bg-white text-ink' }[tone]
  return (
    <button
      type="button"
      {...rest}
      className={`comic-heading flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-[12px] border-[3px] border-ink px-4 text-[26px] shadow-[5px_5px_0_#141414] transition active:translate-x-[3px] active:translate-y-[3px] active:shadow-[2px_2px_0_#141414] disabled:bg-paper-warm disabled:text-muted disabled:shadow-none lg:min-h-[68px] lg:text-[32px] ${color}`}
    >
      {bolt && <ComicBolt className="h-7 w-7 shrink-0" fill={rest.disabled ? '#FFFFFF' : '#FFD60A'} />}
      {children}
    </button>
  )
}

export function TextButton({ children, ...rest }: { children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...rest}
      className="min-h-[48px] px-2 text-[15px] font-black text-ink underline underline-offset-4 disabled:text-muted"
    >
      {children}
    </button>
  )
}

export function Problem({ children }: { children: string | null }) {
  if (!children) return null
  return (
    <p role="alert" className="rounded-[10px] border-[2.5px] border-ink bg-zone-warn px-3.5 py-2.5 text-[15px] font-extrabold leading-5 text-ink">
      {children}
    </p>
  )
}
