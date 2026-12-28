// Only the local test server uses this deterministic TMDB fixture.
const originalFetch = globalThis.fetch
globalThis.fetch = async (url, init) => {
  if (!(url instanceof URL) || url.hostname !== 'api.themoviedb.org') return originalFetch(url, init)
  const path = url.pathname.slice(2)
  const genres = [{ id: 16, name: 'Animation' }, { id: 18, name: 'Drama' }]
  const card = (id, media_type = 'tv') => ({
    id, media_type, name: 'Example ' + id, genre_ids: [16], genres: genres.slice(0, 1), vote_average: 8,
    first_air_date: '2021-03-05', overview: 'A sample description for testing.',
  })
  const results = (...results) => Response.json({ results, page: 1, total_pages: 2 })
  if (path.startsWith('/genre/')) return Response.json({ genres })
  if (path === '/search/multi') return results(card(1), card(2))
  if (path === '/discover/tv') return url.searchParams.get('with_genres') === '16,18' ? results(card(4)) : results(card(1), card(2))
  if (path.startsWith('/trending/movie')) return results(card(1, 'movie'))
  if (path.startsWith('/trending/tv')) return results(card(3))
  if (path.endsWith('/recommendations')) return results(card(8, path.split('/')[1]))
  if (/^\/(movie|tv)\/\d+$/.test(path)) return Response.json(card(Number(path.split('/')[2]), path.split('/')[1]))
  return Response.json({}, { status: 404 })
}
