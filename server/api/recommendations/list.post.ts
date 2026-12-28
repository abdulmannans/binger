import type { MediaType } from '#shared/types'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const body = await readBody<{ name: string, picks: { mediaType: MediaType, tmdbId: number }[] }>(event)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const picks = body?.picks
  if (!name || name.length > 100 || !Array.isArray(picks) || !picks.length || picks.length > 5
    || picks.some(p => !Number.isSafeInteger(p?.tmdbId) || p.tmdbId < 1)
    || new Set(picks.map(p => p.mediaType + ':' + p.tmdbId)).size !== picks.length) {
    throw createError({ statusCode: 400, statusMessage: 'Choose a list name and one to five different titles.' })
  }
  const titles = await Promise.all(picks.map(p => getTitleDetails(parseMediaType(p.mediaType), p.tmdbId)))
  await ensureSchema()
  const id = newId()
  const items = titles.map(title => savedTitle(id, userId, title))
  await db().batch([{
    sql: 'INSERT INTO lists (id, user_id, name, description, created_at) VALUES (?, ?, ?, ?, ?)',
    args: [id, userId, name, 'Created from your picks', new Date().toISOString()],
  }, ...items.map(itemInsert)], 'write')
  return { id, itemIds: items.map(item => item.id) }
})
