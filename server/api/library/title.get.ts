export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const query = getQuery(event)
  const tmdbId = String(query.tmdbId ?? '')
  const mediaType = String(query.mediaType ?? '')

  if (!tmdbId || (mediaType !== 'movie' && mediaType !== 'tv')) {
    throw createError({ statusCode: 400, statusMessage: 'tmdbId and mediaType are required' })
  }

  await ensureSchema()
  const result = await db().execute({
    sql: `SELECT items.*, lists.name AS list_name FROM items JOIN lists ON lists.id = items.list_id
          WHERE items.user_id = ? AND items.tmdb_id = ? AND items.media_type = ?`,
    args: [user.userId, tmdbId, mediaType],
  })
  return { items: result.rows.map(row => ({ ...toLibraryItem(toItem(row)), listName: String(row.list_name) })) }
})
