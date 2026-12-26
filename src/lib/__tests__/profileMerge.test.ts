import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Profile } from '../backend/types'
import { earned, type DeviceDiary } from '../deviceDiary'
import { parseGear, type Gear } from '../economy'
import { rebase } from '../profileMerge'

const TODAY = '2026-12-26'
const at = (iso: string) => vi.setSystemTime(new Date(`${iso}T09:00:00`))

const profile = (extra: Partial<Profile> = {}, gear: Partial<Gear> = {}): Profile =>
  ({
    id: 'h', family_id: 'f', role: 'hero', display_name: 'Held', xp: 100, avatar_level: 2, coins: 50, game_tokens: 2,
    daily_protein_limit: 8, streak_current: 3, streak_best: 5, streak_shields: 1, streak_last_date: '2026-12-24',
    shields_refilled_on: '2026-12-21', language: 'nl', created_at: '', updated_at: '', ...extra,
    gear: gear as unknown as Profile['gear'],
  }) as Profile
const daily = (extra: Partial<Gear['daily']> = {}, date = TODAY) => ({ ...parseGear(null).daily, date, ...extra })

/** What a device writes: a change worked out on the profile it had. */
function write(base: Profile, change: (p: Profile, g: Gear) => [Partial<Profile>, Partial<Gear>?], op = crypto.randomUUID()) {
  const [patch, gear] = change(base, parseGear(base))
  const full = gear ? { ...patch, gear: { ...parseGear(base), ...gear } as unknown as Profile['gear'] } : patch
  return (theirs: Profile): Profile => ({ ...theirs, ...rebase(theirs, full, { op, base }) })
}
const drink = (p: Profile, g: Gear): [Partial<Profile>, Partial<Gear>] => [
  { xp: p.xp + 10, coins: p.coins + 5 },
  {
    daily: { ...g.daily, potionsTaken: g.daily.potionsTaken + 1 },
    dailyLog: { ...g.dailyLog, [g.daily.date]: { ...g.dailyLog[g.daily.date], potions: g.daily.potionsTaken + 1 } },
    stats: { ...g.stats, potionsTotal: g.stats.potionsTotal + 1 },
  },
]

