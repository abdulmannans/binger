import type { WatchStatus } from '#shared/types'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const listId = getRouterParam(event, 'id')
  if (!listId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing list id' })
  }

  const list = await findListById(listId)
  if (!list || list.user_id !== user.userId) {
    throw createError({ statusCode: 404, statusMessage: 'List not found' })
  }

  const body = await readBody<{
    tmdbId?: number
    mediaType?: string
    userRating?: number | null
    notes?: string
    status?: WatchStatus | ''
  }>(event)

  const tmdbId = Number(body.tmdbId)
  const mediaType = parseMediaType(body.mediaType)
  if (!Number.isFinite(tmdbId) || tmdbId <= 0) {
    throw createError({ statusCode: 400, statusMessage: 'tmdbId is required' })
  }

  const title = await getTitleDetails(mediaType, tmdbId)
  let userRating = ''
  if (body.userRating != null && body.userRating !== undefined) {
    const n = Number(body.userRating)
    if (!Number.isFinite(n) || n < 1 || n > 10) {
      throw createError({ statusCode: 400, statusMessage: 'Rating must be between 1 and 10' })
    }
    userRating = String(n)
  }

  const status = body.status && isWatchStatus(body.status) ? body.status : 'want'
  const item = await createItem({
    ...savedTitle(list.id, user.userId, title),
    user_rating: userRating,
    notes: body.notes?.trim() || '',
    status,
  })
  return { item: toLibraryItem(item) }
})
