import { beforeEach, describe, expect, it } from 'vitest'
import type { Profile } from '../backend/types'
import { ProfileSync } from '../profileSync'

const row = (coins: number, updated_at: string, extra: Partial<Profile> = {}) =>
  ({ id: 'h', coins, xp: 0, updated_at, ...extra }) as Profile
const T = (n: number) => `2026-12-24T10:00:00.00${n}Z`

describe('ProfileSync', () => {
  let sync: ProfileSync
  beforeEach(() => {
    sync = new ProfileSync()
  })

  it('ignores the echo of an earlier write once a later one is stored', () => {
    const a = sync.begin('h', { coins: 1 })
    sync.settle('h', a, row(1, T(1)))
    const b = sync.begin('h', { coins: 2 })
    sync.settle('h', b, row(2, T(2)))
    expect(sync.incoming(row(1, T(1)))).toBeNull()
    expect(sync.incoming(row(2, T(2)))).toBeNull()
  })

  it('keeps a write that is still under way on top of its predecessor', () => {
    sync.begin('h', { coins: 1 })
    sync.begin('h', { coins: 2 })
    expect(sync.incoming(row(1, T(1)))?.coins).toBe(2)
  })

  it('takes a change from another device, with the open write on top', () => {
    sync.begin('h', { coins: 5 })
    expect(sync.incoming(row(0, T(3), { xp: 40 }))).toMatchObject({ coins: 5, xp: 40 })
  })

  it('takes newer rows when nothing is open', () => {
    expect(sync.incoming(row(1, T(1)))?.coins).toBe(1)
    expect(sync.incoming(row(7, T(2)))?.coins).toBe(7)
  })

  it('holds offline writes until the outbox is empty', () => {
    const a = sync.begin('h', { coins: 9 })
    sync.queue('h', a)
    expect(sync.incoming(row(1, T(1)))?.coins).toBe(9)
    sync.releaseQueued()
    expect(sync.incoming(row(3, T(2)))?.coins).toBe(3)
  })

  it('drops a refused write', () => {
    const a = sync.begin('h', { coins: 9 })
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