describe('rebase: several devices change the same hero', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    at(TODAY)
  })
  afterEach(() => vi.useRealTimers())

  it('leaves a write alone when nobody came in between', () => {
    const base = profile({}, { owned: ['cape_rood'], equipped: { cape: 'cape_rood' } })
    const after = write(base, (p) => [{ xp: p.xp + 20, coins: p.coins - 30 }, { owned: ['cape_rood', 'pet_uil'] }])(base)
    expect(after).toMatchObject({ xp: 120, coins: 20 })
    expect(parseGear(after)).toMatchObject({ owned: ['cape_rood', 'pet_uil'], equipped: { cape: 'cape_rood' } })
  })

  it('adds up what a parent logged and what the child earned, in any order', () => {
    const base = profile()
    const parent = write(base, (p) => [{ xp: p.xp + 25, coins: p.coins + 8, game_tokens: p.game_tokens + 1 }])
    const child = write(base, (p, g) => [
      { xp: p.xp + 60, coins: p.coins + 12 },
      { daily: { ...g.daily, playSecondsToday: 300 }, stats: { ...g.stats, coinsEarned: 12, hiscore: 210 } },
    ])
    for (const after of [parent(child(base)), child(parent(base))]) {
      expect(after).toMatchObject({ xp: 185, coins: 70, game_tokens: 3 })
      expect(parseGear(after)).toMatchObject({ daily: { playSecondsToday: 300 }, stats: { hiscore: 210 } })
    }
  })

  it('never loses a superdrankje', () => {
    const base = profile({}, { daily: daily() })
    const both = write(base, drink)(write(base, drink)(base))
    expect(parseGear(both).daily.potionsTaken).toBe(2)
    expect(parseGear(both).dailyLog[TODAY].potions).toBe(2)
    expect(parseGear(both).stats.potionsTotal).toBe(2)
  })

  it('puts a drink that waited overnight on the day it was taken', () => {
    const base = profile({}, { daily: daily({ potionsTaken: 1 }), dailyLog: { [TODAY]: { potions: 1 } } })
    const second = write(base, drink)
    at('2026-12-27')
    const morning = write(base, drink)(base) // the first of the new day, on another device
    const after = parseGear(second(morning))
    expect(after.dailyLog[TODAY].potions).toBe(2)
    expect(after.daily).toMatchObject({ date: '2026-12-27', potionsTaken: 1 })
  })

  it('does not add a write twice when its answer got lost', () => {
    const base = profile()
    const log = write(base, (p) => [{ coins: p.coins + 5 }])
    expect(log(log(base)).coins).toBe(55)
  })

  it('closes a day once, and refills a shield once', () => {
    const base = profile({ streak_shields: 0 })
    const morning = write(base, (p) => [{
      streak_current: 4, streak_best: 5, streak_last_date: '2026-12-25', shields_refilled_on: '2026-12-21',
      streak_shields: 0, xp: p.xp + 50, coins: p.coins + 15,
    }, {}])
    const again = write(base, (p) => [{
      streak_current: 4, streak_best: 5, streak_last_date: '2026-12-25', shields_refilled_on: '2026-12-21',
      streak_shields: 0, xp: p.xp + 50, coins: p.coins + 15,
    }, {}])
    expect(again(morning(base))).toMatchObject({ streak_current: 4, xp: 150, coins: 65 })

    const refill = () => write(base, () => [{ streak_current: 3, streak_last_date: '2026-12-24', shields_refilled_on: '2026-12-28', streak_shields: 1 }])
    expect(refill()(base).streak_shields).toBe(1)
    expect(refill()(refill()(base)).streak_shields).toBe(1)
  })

  it('keeps every choice: gear per slot, parent settings, a signed-off day', () => {
    const base = profile({}, { owned: ['cape_rood', 'pet_uil'], equipped: { pet: 'pet_uil' }, dailyLog: { '2026-12-25': { potions: 1 } } })
    const child = write(base, () => [{}, { equipped: { cape: 'cape_rood' } }])
    const parent = write(base, () => [{ daily_protein_limit: 9 }, { potionTarget: 3, dailyLog: { '2026-12-25': { potions: 1, approved: true } } }])
    for (const after of [parent(child(base)), child(parent(base))]) {
      expect(Number(after.daily_protein_limit)).toBe(9)
      expect(parseGear(after)).toMatchObject({ equipped: { cape: 'cape_rood' }, potionTarget: 3 })
      expect(parseGear(after).equipped.pet).toBeUndefined()
      expect(parseGear(after).dailyLog['2026-12-25']).toEqual({ potions: 1, approved: true })
    }
  })

  it('takes a log back without going below zero', () => {
    const base = profile({ coins: 6 })
    const undo = write(base, (p) => [{ coins: p.coins - 5 }])
    const shop = write(base, (p) => [{ coins: p.coins - 6 }])
    expect(undo(shop(base)).coins).toBe(0)
  })

  it('keeps named and laid-out meals of two devices of one parent', () => {
    const items = [{ key: '', name: 'Pasta', per100: 1, perServing: 2, serving: '', category: null, emoji: null, source: 'library' as const, amount: { kind: 'portion' as const, qty: 1 } }]
    const meal = (name: string) => ({ name, items, at: '2026-12-26T08:00:00Z' })
    const base = profile({ role: 'sidekick' }, { meals: [meal('Pastadag')], plan: { [TODAY]: { lunch: { items, at: 'a' } } } })
    const phone = write(base, () => [{}, { meals: [meal('Soepdag'), meal('Pastadag')], plan: { [TODAY]: { lunch: { items, at: 'a' }, dinner: { items, at: 'b' } } } }])
    const tablet = write(base, () => [{}, { meals: [meal('Rijstdag'), meal('Pastadag')], plan: { '2026-12-27': { breakfast: { items, at: 'c' } }, [TODAY]: { lunch: { items, at: 'a' } } } }])
    const after = parseGear(tablet(phone(base)))
    expect(after.meals?.map((m) => m.name).sort()).toEqual(['Pastadag', 'Rijstdag', 'Soepdag'])
    expect(Object.keys(after.plan?.[TODAY] ?? {}).sort()).toEqual(['dinner', 'lunch'])
    expect(after.plan?.['2026-12-27']?.breakfast).toBeDefined()
  })
})

describe('earned: the hero of this device joins the family', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    at(TODAY)
  })
  afterEach(() => vi.useRealTimers())

  const old = profile(
    { id: 'old', xp: 900, coins: 240, daily_protein_limit: 7.5, streak_current: 6, streak_best: 9 },
    { owned: ['pet_draak'], equipped: { pet: 'pet_draak' }, potionTarget: 3, dailyLog: { '2026-12-25': { potions: 3 } } },
  )
  const diary = { id: 'fam-old', hero: old } as DeviceDiary
  const fresh = profile({ xp: 15, coins: 10, streak_current: 0, streak_best: 0, streak_last_date: null, shields_refilled_on: null }, { stats: { ...parseGear(null).stats, coinsEarned: 10 } })

  it('adds everything to what the new hero already has, once', () => {
    const [patch, since] = earned(diary, fresh)
    const after = { ...fresh, ...rebase(fresh, patch, since) }
    expect(after).toMatchObject({ xp: 915, coins: 250, daily_protein_limit: 7.5, streak_current: 6, streak_best: 9, streak_shields: 1, streak_last_date: '2026-12-24' })
    expect(parseGear(after)).toMatchObject({ owned: ['pet_draak'], equipped: { pet: 'pet_draak' }, potionTarget: 3, moved: ['fam-old'] })
    expect(parseGear(after).dailyLog['2026-12-25'].potions).toBe(3)
    expect(rebase(after, patch, since)).toBeNull()
  })

  it('leaves a budget and a streak alone that are further along here', () => {
    const [patch] = earned(diary, { ...fresh, daily_protein_limit: 9, streak_last_date: '2026-12-25', streak_current: 1 })
    expect(patch.daily_protein_limit).toBeUndefined()
    expect(patch.streak_current).toBeUndefined()
    expect(patch.streak_best).toBe(9)
  })
})
