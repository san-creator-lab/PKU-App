import { useCallback, useEffect, useState } from 'react'
import { ComicButton } from '@/components/ui/ComicButton'
import { DISTRICTS } from '../sim/layout'
import { PAGES } from '../sim/missions'
import { deletePhoto, listPhotos, type PhotoRecord } from '../store'
import { Sheet } from './parts'
import { pageUrl, STRIPS } from './story'

interface Shown extends PhotoRecord {
  url: string
}

async function share(photo: Shown): Promise<void> {
  const file = new File([photo.blob], `bliksemvlucht-${photo.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`, { type: photo.blob.type })
  try {
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: photo.title })
      return
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return
  }
  const a = document.createElement('a')
  a.href = photo.url
  a.download = file.name
  a.click()
}

export function Album({ profileId, pages, onCamera }: { profileId: string; pages: readonly number[]; onCamera(): void }) {
  const [tab, setTab] = useState<'covers' | 'strip'>(pages.length ? 'strip' : 'covers')
  const [photos, setPhotos] = useState<Shown[] | null>(null)
  const [open, setOpen] = useState<Shown | null>(null)
  const [sure, setSure] = useState(false)

  const load = useCallback(async () => {
    const rows = await listPhotos(profileId)
    setPhotos(rows.map((r) => ({ ...r, url: URL.createObjectURL(r.blob) })))
  }, [profileId])
  useEffect(() => { void load() }, [load])
  useEffect(() => () => { photos?.forEach((p) => URL.revokeObjectURL(p.url)) }, [photos])

  return (
    <>
      <Sheet label="Album" wide>
        <h2 className="comic-heading text-[40px] leading-none text-ink">Jouw album</h2>
        <div className="mt-3 grid grid-cols-2 gap-2" role="tablist" aria-label="Album">
          {([['strip', `Stripplaatjes ${pages.length}/${PAGES.length}`], ['covers', 'Covers']] as const).map(([id, name]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-[48px] rounded-[10px] border-[3px] border-ink font-display text-base font-black ${tab === id ? 'bg-ink text-white' : 'bg-white text-ink'}`}>{name}</button>
          ))}
        </div>
        {tab === 'covers' ? (
          <>
            {photos && photos.length === 0 && <p className="mt-4 font-display text-lg font-extrabold leading-snug text-ink">Nog geen covers. Maak een foto van je held en zet jezelf op de voorkant!</p>}
            <ul className="mt-3 grid grid-cols-3 gap-2.5">
              {photos?.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => { setOpen(p); setSure(false) }} className="block w-full overflow-hidden rounded-[4px] border-2 border-ink shadow-comic-sm" aria-label={`Bekijk ${p.title}`}><img src={p.url} alt="" className="aspect-[3/4] w-full object-cover" /></button>
                </li>
              ))}
            </ul>
            <ComicButton variant="red" className="mt-4 w-full text-lg" onClick={onCamera}>Nieuwe cover maken</ComicButton>
          </>
        ) : (
          <div className="mt-3 space-y-4">
            {STRIPS.map((strip) => {
              const ids = PAGES.filter((p) => p.district === strip.district)
              return (
                <section key={strip.district} aria-label={strip.title}>
                  <h3 className="flex items-baseline justify-between gap-2"><span className="comic-heading text-2xl text-ink">{strip.title}</span><span className="text-[13px] font-extrabold text-ink">{DISTRICTS.find((d) => d.id === strip.district)?.name}</span></h3>
                  <ol className="mt-1.5 grid grid-cols-2 gap-2">
                    {ids.map((p, i) => {
                      const got = pages.includes(p.id)
                      return (
                        <li key={p.id} className={`relative aspect-[4/3] overflow-hidden rounded-[4px] border-[3px] border-ink ${got ? 'bg-white' : 'border-dashed bg-transparent'}`}>
                          {got ? (
                            <>
                              <img src={pageUrl(p.id)} alt="" loading="lazy" className="h-full w-full object-cover" />
                              <p className="absolute inset-x-0 bottom-0 border-t-[3px] border-ink bg-comic-yellow px-1.5 py-1 text-[13px] font-extrabold leading-tight text-ink">{strip.lines[i]}</p>
                            </>
                          ) : (
                            <div className="flex h-full flex-col items-center justify-center px-2 text-center"><span className="comic-heading text-3xl text-locked" aria-hidden="true">?</span><p className="text-[13px] font-extrabold leading-tight text-ink">{p.hint}</p></div>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                </section>
              )
            })}
          </div>
        )}
      </Sheet>
      {open && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-night-deep/85 p-4" role="dialog" aria-modal="true" aria-label={open.title}>
          <img src={open.url} alt={open.title} className="max-h-[74dvh] max-w-full rounded-[4px] shadow-[10px_10px_0_#141414]" />
          <div className="flex flex-wrap justify-center gap-2.5">
            <button type="button" className="btn-gold" onClick={() => void share(open)}>Bewaar of deel</button>
            <button type="button" className="btn-ghost" onClick={() => {
              if (!sure) { setSure(true); return }
              void deletePhoto(open.id).then(() => { setOpen(null); void load() })
            }}>{sure ? 'Zeker weten?' : 'Weggooien'}</button>
            <button type="button" className="btn-hero" onClick={() => setOpen(null)}>Terug</button>
          </div>
        </div>
      )}
    </>
  )
}
