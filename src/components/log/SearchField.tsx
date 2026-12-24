import { useRef } from 'react'
import { ComicCross, ComicSearch } from '@/components/ComicIcons'

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  onEnter,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
  label: string
  onEnter?: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="flex min-h-[56px] items-center gap-3 rounded-[10px] border-[3px] border-ink bg-white pl-4 pr-1 text-ink focus-within:bg-paper-calm focus-within:shadow-[4px_4px_0_#141414]">
      <ComicSearch className="h-6 w-6 shrink-0" />
      <input
        ref={input}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        className="h-[48px] min-w-0 flex-1 appearance-none bg-transparent text-[17px] font-bold outline-none placeholder:text-muted focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || !onEnter) return
          e.preventDefault()
          onEnter()
        }}
        aria-label={label}
      />
      {value && (
        <button
          type="button"
          aria-label="Wis zoekwoord"
          className="flex h-12 w-12 shrink-0 items-center justify-center"
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
        >
          <ComicCross className="h-5 w-5" />
        </button>
      )}
    </div>
  )
}
