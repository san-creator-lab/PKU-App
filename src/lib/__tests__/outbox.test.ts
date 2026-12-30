import { describe, expect, it } from 'vitest'
import { isNetworkError } from '../outbox'

describe('isNetworkError: try again later, or refused for good', () => {
  it.each([
    ['fetch in the browser', new TypeError('Failed to fetch')],
    ['Safari', new TypeError('Load failed')],
    ['a plain Supabase object', { message: 'TypeError: Failed to fetch', details: '', hint: '', code: '' }],
    ['a token that ran out', { message: 'JWT expired', code: 'PGRST301' }],
    ['signed out', new Error('not_authenticated')],
    ['a sign-in that ran out', { message: 'permission denied for table profiles', code: '42501' }],
    ['a connection that hangs', { message: 'TimeoutError: signal timed out', code: '' }],
    ['server trouble', { message: 'oops', status: 503 }],
  ])('keeps the log for %s', (_, err) => {
    expect(isNetworkError(err)).toBe(true)
  })

  it.each([
    ['a rule in the database', { message: 'violates check constraint', code: '23514' }],
    ['no access', { message: 'new row violates row-level security policy', code: '42501' }],
    ['nothing', undefined],
  ])('does not retry %s', (_, err) => {
    expect(isNetworkError(err)).toBe(false)
  })
})
