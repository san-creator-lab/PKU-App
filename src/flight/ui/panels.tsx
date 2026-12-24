import { nl1 } from '@/lib/format'
import { useEffect, useState } from 'react'
import { ComicArrowLeft, ComicArrowRight, ComicCross, ComicLockClosed } from '@/components/ComicIcons'
import { ComicButton } from '@/components/ui/ComicButton'
import { Switch } from '@/components/ui/Switch'
import { getBusVolume, setBusVolume } from '@/lib/audio'
import { setSoundEnabled, soundEnabled } from '@/lib/sfx'
import { setVoiceEnabled, voiceEnabled } from '@/lib/voice'
import { boltsOf, DISTRICT_NEEDS, FLIGHT_PAY, isDistrictOpen, isMissionOpen, MAX_BOLTS, missionsOf, rankFor, type Career, type DailyFlight, type FlightRewards, type PowerInfo } from '../career'
import type { MissionResult } from '../sim/game'
import type { Assist } from '../sim/hero'
import { districtById, DISTRICTS } from '../sim/layout'
import { missionGoals, PAGES, type MissionDef } from '../sim/missions'
import type { FlightSettings } from '../store'
import { CalendarIcon, CloudIcon, FilmIcon, KindIcon, MapIcon, PlayIcon, ReplayIcon, VersusIcon, CameraIcon, BoltMark } from './icons'
import { BigButton, Bolts, Logo, PowerRow, Sheet, Tile } from './parts'
import { clockText, clockWithUnit, KIND_NAME } from './text'

export function RankBar({ total }: { total: number }) {
  const rank = rankFor(total)
  const f = rank.next ? (total - rank.from) / (rank.next - rank.from) : 1
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="comic-heading text-2xl text-ink">{rank.name}</span>
        <span className="flex items-center font-display text-base font-black text-ink"><BoltMark on className="h-5 w-5" />{total}<span className="sr-only"> van {MAX_BOLTS} bliksems</span></span>
      </div>
      <div className="mt-1 h-4 overflow-hidden rounded-full border-[2.5px] border-ink bg-white"><div className="h-full border-r-[2.5px] border-ink bg-comic-yellow" style={{ width: `${Math.max(5, f * 100)}%` }} /></div>
      {rank.next && <p className="mt-1 text-[13px] font-extrabold text-ink">Nog {rank.next - total} bliksems tot {rank.nextName}</p>}
    </div>
  )
}

interface HomeProps {
  career: Career
  next: MissionDef
  daily: DailyFlight
  dailyDone: boolean
  dailyCoins: number
  powers: PowerInfo[]
  restMinutes: number
  onMission(m: MissionDef): void
  onDaily(): void
  onMap(): void
  onFree(): void
  onDuel(): void
}

