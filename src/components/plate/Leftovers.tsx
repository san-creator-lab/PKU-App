import { buzz } from '@/lib/haptics'

const PARTS: Array<{ factor: number; label: string }> = [
  { factor: 1, label: 'Alles op' },
  { factor: 0.75, label: '¾ op' },
  { factor: 0.5, label: '½ op' },
  { factor: 0.25, label: '¼ op' },
]

/** "Hoeveel is op?": the quickest correction there is, for half a plate left. */
export function Leftovers({ factor, onFactor }: { factor: number | null; onFactor: (factor: number) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Hoeveel is op?">
      {PARTS.map((part) => (
        <button
          key={part.factor}
          type="button"
          aria-pressed={factor === part.factor}
          onClick={() => {
            buzz(8)
            onFactor(part.factor)
          }}
          className={`flex min-h-[56px] items-center justify-center rounded-[8px] border-[2.5px] border-ink px-1 text-[15px] font-black ${
            factor === part.factor ? 'bg-comic-yellow shadow-[2px_2px_0_#141414]' : 'bg-white'
          }`}
        >
          {part.label}
        </button>
      ))}
    </div>
  )
}
