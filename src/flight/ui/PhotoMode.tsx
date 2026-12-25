import { useRef, useState } from 'react'
import { ComicCheck, ComicCross } from '@/components/ComicIcons'
import type { FlightEngine, PhotoView } from '../engine'
import type { Expression } from '../view/heroFace'
import type { PoseName } from '../view/heroModel'
import { savePhoto } from '../store'
import { drawCover } from './cover'
import { CameraIcon } from './icons'
import { CornerButton } from './parts'

const POSES: Array<[PoseName, string]> = [['cruise', 'Vliegen'], ['boost', 'Boost'], ['proud', 'Trots'], ['cheer', 'Juichen'], ['punch', 'Vuist'], ['wave', 'Zwaaien'], ['sit', 'Zitten'], ['selfie', 'Selfie']]
const FACES: Array<[Expression, string]> = [['blij', 'Blij'], ['trots', 'Trots'], ['focus', 'Stoer'], ['wow', 'Wow'], ['au', 'Oeps']]
const FILTERS = ['Gewoon', 'Manga', 'Krant', 'Blauwdruk', 'Pop-art']
const HOURS: Array<[number, string]> = [[7, 'Ochtend'], [13, 'Middag'], [19.4, 'Avondrood'], [22, 'Nacht']]
const SHOUTS = ['ZOEF!', 'KA-ZAM!', 'WOESJ!', 'BLIKSEM!', 'TADAA!', 'HOP!']

type Tab = 'pose' | 'face' | 'hour' | 'filter'

export function PhotoMode({ engine, profileId, heroName, issue, title, onSaved, onClose }: { engine: FlightEngine; profileId: string; heroName: string; issue: number; title: string; onSaved(): void; onClose(): void }) {
  const [tab, setTab] = useState<Tab>('pose')
  const [view, setView] = useState<PhotoView>({ ...engine.photo })
  const [cover, setCover] = useState<{ url: string; blob: Blob } | null>(null)
  const [flash, setFlash] = useState(false)
  const [saved, setSaved] = useState(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef(0)

  const patch = (p: Partial<PhotoView>): void => {
    engine.setPhoto(p)
    setView((v) => ({ ...v, ...p }))
  }

  const snap = async (): Promise<void> => {
    engine.audio?.shutter()
    setFlash(true)
    window.setTimeout(() => setFlash(false), 180)
    const shot = engine.snapshot()
    const blob = await drawCover(shot, { title, hero: heroName, issue, shout: SHOUTS[Math.floor(Math.random() * SHOUTS.length)] })
    if (!blob) return
    setSaved(false)
    setCover({ url: URL.createObjectURL(blob), blob })
  }

  const closeCover = (): void => {
    if (cover) URL.revokeObjectURL(cover.url)
    setCover(null)
  }

  const keep = async (): Promise<void> => {
    if (!cover) return
    const ok = await savePhoto({ id: crypto.randomUUID(), profileId, createdAt: Date.now(), title, blob: cover.blob })
    if (ok) {
      setSaved(true)
      engine.audio?.chime(2)
      onSaved()
    }
  }

  const options = {
    pose: POSES.map(([id, name]) => ({ id: String(id), name, on: view.pose === id, set: () => patch({ pose: id }) })),
    face: FACES.map(([id, name]) => ({ id: String(id), name, on: view.expression === id, set: () => patch({ expression: id }) })),
    hour: HOURS.map(([id, name]) => ({ id: String(id), name, on: view.hour === id, set: () => patch({ hour: id }) })),
    filter: FILTERS.map((name, i) => ({ id: String(i), name, on: view.filter === i, set: () => patch({ filter: i }) })),
  }[tab]

  return (
    <div className="absolute inset-0">
      <div
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        }}
        onPointerMove={(e) => {
          const old = pointers.current.get(e.pointerId)
          if (!old) return
          const p = engine.photo
          if (pointers.current.size === 1) {
            engine.setPhoto({ angle: p.angle - (e.clientX - old.x) * 0.008, height: Math.max(-1.6, Math.min(3.6, p.height + (e.clientY - old.y) * 0.012)) })
          }
          pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
          if (pointers.current.size === 2) {
            const [a, b] = [...pointers.current.values()]
            const d = Math.hypot(a.x - b.x, a.y - b.y)
            if (pinch.current > 0) engine.setPhoto({ distance: Math.max(3.4, Math.min(26, p.distance * (pinch.current / d))) })
            pinch.current = d
          }
        }}
        onPointerUp={(e) => { pointers.current.delete(e.pointerId); pinch.current = 0 }}
        onPointerCancel={(e) => { pointers.current.delete(e.pointerId); pinch.current = 0 }}
        onWheel={(e) => engine.setPhoto({ distance: Math.max(3.4, Math.min(26, engine.photo.distance * (1 + e.deltaY * 0.001))) })}
      />
      <div className={`pointer-events-none absolute inset-0 bg-white transition-opacity duration-300 ${flash ? 'opacity-90' : 'opacity-0'}`} />

      <div className="absolute left-3 top-[max(env(safe-area-inset-top),12px)] sm:left-5">
        <CornerButton label="Fotostand sluiten" onClick={onClose}><ComicCross className="h-7 w-7" /></CornerButton>
      </div>
      <p className="flight-ink-text pointer-events-none absolute inset-x-20 top-[max(env(safe-area-inset-top),24px)] text-center font-comic text-xl font-black">Sleep om te draaien, knijp om te zoomen</p>

      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2.5 px-3 pb-[max(env(safe-area-inset-bottom),14px)]">
        <button type="button" onClick={() => void snap()} aria-label="Maak de foto" className="flex h-[88px] w-[88px] items-center justify-center rounded-full border-[5px] border-ink bg-comic-red shadow-[0_5px_0_#141414] active:translate-y-1 active:shadow-none">
          <CameraIcon className="h-11 w-11" />
        </button>
        <div className="w-full max-w-[720px] rounded-[16px] border-[3px] border-ink bg-paper p-2 shadow-comic">
          <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Foto-instellingen">
            {([['pose', 'Houding'], ['face', 'Gezicht'], ['hour', 'Tijdstip'], ['filter', 'Stijl']] as Array<[Tab, string]>).map(([id, name]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-[48px] rounded-[10px] border-[2.5px] border-ink font-display text-[15px] font-black ${tab === id ? 'bg-ink text-white' : 'bg-white text-ink'}`}>{name}</button>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
            {options.map((o) => (
              <button key={o.id} type="button" aria-pressed={o.on} onClick={o.set} className={`min-h-[48px] shrink-0 grow rounded-[10px] border-[2.5px] border-ink px-3.5 font-display text-[15px] font-black text-ink ${o.on ? 'bg-comic-yellow' : 'bg-white'}`}>{o.name}</button>
            ))}
          </div>
        </div>
      </div>

      {cover && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-night-deep/85 p-4" role="dialog" aria-modal="true" aria-label="Jouw stripcover">
          <img src={cover.url} alt={`Stripcover: ${title}`} className="flight-cover max-h-[72dvh] max-w-full rounded-[4px] shadow-[10px_10px_0_#141414]" />
          <div className="flex flex-wrap justify-center gap-2.5">
            <button type="button" className="btn-gold" onClick={() => void keep()} disabled={saved}>{saved ? <><ComicCheck className="h-6 w-6" />Bewaard</> : 'In mijn album'}</button>
            <button type="button" className="btn-ghost" onClick={closeCover}>{saved ? 'Nog een foto' : 'Opnieuw'}</button>
          </div>
        </div>
      )}
    </div>
  )
}
