import { beforeEach, describe, expect, it } from 'vitest'
import type { Profile } from '../backend/types'
import type { Since } from '../profileMerge'
import { ProfileSync } from '../profileSync'

const row = (coins: number, updated_at: string, extra: Partial<Profile> = {}) =>
  ({ id: 'h', coins, xp: 0, updated_at, ...extra }) as Profile
/** A write made with `coins` stars in front of it. */
const from = (coins: number): Since => ({ op: crypto.randomUUID(), base: row(coins, T(0)) })
const T = (n: number) => `2026-12-24T10:00:00.00${n}Z`

describe('ProfileSync', () => {
  let sync: ProfileSync
  beforeEach(() => {
    sync = new ProfileSync()
  })

  it('ignores the echo of an earlier write once a later one is stored', () => {
    const a = sync.begin('h', { coins: 1 }, from(0))
    sync.settle('h', a, row(1, T(1)))
    const b = sync.begin('h', { coins: 2 }, from(1))
    sync.settle('h', b, row(2, T(2)))
    expect(sync.incoming(row(1, T(1)))).toBeNull()
    expect(sync.incoming(row(2, T(2)))).toBeNull()
  })

  it('keeps a write that is still under way on top of its predecessor', () => {
    const first = from(0)
    sync.begin('h', { coins: 1 }, first)
    sync.begin('h', { coins: 2 }, from(1))
    const echo = row(1, T(1), { gear: { writes: [first.op] } as unknown as Profile['gear'] })
    expect(sync.incoming(echo)?.coins).toBe(2)
  })

  it('takes a change from another device, with the open write on top', () => {
    sync.begin('h', { coins: 5 }, from(0))
    expect(sync.incoming(row(3, T(3), { xp: 40 }))).toMatchObject({ coins: 8, xp: 40 })
  })

  it('takes newer rows when nothing is open', () => {
    expect(sync.incoming(row(1, T(1)))?.coins).toBe(1)
    expect(sync.incoming(row(7, T(2)))?.coins).toBe(7)
  })

  it('holds offline writes until the outbox is empty', () => {
    const a = sync.begin('h', { coins: 9 }, from(0))
    sync.queue('h', a)
    expect(sync.incoming(row(1, T(1)))?.coins).toBe(10)
    sync.releaseQueued()
    expect(sync.incoming(row(3, T(2)))?.coins).toBe(3)
  })

  it('shows what the server made of it, unless something newer is up', () => {
    const a = sync.begin('h', { coins: 5 }, from(0))
    expect(sync.settle('h', a, row(12, T(2)))?.coins).toBe(12)
    const b = sync.begin('h', { coins: 13 }, from(12))
    sync.incoming(row(20, T(4)))
    expect(sync.settle('h', b, row(13, T(3)))).toBeNull()
  })

  it('drops a refused write', () => {
    const a = sync.begin('h', { coins: 9 }, from(0))
    sync.settle('h', a)
    expect(sync.incoming(row(1, T(1)))?.coins).toBe(1)
  })

  it('orders Postgres microseconds and different notations', () => {
    expect(sync.incoming(row(1, '2026-12-24T10:00:00.123456+00:00'))?.coins).toBe(1)
    expect(sync.incoming(row(2, '2026-12-24T10:00:00.123457+00:00'))?.coins).toBe(2)
    expect(sync.incoming(row(3, '2026-12-24T10:00:00.123Z'))).toBeNull()
    expect(sync.incoming(row(4, '2026-12-24T11:00:01.1+01:00'))?.coins).toBe(4)
  })
})
