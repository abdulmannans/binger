import type { MediaType } from '#shared/types'

// One stable list per account, including after a rename or simultaneous imports.
export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const { titles } = await readBody<{ titles?: { tmdbId: number, mediaType: MediaType }[] }>(event) ?? {}
  if (!Array.isArray(titles) || !titles.length || titles.length > 5
    || titles.some(t => !Number.isSafeInteger(t?.tmdbId) || t.tmdbId < 1 || !['tv', 'movie'].includes(t.mediaType))) {
    throw createError({ statusCode: 400, statusMessage: 'Choose one to five titles per batch.' })
  }
  const cards = await Promise.all(titles.map(t => getTitleCard(t.mediaType, t.tmdbId)))
  const id = historyListId(userId)
  await ensureSchema()
  const results = await db().batch([{
    sql: 'INSERT OR IGNORE INTO lists (id, user_id, name, description, created_at) VALUES (?, ?, ?, ?, ?)',
    args: [id, userId, 'Crunchyroll history', 'Titles you started on Crunchyroll. Set the status for each series as you go.', new Date().toISOString()],
  }, ...cards.map(card => itemInsert({ ...savedTitle(id, userId, card), status: '' }))], 'write')
  return { id, added: results.slice(1).reduce((count, r) => count + r.rowsAffected, 0) }
})
