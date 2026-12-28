import type { MediaType, PickCard, TitleCard } from '#shared/types'

const related = defineCachedFunction(
  (type: MediaType, id: number, page: number) => getRecommendations(type, id, page),
  { name: 'similar-picks', maxAge: 900, getKey: (type, id, page) => [type, id, page].join('-') },
)

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const query = getQuery(event)
  const mode = query.mode === 'movie' || query.mode === 'tv' || query.mode === 'anime' ? query.mode : 'all'
  const page = Math.min(20, Math.max(1, Math.floor(Number(query.page) || 1)))
  const tabs: ('movie' | 'tv' | 'anime')[] = mode !== 'all'
    ? [mode] : ['movie', 'tv', 'anime']
  await ensureSchema()
  const [library, passed] = await Promise.all([
    listItemsByUser(userId),
    db().execute({
      sql: "SELECT media_type, tmdb_id, genres FROM passes WHERE user_id = ? AND passed_at > ?",
      args: [userId, new Date(Date.now() - 30 * 86400000).toISOString()],
    }),
  ])
  const hidden = new Set<string>()
  const affinity = new Map<string, number>()
  function learn(genres: string[], weight: number) {
    for (const g of genres) affinity.set(g, (affinity.get(g) || 0) + weight)
  }
  // Count each title once, favouring rated entries over unrated copies.
  const seeds = library.map(toLibraryItem).map(item => ({
    ...item,
    history: item.listId === historyListId(userId),
    weight: item.userRating != null ? item.userRating - 5.5
      : item.listId === historyListId(userId) || item.status === 'watching' ? 2 : 1,
  })).sort((a, b) => Number(b.userRating != null) - Number(a.userRating != null) || b.weight - a.weight)
    .filter((item) => {
      const key = item.mediaType + ':' + item.tmdbId
      if (hidden.has(key)) return false
      hidden.add(key)
      learn(item.genres, item.weight)
      return item.weight > 0 && (mode === 'all' || item.mediaType === mode)
    }).sort((a, b) => b.weight - a.weight)
  for (const row of passed.rows) {
    const key = row.media_type + ':' + row.tmdb_id
    if (!hidden.has(key)) learn(JSON.parse(String(row.genres)), -0.6)
    hidden.add(key)
  }
  // Keep Anime strictly within the Japanese animation catalogue. Related
  // results from a TV seed can otherwise include unrelated live-action shows.
  const sources = tabs.map(async tab => ({
    cards: (await catalogPage(tab, page, null)).results,
    source: '', bonus: 0,
  }))
  if (mode !== 'anime' && page <= 3) {
    for (const seed of seeds.slice(0, 3)) {
      sources.push(related(seed.mediaType, seed.tmdbId, page).then(cards => ({
        cards, source: (seed.history ? 'From your history · ' : 'Because you saved ') + seed.title, bonus: 1 + seed.weight / 2,
      })))
    }
  }
  const pools = await Promise.allSettled(sources)
  if (pools.slice(0, tabs.length).every(pool => pool.status === 'rejected')) {
    throw createError({ statusCode: 502, statusMessage: 'Could not load picks. Please retry.' })
  }
  const candidates = new Map<string, { card: PickCard, score: number }>()
  const preference = (genre: string) => Math.tanh((affinity.get(genre) || 0) / 5)
  for (const pool of pools) {
    if (pool.status !== 'fulfilled') continue
    const { cards, bonus, source } = pool.value
    cards.forEach((card: TitleCard, i) => {
      const key = card.mediaType + ':' + card.tmdbId
      if (hidden.has(key)) return
      const genres = [...card.genres].sort((a, b) => preference(b) - preference(a))
      const match = genres.reduce((sum, g) => sum + preference(g), 0) / Math.max(1, genres.length)
      const score = bonus + match * 4 + (card.tmdbRating ?? 5) / 3 - i / 25
      if ((candidates.get(key)?.score ?? -Infinity) >= score) return
      const reason = source || (genres[0] && preference(genres[0]) > 0 ? 'You like ' + genres[0]
          : 'Popular this week')
      candidates.set(key, { card: { ...card, reason }, score })
    })
  }
  const ranked = [...candidates.values()].sort((a, b) => b.score - a.score).map(entry => entry.card)
  if (mode !== 'all') return { results: ranked }

  // A long anime history can otherwise crowd every movie out of the top picks.
  // Keep the best match first, then give each available catalogue a turn.
  const anime = pools[2]
  const animeIds = new Set(anime?.status === 'fulfilled' ? anime.value.cards.map(c => c.tmdbId) : [])
  const category = (c: PickCard) => c.mediaType === 'movie' ? 'movie' : animeIds.has(c.tmdbId) ? 'anime' : 'tv'
  const results: PickCard[] = []
  while (ranked.length) {
    const used = new Set<string>()
    const size = Math.min(5, ranked.length)
    for (let i = 0; i < size; i++) {
      const next = ranked.findIndex(c => !used.has(category(c)))
      const card = ranked.splice(Math.max(0, next), 1)[0]!
      used.add(category(card))
      results.push(card)
    }
  }
  return { results }
})