export function HomePanel(p: HomeProps) {
  const rest = p.restMinutes <= 0
  return (
    <Sheet label="Bliksemvlucht">
      <Logo className="mb-3 hidden text-[74px] lg:block" />
      <RankBar total={p.career.total} />
      <div className="mt-3">
        {rest ? (
          <div className="rounded-[12px] border-[3px] border-ink bg-white p-3 text-center">
            <p className="comic-heading text-2xl text-ink">Je cape hangt te drogen</p>
            <p className="mt-1 text-[15px] font-bold text-ink">Morgen kun je weer vliegen. Foto’s maken mag nog wel!</p>
          </div>
        ) : (
          <button type="button" onClick={() => p.onMission(p.next)} className="flight-cta flex w-full items-center gap-3 rounded-[14px] border-[4px] border-ink bg-comic-red px-4 py-3 text-left text-white shadow-comic transition active:translate-x-[2px] active:translate-y-[2px] active:shadow-comic-sm">
            <PlayIcon className="h-11 w-11 text-comic-yellow" />
            <span className="min-w-0 flex-1">
              <span className="comic-heading block text-[40px] leading-none">Spelen</span>
              <span className="block truncate font-display text-base font-black">{p.next.title}</span>
            </span>
          </button>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <Tile icon={<MapIcon className="h-9 w-9 shrink-0" />} title="Stadskaart" sub={`${p.career.done.size}/30 missies`} onClick={p.onMap} />
        <Tile icon={<CloudIcon className="h-9 w-9 shrink-0" />} title="Vrij vliegen" sub={`${p.career.pages.length}/${PAGES.length} plaatjes`} onClick={p.onFree} disabled={rest} />
        <Tile icon={<CalendarIcon className="h-9 w-9 shrink-0" />} title="Dagvlucht" sub={p.dailyDone ? 'Vandaag gehaald' : `+${p.dailyCoins} sterren`} tone={p.dailyDone ? 'bg-white' : 'bg-comic-yellow'} onClick={p.onDaily} disabled={rest} />
        <Tile icon={<VersusIcon className="h-9 w-9 shrink-0" />} title="Daag uit" sub="Met z’n tweeën" onClick={p.onDuel} disabled={rest} />
      </div>
      <div className="mt-4"><PowerRow powers={p.powers} /></div>
      {!rest && p.restMinutes <= 60 && <p className="mt-2 text-center text-[13px] font-extrabold text-ink">Vandaag nog {p.restMinutes} {p.restMinutes === 1 ? 'minuut' : 'minuten'} vliegen</p>}
    </Sheet>
  )
}

export function MapPanel({ career, district, onDistrict, onMission }: { career: Career; district: number; onDistrict(i: number): void; onMission(m: MissionDef): void }) {
  const d = DISTRICTS[district]
  const open = isDistrictOpen(career, district)
  const step = (by: number): void => onDistrict((district + by + DISTRICTS.length) % DISTRICTS.length)
  return (
    <Sheet label={d.name}>
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Vorige wijk" onClick={() => step(-1)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border-[3px] border-ink bg-white shadow-comic-sm active:translate-y-px"><ComicArrowLeft className="h-6 w-6" /></button>
        <div className="min-w-0 flex-1 text-center">
          <h2 className="comic-heading text-[27px] leading-[.95] text-ink">{d.name}</h2>
          <p className="mt-0.5 text-[13px] font-extrabold text-ink">{career.districts[district]} van 15 bliksems</p>
        </div>
        <button type="button" aria-label="Volgende wijk" onClick={() => step(1)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border-[3px] border-ink bg-white shadow-comic-sm active:translate-y-px"><ComicArrowRight className="h-6 w-6" /></button>
      </div>
      <div className="mt-2.5 flex justify-center gap-2" role="tablist" aria-label="Wijken">
        {DISTRICTS.map((x, i) => {
          const isOpen = isDistrictOpen(career, i)
          return (
            <button key={x.id} type="button" role="tab" aria-selected={i === district} aria-label={x.name} onClick={() => onDistrict(i)} className={`flex h-12 flex-1 items-center justify-center rounded-[10px] border-[3px] border-ink font-display text-lg font-black text-ink ${i === district ? 'shadow-comic-sm' : 'opacity-80'}`} style={{ background: isOpen ? (i === district ? x.accent : '#fff') : '#D8CFB4', color: i === district && x.id === 'toren_duister' && isOpen ? '#fff' : undefined }}>
              {isOpen ? i + 1 : <ComicLockClosed className="h-5 w-5" />}
            </button>
          )
        })}
      </div>
      {!open && (
        <div className="mt-3 flex items-center gap-3 rounded-[12px] border-[3px] border-ink bg-comic-yellow px-3 py-2.5">
          <ComicLockClosed className="h-8 w-8 shrink-0" />
          <p className="font-display text-base font-black leading-snug text-ink">Verdien nog {DISTRICT_NEEDS[district] - career.total} bliksems om hier te vliegen.</p>
        </div>
      )}
      <ol className="mt-3 space-y-2">
        {missionsOf(d.id).map((m) => {
          const ok = isMissionOpen(career, m)
          const fresh = ok && !career.done.has(m.id)
          return (
            <li key={m.id}>
              <button type="button" disabled={!ok} onClick={() => onMission(m)} className={`flex min-h-[62px] w-full items-center gap-3 rounded-[12px] border-[3px] border-ink px-3 py-1.5 text-left transition active:translate-x-px active:translate-y-px ${ok ? 'shadow-comic-sm' : 'border-dashed'} ${fresh ? 'bg-comic-yellow' : ok ? 'bg-white' : 'bg-transparent'}`}>
                <KindIcon kind={m.kind} className={`h-9 w-9 shrink-0 ${ok ? '' : 'opacity-40'}`} />
                <span className="min-w-0 flex-1">
                  <span className="comic-heading block text-[21px] leading-tight text-ink">{m.title}</span>
                  <span className="block text-[13px] font-extrabold leading-tight text-ink">{KIND_NAME[m.kind]}{career.best[m.id] !== undefined && m.kind !== 'stroom' ? ` · ${clockWithUnit(career.best[m.id] / 1000)}` : ''}</span>
                </span>
                {ok ? <Bolts got={boltsOf(career, m.id)} size="h-6 w-6" /> : <ComicLockClosed className="h-6 w-6 shrink-0" />}
              </button>
            </li>
          )
        })}
      </ol>
    </Sheet>
  )
}

export function BriefPanel({ mission, career, powers, note, ghost, onFly }: { mission: MissionDef; career: Career; powers: PowerInfo[]; note?: string | null; ghost: boolean; onFly(): void }) {
  const goals = missionGoals(mission)
  const got = boltsOf(career, mission.id)
  const best = career.best[mission.id]
  return (
    <Sheet label={mission.title} tall>
      <p className="flex items-center gap-2 font-display text-sm font-black text-red-text"><KindIcon kind={mission.kind} className="h-6 w-6" />{note ?? `${districtById(mission.district).name} · ${KIND_NAME[mission.kind]}`}</p>
      <h2 className="comic-heading mt-1 text-[40px] leading-[.92] text-ink">{mission.title}</h2>
      <div className="relative mt-3 rounded-[14px] border-[3px] border-ink bg-white px-4 py-3">
        <span className="comic-heading absolute -top-3 left-3 border-[2.5px] border-ink bg-comic-blue px-2 py-0.5 text-sm text-ink">Basis</span>
        {mission.brief.map((line) => <p key={line} className="font-display text-[17px] font-extrabold leading-snug text-ink">{line}</p>)}
      </div>
      <ul className="mt-3 space-y-1.5" aria-label="Doelen">
        {goals.map((g, i) => (
          <li key={g} className="flex items-center gap-2.5 font-display text-base font-black text-ink">
            <BoltMark on={got[i]} className="h-8 w-8 shrink-0" />{g}
          </li>
        ))}
      </ul>
      {best !== undefined && <p className="mt-1.5 text-sm font-extrabold text-ink">Jouw beste tijd: {clockWithUnit(best / 1000)}{ghost ? '. Je schaduw vliegt mee!' : ''}</p>}
      <div className="mt-3.5"><PowerRow powers={powers} compact /></div>
      <div className="sticky bottom-0 mt-3.5 bg-paper pt-1"><BigButton variant="red" onClick={onFly} autoFocus>Vlieg!</BigButton></div>
    </Sheet>
  )
}

interface ResultProps {
  mission: MissionDef
  result: MissionResult
  rewards: FlightRewards & { daily: boolean; dailyCoins: number }
  career: Career
  next: MissionDef | null
  limit: boolean
  unlocked: string | null
  onStar(i: number): void
  onNext(): void
  onAgain(): void
  onReplay(): void
  onPhoto(): void
  onMap(): void
}

export function ResultPanel(p: ResultProps) {
  const { result, mission, rewards } = p
  const goals = missionGoals(mission)
  const [shown, setShown] = useState(0)
  const { onStar } = p
  useEffect(() => {
    const timers = [0, 1, 2].map((i) => window.setTimeout(() => {
      setShown(i + 1)
      if (result.stars[i]) onStar(i)
    }, 500 + i * 480))
    return () => timers.forEach((t) => window.clearTimeout(t))
  }, [result, onStar])
  const coins = rewards.coins + (rewards.daily ? rewards.dailyCoins : 0)
  const xp = rewards.xp + (rewards.daily ? FLIGHT_PAY.dailyXp : 0)
  const all = result.stars.every(Boolean)
  return (
    <Sheet label="Missie gehaald" tall>
      <h2 className="comic-heading text-[42px] leading-[.9] text-ink">{all ? 'Perfecte vlucht!' : 'Missie gehaald!'}</h2>
      <p className="mt-1 font-display text-base font-extrabold leading-snug text-ink">{mission.outro}</p>
      <ul className="mt-3 space-y-1.5">
        {goals.map((g, i) => (
          <li key={g} className={`flex items-center gap-3 rounded-[12px] border-[3px] border-ink px-3 py-1.5 ${shown > i && result.stars[i] ? 'bg-comic-yellow' : 'bg-white'}`}>
            <span className={shown > i && result.stars[i] ? 'flight-stamp' : ''}><BoltMark on={shown > i && result.stars[i]} className="h-10 w-10" /></span>
            <span className="min-w-0 flex-1 font-display text-base font-black leading-tight text-ink">{g}</span>
            {shown > i && rewards.newBolts.includes(i + 1) && <span className="comic-heading -rotate-6 border-2 border-ink bg-comic-red px-1.5 py-0.5 text-sm text-white">Nieuw</span>}
          </li>
        ))}
      </ul>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Fact label="Tijd" value={clockText(result.time)} flag={rewards.record ? 'Record!' : undefined} />
        <Fact label="Stijl" value={String(result.style)} />
        {result.sparkTotal > 0 ? <Fact label="Beste reeks" value={`${result.bestCombo}×`} /> : <Fact label="Trucs" value={String(result.tricks + result.nears)} />}
      </dl>
      {(coins > 0 || xp > 0) && (
        <p className="mt-2.5 text-center font-display text-base font-black text-ink">
          {rewards.daily ? 'Dagvlucht gehaald! ' : ''}Je krijgt {[coins > 0 && `${coins} sterren`, xp > 0 && `${xp} XP`].filter(Boolean).join(' en ')}.
        </p>
      )}
      {p.unlocked && <p className="mt-2 rounded-[10px] border-[3px] border-ink bg-comic-green px-3 py-2 text-center font-display text-base font-black text-ink">Nieuwe wijk open: {p.unlocked}!</p>}
      <div className="mt-3 space-y-2.5">
        {p.limit ? (
          <div className="rounded-[12px] border-[3px] border-ink bg-white p-3 text-center">
            <p className="comic-heading text-2xl text-ink">Tijd voor een pauze!</p>
            <p className="mt-0.5 text-[15px] font-bold text-ink">Goed gevlogen vandaag. Morgen gaat het verhaal verder.</p>
          </div>
        ) : p.next && !all ? (
          <>
            <BigButton variant="red" onClick={p.onNext}>Volgende missie</BigButton>
            <ComicButton variant="yellow" className="w-full text-lg" onClick={p.onAgain}><ReplayIcon />Nog een keer</ComicButton>
          </>
        ) : p.next ? (
          <BigButton variant="red" onClick={p.onNext}>Volgende missie</BigButton>
        ) : (
          <BigButton variant="red" onClick={p.onAgain}>Nog een keer</BigButton>
        )}
        <div className="grid grid-cols-3 gap-2">
          <ComicButton variant="white" className="!px-2" onClick={p.onReplay}><FilmIcon />Film</ComicButton>
          <ComicButton variant="white" className="!px-2" onClick={p.onPhoto}><CameraIcon />Foto</ComicButton>
          <ComicButton variant="white" className="!px-2" onClick={p.onMap}><MapIcon />Kaart</ComicButton>
        </div>
      </div>
    </Sheet>
  )
}

function Fact({ label, value, flag }: { label: string; value: string; flag?: string }) {
  return (
    <div className="relative rounded-[10px] border-[2.5px] border-ink bg-white px-1 py-1.5">
      <dt className="text-xs font-extrabold text-ink">{label}</dt>
      <dd className="parent-num text-[26px] text-ink">{value}</dd>
      {flag && <span className="comic-heading absolute -right-1 -top-2.5 rotate-6 border-2 border-ink bg-comic-green px-1.5 py-0.5 text-xs text-ink">{flag}</span>}
    </div>
  )
}

export function DuelPick({ missions, names, onStart }: { missions: MissionDef[]; names: [string, string]; onStart(m: MissionDef, names: [string, string]): void }) {
  const [pick, setPick] = useState(missions[0])
  const [who, setWho] = useState(names)
  return (
    <Sheet label="Daag iemand uit">
      <h2 className="comic-heading text-[38px] leading-[.92] text-ink">Daag iemand uit</h2>
      <p className="mt-1 font-display text-base font-extrabold leading-snug text-ink">Eerst vlieg jij. Dan geef je het scherm door. De tweede ziet jouw schaduw vliegen.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {([0, 1] as const).map((i) => (
          <label key={i} className="block">
            <span className="mb-1 block text-sm font-black text-ink">Vlieger {i + 1}</span>
            <input value={who[i]} maxLength={12} onChange={(e) => setWho(i ? [who[0], e.target.value] : [e.target.value, who[1]])} className={`min-h-[52px] w-full rounded-[10px] border-[3px] border-ink px-3 font-display text-lg font-black text-ink ${i ? 'bg-comic-blue-soft' : 'bg-comic-yellow'}`} />
          </label>
        ))}
      </div>
      <h3 className="mt-3.5 text-sm font-black text-ink">Welke race?</h3>
      <ul className="mt-1 space-y-1.5" role="radiogroup" aria-label="Race">
        {missions.map((m) => (
          <li key={m.id}>
            <button type="button" role="radio" aria-checked={pick.id === m.id} onClick={() => setPick(m)} className={`flex min-h-[52px] w-full items-center gap-3 rounded-[10px] border-[3px] border-ink px-3 text-left ${pick.id === m.id ? 'bg-comic-yellow shadow-comic-sm' : 'bg-white'}`}>
              <KindIcon kind={m.kind} className="h-7 w-7" /><span className="comic-heading text-xl text-ink">{m.title}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="sticky bottom-0 mt-3.5 bg-paper pt-1"><BigButton variant="red" onClick={() => onStart(pick, [who[0].trim() || 'Vlieger 1', who[1].trim() || 'Vlieger 2'])}>Start het duel</BigButton></div>
    </Sheet>
  )
}

export function DuelTurn({ names, times, mission, onFly, onRematch, onHome }: { names: [string, string]; times: number[]; mission: MissionDef; onFly(): void; onRematch(): void; onHome(): void }) {
  if (times.length < 2) {
    const i = times.length
    return (
      <Sheet label="Duel">
        <p className="font-display text-sm font-black text-red-text">Duel · {mission.title}</p>
        <h2 className="comic-heading mt-1 text-[42px] leading-[.92] text-ink">{i ? `Nu is ${names[1]} aan de beurt` : `${names[0]} begint`}</h2>
        {i === 1 && <p className="mt-2 font-display text-lg font-extrabold leading-snug text-ink">{names[0]} deed er {clockText(times[0])} seconden over. Geef het scherm door!</p>}
        <div className="mt-4"><BigButton variant="red" onClick={onFly}>{names[i]}, vlieg!</BigButton></div>
      </Sheet>
    )
  }
  const win = times[0] === times[1] ? -1 : times[0] < times[1] ? 0 : 1
  const gap = Math.abs(times[0] - times[1])
  return (
    <Sheet label="Uitslag">
      <h2 className="comic-heading text-[42px] leading-[.92] text-ink">{win < 0 ? 'Gelijkspel!' : `${names[win as 0 | 1]} wint!`}</h2>
      <p className="mt-1 font-display text-base font-extrabold text-ink">{win < 0 ? 'Precies even snel. Ongelofelijk!' : gap < 2 ? `Met maar ${nl1(gap)} seconde verschil. Spannend!` : `Met ${nl1(gap)} seconden verschil.`}</p>
      <ol className="mt-3 space-y-2">
        {[0, 1].sort((a, b) => times[a] - times[b]).map((i, place) => (
          <li key={i} className={`flex items-center justify-between rounded-[12px] border-[3px] border-ink px-4 py-3 ${place ? 'bg-white' : 'bg-comic-yellow shadow-comic-sm'}`}>
            <span className="comic-heading text-2xl text-ink">{place + 1}. {names[i]}</span>
            <span className="parent-num text-2xl text-ink">{clockText(times[i])}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 space-y-2.5">
        <BigButton variant="red" onClick={onRematch}>Revanche!</BigButton>
        <ComicButton variant="white" className="w-full" onClick={onHome}>Klaar</ComicButton>
      </div>
    </Sheet>
  )
}

const ASSIST: Array<[Assist, string, string]> = [
  ['veel', 'Veel hulp', 'De cape stuurt een beetje mee'],
  ['normaal', 'Beetje hulp', 'Jij stuurt, de cape past op'],
  ['uit', 'Geen hulp', 'Alles zelf doen'],
]

export function SettingsPanel({ settings, tierName, onChange, onSound, onBack }: { settings: FlightSettings; tierName: string; onChange(s: FlightSettings): void; onSound(): void; onBack(): void }) {
  const [sound, setSound] = useState(soundEnabled())
  const [voice, setVoice] = useState(voiceEnabled())
  const [music, setMusic] = useState(getBusVolume('music'))
  const [sfx, setSfx] = useState(getBusVolume('sfx'))
  const qualities: Array<[FlightSettings['quality'], string]> = [['auto', 'Vanzelf'], [0, 'Zuinig'], [1, 'Normaal'], [2, 'Hoog'], [3, 'Ultra']]
  return (
    <Sheet label="Instellingen">
      <h2 className="comic-heading text-[36px] leading-none text-ink">Instellingen</h2>
      <fieldset className="mt-3">
        <legend className="mb-1 font-display text-base font-black text-ink">Hulp bij het vliegen</legend>
        <div className="space-y-1.5">
          {ASSIST.map(([id, name, info]) => (
            <button key={id} type="button" aria-pressed={settings.assist === id} onClick={() => onChange({ ...settings, assist: id })} className={`flex min-h-[54px] w-full flex-col justify-center rounded-[10px] border-[3px] border-ink px-3 text-left ${settings.assist === id ? 'bg-comic-yellow shadow-comic-sm' : 'bg-white'}`}>
              <span className="font-display text-base font-black leading-tight text-ink">{name}</span>
              <span className="text-[13px] font-bold leading-tight text-ink">{info}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 divide-y-2 divide-line-soft">
        <Row label="Geluid"><Switch aria-label="Geluid" checked={sound} onChange={(v) => { setSoundEnabled(v); setSound(v); onSound() }} /></Row>
        {sound && <Row label="Muziek"><Slide label="Muziek" value={music} onChange={(v) => { setBusVolume('music', v); setMusic(v); onSound() }} /></Row>}
        {sound && <Row label="Effecten"><Slide label="Effecten" value={sfx} onChange={(v) => { setBusVolume('sfx', v); setSfx(v); onSound() }} /></Row>}
        <Row label="Basis praat hardop"><Switch aria-label="Basis praat hardop" checked={voice} onChange={(v) => { setVoiceEnabled(v); setVoice(v) }} /></Row>
        <Row label="Tekst van Basis in beeld"><Switch aria-label="Tekst van Basis in beeld" checked={settings.captions} onChange={(v) => onChange({ ...settings, captions: v })} /></Row>
        <Row label="Omhoog en omlaag omdraaien"><Switch aria-label="Omhoog en omlaag omdraaien" checked={settings.invert} onChange={(v) => onChange({ ...settings, invert: v })} /></Row>
        <Row label="Linkshandig"><Switch aria-label="Linkshandig" checked={settings.leftHanded} onChange={(v) => onChange({ ...settings, leftHanded: v })} /></Row>
      </div>
      <fieldset className="mt-3">
        <legend className="mb-1 font-display text-base font-black text-ink">Beeld <span className="font-bold">(nu: {tierName})</span></legend>
        <div className="grid grid-cols-5 gap-1.5">
          {qualities.map(([id, name]) => (
            <button key={String(id)} type="button" aria-pressed={settings.quality === id} onClick={() => onChange({ ...settings, quality: id })} className={`min-h-[48px] rounded-[8px] border-[2.5px] border-ink px-0.5 font-display text-[12px] font-black text-ink ${settings.quality === id ? 'bg-comic-yellow' : 'bg-white'}`}>{name}</button>
          ))}
        </div>
      </fieldset>
      <p className="mt-3 text-[13px] font-bold leading-snug text-ink">Toetsenbord: pijltjes sturen, spatie is boost, X is zap, C is truc, V is superkracht, P is pauze. Een spelcontroller werkt ook.</p>
      <div className="mt-3"><ComicButton variant="red" className="w-full text-xl" onClick={onBack}>Klaar</ComicButton></div>
    </Sheet>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex min-h-[52px] items-center justify-between gap-3 py-1"><span className="font-display text-[15px] font-black text-ink">{label}</span>{children}</div>
}

function Slide({ label, value, onChange }: { label: string; value: number; onChange(v: number): void }) {
  return <input type="range" aria-label={label} min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flight-range h-12 w-40" />
}

export function PausePanel({ mission, onResume, onAgain, onPhoto, onSettings, onQuit }: { mission: MissionDef | null; onResume(): void; onAgain(): void; onPhoto(): void; onSettings(): void; onQuit(): void }) {
  return (
    <Sheet label="Pauze">
      <h2 className="comic-heading text-[44px] leading-none text-ink">Pauze</h2>
      <p className="mt-1 font-display text-base font-extrabold text-ink">{mission ? mission.title : 'Vrij vliegen'}</p>
      <div className="mt-4 space-y-2.5">
        <BigButton variant="red" onClick={onResume} autoFocus>Verder vliegen</BigButton>
        {mission && <ComicButton variant="yellow" className="w-full text-lg" onClick={onAgain}><ReplayIcon />Opnieuw beginnen</ComicButton>}
        <ComicButton variant="white" className="w-full text-lg" onClick={onPhoto}><CameraIcon />Foto maken</ComicButton>
        <ComicButton variant="white" className="w-full text-lg" onClick={onSettings}>Instellingen</ComicButton>
        <ComicButton variant="white" className="w-full text-lg" onClick={onQuit}><ComicCross className="h-6 w-6" />Stoppen</ComicButton>
      </div>
    </Sheet>
  )
}
