import type { SheetItem, TitleCard } from '#shared/types'

export function savedTitle(listId: string, userId: string, title: TitleCard): SheetItem {
  return {
    id: newId(), list_id: listId, user_id: userId,
    tmdb_id: String(title.tmdbId), media_type: title.mediaType, title: title.title,
    poster_path: title.posterPath || '', year: title.year || '',
    imdb_id: title.imdbId || '', imdb_rating: title.imdbRating || '',
    user_rating: '', notes: '', status: 'want', position: '0',
    added_at: new Date().toISOString(), genres: JSON.stringify(title.genres),
  }
}

export function historyListId(userId: string) {
  return 'crunchyroll-' + userId
}
