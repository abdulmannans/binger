<script setup lang="ts">
import type { TitleCard, PickMode } from '#shared/types'

definePageMeta({ middleware: 'auth' })
useHead({ title: 'Discover' })
const { user } = useAuth()
const tabs = [
  { id: 'movie', label: 'Movies' }, { id: 'tv', label: 'Series' },
  { id: 'anime', label: 'Anime' }, { id: 'all', label: 'For you' },
] as const
const state = useState('discover-' + user.value?.id, () => ({ tab: 'movie' as PickMode, genre: 0, search: '' }))
const q = computed(() => state.value.search.trim())
const searching = computed(() => q.value.length >= 2)
const genreType = computed(() => state.value.tab === 'movie' ? 'movie' : 'tv')
const adding = ref<TitleCard | null>(null)
const request = useRequestFetch()
type Catalog = { results: TitleCard[], totalPages?: number }
function fetchPage(page: number, signal?: AbortSignal) {
  const { tab, genre } = state.value
  if (searching.value) return request<Catalog>('/api/search', { query: { q: q.value }, signal })
  if (tab === 'all') return request<Catalog>('/api/recommendations/for-you', { query: { mode: 'all', page }, signal })
  return request<Catalog>('/api/discover', { query: { tab, page, genreId: genre }, signal })
}
const [{ data: first, error: initialError }, { data: keys, error: keyError }, { data: genres }] = await Promise.all([
  useAsyncData('catalog-' + user.value?.id + JSON.stringify(state.value), () => fetchPage(1)),
  useFetch('/api/library/keys'),
  useFetch('/api/genres', { query: { type: genreType } }),
])
const titles = ref<TitleCard[]>(first.value?.results ?? [])
const saved = computed(() => new Set(keys.value?.keys ?? []))
const page = ref(1)
const more = ref(first.value?.totalPages ?? 1)
const error = ref(initialError.value ? apiError(initialError.value) : '')
const pending = ref(false)
const appending = ref(false)
let controller: AbortController | undefined
let timer: ReturnType<typeof setTimeout>
function clear() {
  controller?.abort()
  clearTimeout(timer)
}
onBeforeUnmount(clear)
async function load(append = false) {
  clear()
  const current = controller = new AbortController()
  const next = append ? page.value + 1 : 1
  pending.value = true
  appending.value = append
  error.value = ''
  try {
    const data = await fetchPage(next, current.signal)
    if (current.signal.aborted) return
    titles.value = append ? [...titles.value, ...data.results] : data.results
    page.value = next
    more.value = data.totalPages ?? 1
  }
  catch (e) {
    if (!current.signal.aborted) error.value = apiError(e)
  }
  finally {
    if (!current.signal.aborted) pending.value = appending.value = false
  }
}
watch(state, () => {
  clear()
  pending.value = true
  appending.value = false
  timer = setTimeout(() => load(), searching.value ? 280 : 0)
}, { deep: true })
function added() {
  if (!adding.value) return
  const key = adding.value.mediaType + ':' + adding.value.tmdbId
  keys.value = { keys: [...saved.value, key] }
  adding.value = null
}
</script>

<template>
  <div>
    <div class="mb-5 flex flex-wrap items-center justify-between gap-5">
      <h1 class="font-display text-4xl font-semibold sm:text-5xl">Discover</h1>
      <label class="relative w-full sm:w-88">
        <Glyph name="search" class="absolute top-3 left-4 text-mist" />
        <input v-model="state.search" type="search" class="field w-full pl-12!" aria-label="Search all titles" placeholder="Search movies, series and anime">
      </label>
    </div>
    <div class="mb-7 flex flex-wrap items-center justify-between gap-2 border-b border-line">
      <div class="tabs">
        <button v-for="tab in tabs" :key="tab.id" :aria-pressed="state.tab === tab.id && !searching" @click="state = { tab: tab.id, search: '', genre: 0 }">{{ tab.label }}</button>
      </div>
      <label v-if="!searching && state.tab !== 'all' && genres?.genres.length" class="relative mb-2 inline-flex items-center gap-2 text-sm font-semibold text-accent">
        <Glyph name="filter" />
        <select v-model.number="state.genre" class="max-w-48 py-2" aria-label="Filter by genre">
          <option :value="0">All genres</option>
          <option v-for="g in genres.genres.filter(g => state.tab !== 'anime' || g.id !== 16)" :key="g.id" :value="g.id">{{ g.name }}</option>
        </select>
      </label>
      <NuxtLink v-if="!searching && (state.tab === 'anime' || state.tab === 'all')" class="mb-2 inline-flex items-center gap-2 py-2 text-sm font-semibold text-accent" :to="'/picks?mode=' + state.tab"><Glyph name="spark" />Swipe picks</NuxtLink>
    </div>
    <p v-if="keyError" role="alert" class="mb-4 text-flare">Saved indicators unavailable. Reload to try again.</p>
    <div v-if="pending && !appending" class="bw-shelf" aria-label="Loading">
      <div v-for="n in 12" :key="n" class="bw-tile animate-pulse rounded-xl bg-panel-2" />
    </div>
    <EmptyState v-else-if="error" title="Couldn't load titles" :body="error"><button class="btn" @click="load()">Retry</button></EmptyState>
    <EmptyState v-else-if="!titles.length" title="No matches" body="Try a different genre or search term." />
    <div v-else class="bw-shelf">
      <PosterCard v-for="title in titles" :key="title.mediaType + title.tmdbId" v-bind="title"
        :in-library="saved.has(title.mediaType + ':' + title.tmdbId)" @add="adding = title" />
    </div>
    <div v-if="page < more && !error && (!pending || appending)" class="mt-10 text-center">
      <button class="btn" :disabled="pending" @click="load(true)">{{ pending ? 'Loading…' : 'Load more' }}</button>
    </div>
    <AddToListModal v-if="adding" :tmdb-id="adding.tmdbId" :media-type="adding.mediaType" :title="adding.title" @close="adding = null" @added="added" />
  </div>
</template>
