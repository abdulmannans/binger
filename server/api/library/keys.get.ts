export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  await ensureSchema()
  const { rows: items } = await db().execute({
    sql: 'SELECT DISTINCT media_type, tmdb_id FROM items WHERE user_id = ?',
    args: [user.userId],
  })
  const keys = [...new Set(items.map(item => `${item.media_type}:${item.tmdb_id}`))]
  return { keys }
})
