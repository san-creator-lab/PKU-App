export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  'aria-label': string
  disabled?: boolean
}

/**
 * Accessible toggle switch per ONTWERP.md:
 * 56×30 px visible track, >= 48 px tall touch target, green when ON, white when OFF.
 */
export function Switch({
  checked,
  onChange,
  'aria-label': ariaLabel,
  disabled = false,
}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-[48px] min-w-[56px] items-center justify-center disabled:opacity-45"
    >
      <span
        className={`relative inline-flex h-[30px] w-[56px] items-center rounded-full border-[2.5px] border-ink transition-colors ${
          checked ? 'bg-comic-green' : 'bg-white'
        }`}
      >
        <span
          className={`h-[20px] w-[20px] rounded-full border-2 border-ink transition-transform ${
            checked
              ? 'translate-x-[28px] bg-white'
              : 'translate-x-[3px] bg-ink'
          }`}
        />
      </span>
    </button>
  )
}
