import { describe, expect, it } from 'vitest'
import { autopilot, FlightGame } from '../sim/game'
import type { HeroAbilities } from '../sim/hero'
import { buildLayout, coastDistance, inlandWater, nearestSolid, terrainHeight } from '../sim/layout'
import { MISSIONS, missionCorridors, PAGES } from '../sim/missions'

const world = buildLayout(missionCorridors())
/** An empty diary: no power-ups at all. Playing must never depend on logging. */
const bare: HeroAbilities = { boots: false, shield: false, magnet: false, extraHeart: false, superCharges: 0 }

const fly = (id: string, skill: number, limit = 420) => {
  const mission = MISSIONS.find((m) => m.id === id)!
  const game = new FlightGame(world, mission, bare, 'veel')
  game.begin()
  let bonks = 0
  const steps = limit * 60
  for (let i = 0; i < steps && !game.result; i++) {
    game.step(1 / 60, autopilot(game, skill))
    bonks += game.events.filter((e) => e.type === 'bonk').length
  }
  return { game, bonks }
}

describe('flight missions', () => {
  it('has 6 districts with 5 missions and unique ids', () => {
    expect(MISSIONS).toHaveLength(30)
    expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(30)
    expect(PAGES).toHaveLength(24)
  })

  it.each(MISSIONS.map((m) => [m.id, m.title] as const))('%s "%s" can be finished without any power-up', (id) => {
    const { game, bonks } = fly(id, 1)
    if (process.env.FLIGHT_REPORT) {
      const r = game.result
      console.log(`${id}\t${game.mission!.kind}\t${r ? r.time.toFixed(1) : 'STUCK ' + game.progress + '/' + game.total}\tstars ${r?.stars.map((s) => (s ? '*' : '-')).join('')}\tsparks ${r?.sparks}/${r?.sparkTotal}\thits ${game.hits}\tbonks ${bonks}\tpenalty ${game.penalty}\tlen ${game.course?.length.toFixed(0) ?? '-'}\tgoal ${game.mission!.times?.join('/')}`)
    }
    expect(game.result).not.toBeNull()
    // a clean run by a decent pilot earns the time star, so the goals are fair
    if (game.mission!.kind !== 'stroom') expect(game.result!.stars[1]).toBe(true)
  })

  it('keeps every ring, lamp, person and page out of solid walls', () => {
    const spots = MISSIONS.flatMap((m) => {
      const game = new FlightGame(world, m, bare, 'uit')
      return [...game.gates.map((g) => ({ id: m.id, p: g.p, r: 6 })), ...game.lamps.map((l) => ({ id: m.id, p: l.p, r: 3 })), ...game.people.map((q) => ({ id: m.id, p: q.p, r: 1 })), { id: m.id, p: m.start, r: 6 }]
    }).concat(PAGES.map((q) => ({ id: `page-${q.id}`, p: q.p, r: 2 })))
    const blocked = spots.filter(({ p, r }) => nearestSolid(world, p.x, p.y, p.z, 20).distance < r || p.y < Math.max(0, terrainHeight(p.x, p.z)) + 0.5)
    expect(blocked.map((b) => `${b.id} @ ${b.p.x.toFixed(0)},${b.p.y.toFixed(0)},${b.p.z.toFixed(0)}`)).toEqual([])
    // sailors float on water
    for (const q of MISSIONS.find((m) => m.id === 's2-7')!.people!.spots) {
      expect(Math.min(coastDistance(q.x, q.z), inlandWater(q.x, q.z))).toBeLessThan(0)
    }
  })
})
