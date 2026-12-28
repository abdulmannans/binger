import type { TitleCard } from '../types'

function normalize(value: string) {
  return value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

export function uniqueTitles(text: string) {
  const titles = new Map<string, string>()
  for (const line of text.split(/\r?\n/)) {
    const title = line.trim().replace(/\s+/g, ' ')
    const key = normalize(title)
    if (key && !titles.has(key)) titles.set(key, title)
  }
  return [...titles.values()]
}

export function titleKey(card: TitleCard) {
  return card.mediaType + ':' + card.tmdbId
}

export function suggestedMatch(query: string, cards: TitleCard[]) {
  const exact = cards.filter(card => normalize(card.title) === normalize(query))
  const animated = exact.filter(card => card.genres.includes('Animation'))
  if (animated.length === 1) return titleKey(animated[0]!)
  return exact.length === 1 ? titleKey(exact[0]!) : ''
}
