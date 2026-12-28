export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const body = await readBody(event)
  await ensureSchema()
  const type = parseMediaType(body?.mediaType)
  const id = Number(body?.tmdbId)
  if (!Number.isSafeInteger(id) || id < 1) throw createError({ statusCode: 400, statusMessage: 'Invalid title' })
  if (body.undo === true) {
    await db().execute({
      sql: 'DELETE FROM passes WHERE user_id = ? AND media_type = ? AND tmdb_id = ?',
      args: [userId, type, String(id)],
    })
  }
  else {
    const genres = Array.isArray(body.genres)
      ? body.genres.filter((g: unknown) => typeof g === 'string' && g.length <= 60).slice(0, 8) : []
    await db().execute({
      sql: 'INSERT OR REPLACE INTO passes (user_id, media_type, tmdb_id, genres, passed_at) VALUES (?, ?, ?, ?, ?)',
      args: [userId, type, String(id), JSON.stringify(genres), new Date().toISOString()],
    })
  }
  return { ok: true }
})
