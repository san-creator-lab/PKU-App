import { useNavigate, useSearchParams } from 'react-router-dom'
import { ComicCross } from '@/components/ComicIcons'
import { SidePanel } from '@/components/log/SidePanel'
import { ScanResult } from '@/components/scanner/ScanResult'
import { ScanStart } from '@/components/scanner/ScanStart'
import { Viewfinder } from '@/components/scanner/Viewfinder'
import { useIsTablet } from '@/hooks/useIsTablet'
import { useScanner } from '@/hooks/useScanner'

/**
 * Heldenscanner (`reference/scanner.html`): camera on the left, the check on
 * the right. What is approved goes on the plate it was opened from: that of
 * the child, or on `/hq/scan` that of a parent.
 */
export function ScannerScreen({ parent = false }: { parent?: boolean }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const isTablet = useIsTablet()
  const scanner = useScanner(params.get('mode') === 'ocr' ? 'ocr' : 'barcode')
  const { find, phase, mode } = scanner

  const content =
    find && (phase === 'confirm' || phase === 'fallback') ? (
      <ScanResult
        key={find.id}
        scanner={scanner}
        find={find}
        parent={parent}
        onDone={() => navigate(parent ? '/hq/log' : '/add', { replace: true })}
      />
    ) : (
      <ScanStart key={mode} scanner={scanner} parent={parent} />
    )

  return (
    <div className="flex flex-col gap-4 p-4 pt-5 lg:px-7 lg:pt-6">
      <header className="flex min-h-[52px] items-center justify-between gap-3 lg:min-h-[60px]">
        <div className="min-w-0">
          <h1 className="comic-heading text-[28px] lg:text-[34px]">{parent ? 'Scannen' : 'Heldenscanner'}</h1>
          <p className="mt-1.5 text-sm font-extrabold leading-[18px] text-muted">
            {mode === 'barcode' ? 'Richt je vizier op de streepjescode' : 'Richt je vizier op het tabelletje'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate(-1)}
          aria-label="Sluiten"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[8px] border-[3px] border-ink bg-white text-ink shadow-[3px_3px_0_#141414] transition active:translate-x-px active:translate-y-px"
        >
          <ComicCross className="h-6 w-6" />
        </button>
      </header>
      {isTablet ? (
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(340px,384px)] items-start gap-5">
          <div className="h-[min(730px,calc(100dvh-124px))] min-h-[520px]">
            <Viewfinder scanner={scanner} />
          </div>
          <SidePanel label="Jouw scan">{content}</SidePanel>
        </div>
      ) : (
        <>
          <Viewfinder scanner={scanner} />
          <div className="flex flex-col rounded-[14px] border-[3px] border-ink bg-white p-4 shadow-[4px_4px_0_#141414]">
            {content}
          </div>
        </>
      )}
    </div>
  )
}
