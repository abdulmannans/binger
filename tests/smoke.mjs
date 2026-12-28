// Run via npm test with Node 22+.
import assert from 'node:assert/strict'
import { fetchNodeRequestHandler } from 'node-mock-http'
import './catalog.mjs'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const dir = mkdtempSync(join(tmpdir(), 'bw-test-'))
const inviteCode = randomUUID()
Object.assign(process.env, {
  NUXT_TMDB_API_KEY: 'fixture', NUXT_SESSION_SECRET: randomUUID(), NUXT_INVITE_CODE: inviteCode,
  NUXT_DATABASE_URL: 'file:' + join(dir, 'test.db'),
})
const { listener } = await import('../.output/server/index.mjs')
const fetch = (path, init) => fetchNodeRequestHandler(listener, path, init)
let cookie = ''
async function call(path, body, status = 200, method = body ? 'POST' : 'GET') {
  const response = await fetch('/api/' + path, {
    method, headers: { cookie, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const data = await response.json()
  assert.equal(response.status, status, path + ': ' + JSON.stringify(data))
  if (path === 'auth/register') cookie = response.headers.getSetCookie().at(-1).split(';')[0]
  return data
}
async function register(name) {
  cookie = ''
  await call('auth/register', { email: name + '@example.org', displayName: name, password: randomUUID(), inviteCode })
}
try {
  const tv = { mediaType: 'tv', tmdbId: 1 }
  const movie = { mediaType: 'movie', tmdbId: 1 }
  await call('library/history', { titles: [tv] }, 401)
  await register('Tester')
  for (const path of ['/picks', '/discover', '/history', '/lists']) {
    const page = await fetch(path, { headers: { cookie }, redirect: 'manual' })
    assert.equal(page.status, 200, path)
    assert.match(await page.text(), /Smart picks/)
  }
  assert.equal((await call('discover?tab=anime&genreId=18')).results[0].tmdbId, 4)
  const picks = async (mode = 'all') => (await call('recommendations/for-you?mode=' + mode)).results
  assert.equal((await picks()).length, 4)
  await call('library/history', { titles: Array(6).fill(tv) }, 400)
  const history = await call('library/history', { titles: [tv, tv] })
  assert.equal(history.added, 1)
  assert.equal((await call('library/history', { titles: [tv] })).added, 0)
  const items = async id => (await call('lists/' + id)).list.items
  assert.equal((await items(history.id))[0].status, '')
  assert.deepEqual((await items(history.id))[0].genres, ['Animation'])
  const ranked = await picks()
  assert(ranked.slice(0, 3).some(t => t.mediaType === 'movie'))
  assert(ranked.slice(0, 3).some(t => t.tmdbId === 2))
  assert.match(ranked[0].reason, /history.*Example 1/)
  assert(!ranked.some(t => t.tmdbId === 1 && t.mediaType === 'tv'))
  assert(ranked.some(t => t.tmdbId === 1 && t.mediaType === 'movie'))
  await call('recommendations/pass', { ...tv, tmdbId: 2, genres: ['Animation'] })
  assert.equal((await picks('anime')).length, 0)
  await call('recommendations/pass', { ...tv, tmdbId: 2, undo: true })
  assert.equal((await picks('anime')).length, 1)
  const { id, itemIds } = await call('recommendations/list', { name: 'Weekend', picks: [movie, tv] })
  await call('lists/' + id + '/items', movie, 409)
  await call('lists/' + id + '/reorder', { ids: [itemIds[0], itemIds[0]] }, 400)
  await call('lists/' + id + '/reorder', { ids: [...itemIds].reverse() })
  assert.deepEqual((await items(id)).map(i => i.id), [...itemIds].reverse())
  await call('items/' + itemIds[0], { notes: 'retain me' }, 200, 'PATCH')
  await call('items/' + itemIds[0], { userRating: 9 }, 200, 'PATCH')
  assert.equal((await items(id))[1].notes, 'retain me')
  await call('lists/' + id, undefined, 200, 'DELETE')
  assert.deepEqual((await call('library/keys')).keys, ['tv:1'])
  await register('TesterTwo')
  await call('lists/' + history.id, undefined, 404)
  assert.equal((await picks()).length, 4)
  assert.notEqual((await call('library/history', { titles: [tv] })).id, history.id)
  console.log('Passed SSR, import, access control, mixed picks, swipe, duplicate, ordering and update checks')
}
finally {
  rmSync(dir, { recursive: true, force: true })
}
