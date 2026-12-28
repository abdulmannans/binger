<script setup lang="ts">
import type { PickCard, PickMode, ListSummary, LibraryItem } from '#shared/types'
import { posterUrl } from '#shared/utils/media'

definePageMeta({ middleware: 'auth' })
useHead({ title: 'Smart picks' })
const modes = [
  { id: 'all', label: 'For you' }, { id: 'movie', label: 'Movies' },
  { id: 'tv', label: 'Series' }, { id: 'anime', label: 'Anime' },
] as const
const route = useRoute()
const { user } = useAuth()
const mode = ref<PickMode>(modes.find(m => m.id === route.query.mode)?.id ?? 'all')
const selected = useCookie<string | null>('bw-destination-' + user.value?.id, { sameSite: 'lax', maxAge: 31536000 })
const [{ data: initial, error: initialError }, { data: listData, error: listError }] = await Promise.all([
  useFetch<{ results: PickCard[] }>('/api/recommendations/for-you', { query: { mode: mode.value } }),
  useFetch<{ lists: ListSummary[] }>('/api/lists'),
])
const lists = ref(listData.value?.lists.filter(l => !l.isHistory) ?? [])
const destination = computed(() => lists.value.find(l => l.id === selected.value))
const queue = ref(initial.value?.results ?? [])
const card = computed(() => queue.value[0])
const preview = computed(() => queue.value.slice(0, 5))
const last = ref<{ card: PickCard, item?: string, list?: string }>()
const busy = ref(false)
const loading = ref(false)
const page = ref(1)
const error = ref(initialError.value ? apiError(initialError.value) : '')
const dialog = ref<HTMLDialogElement>()
const generate = ref(false)
const name = ref('')
const formError = ref('')
const x = ref(0)
const held = ref(false)
const seen = new Set<string>()
const key = (c: PickCard) => c.mediaType + ':' + c.tmdbId

async function load(next: PickMode, start = 1) {
  if (busy.value || loading.value) return
  loading.value = true
  error.value = ''
  queue.value = []
  if (next !== mode.value) last.value = undefined
  mode.value = next
  try {
    for (let n = start; n <= Math.min(20, start + 2); n++) {
      const data = await $fetch<{ results: PickCard[] }>('/api/recommendations/for-you', { query: { mode: next, page: n } })
      queue.value = data.results.filter(c => !seen.has(key(c)))
      page.value = n
      if (queue.value.length) break
    }
  }
  catch (e) { error.value = apiError(e) }
  finally { loading.value = false }
}
function openList(auto: boolean) {
  generate.value = auto
  name.value = auto ? (mode.value === 'anime' ? 'Anime picks' : 'My smart picks') : ''
  formError.value = ''
  dialog.value?.showModal()
}
async function create() {
  if (busy.value || !name.value.trim()) return
  busy.value = true
  try {
    if (generate.value) {
      const picks = preview.value.map(({ mediaType, tmdbId }) => ({ mediaType, tmdbId }))
      const list = await $fetch('/api/recommendations/list', { method: 'POST', body: { name: name.value, picks } })
      dialog.value?.close()
      await navigateTo('/lists/' + list.id)
    }
    else {
      const { list } = await $fetch('/api/lists', { method: 'POST', body: { name: name.value } })
      lists.value.unshift(list)
      selected.value = list.id
      dialog.value?.close()
    }
  }
  catch (e) { formError.value = apiError(e) }
  finally { busy.value = false }
}
function pass(c: PickCard, undo = false) {
  return $fetch('/api/recommendations/pass', {
    method: 'POST', body: { mediaType: c.mediaType, tmdbId: c.tmdbId, genres: c.genres, undo },
  })
}
async function decide(save: boolean) {
  const c = card.value
  if (!c || busy.value || loading.value || (save && listError.value)) return
  busy.value = true
  error.value = ''
  x.value = save ? 100 : -100
  try {
    let item: string | undefined
    if (save) {
      const pick = { tmdbId: c.tmdbId, mediaType: c.mediaType }
      if (destination.value) {
        const result = await $fetch<{ item: LibraryItem }>('/api/lists/' + destination.value.id + '/items', { method: 'POST', body: pick })
        item = result.item.id
      }
      else {
        const result = await $fetch('/api/recommendations/list', { method: 'POST', body: { name: 'My watchlist', picks: [pick] } })
        lists.value.unshift({ id: result.id, name: 'My watchlist', description: '', createdAt: new Date().toISOString(), posters: [], itemCount: 1 })
        selected.value = result.id
        item = result.itemIds[0]
      }
    }
    else await pass(c)
    last.value = { card: c, item, list: save ? destination.value?.name : undefined }
    seen.add(key(c))
    queue.value.shift()
  }
  catch (e) { error.value = apiError(e) }
  finally { busy.value = false; x.value = 0 }
  if (!queue.value.length && page.value < 20) await load(mode.value, page.value + 1)
}
async function undo() {
  const action = last.value
  if (!action || busy.value || loading.value) return
  busy.value = true
  error.value = ''
  try {
    if (action.item) await $fetch('/api/items/' + action.item, { method: 'DELETE' })
    else await pass(action.card, true)
    seen.delete(key(action.card))
    queue.value.unshift(action.card)
    last.value = undefined
  }
  catch (e) { error.value = apiError(e) }
  finally { busy.value = false }
}
let origin = 0
function start(event: PointerEvent) {
  if (busy.value || !event.isPrimary || event.button !== 0) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  origin = event.clientX
  held.value = true
}
function release(event: PointerEvent) {
  if (!held.value || !event.isPrimary) return
  held.value = false
  if (Math.abs(x.value) > 65) decide(x.value > 0)
  else x.value = 0
}
function keyboard(event: KeyboardEvent) {
  if (event.repeat || event.metaKey || event.altKey || event.ctrlKey || dialog.value?.open
    || (event.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]')) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    decide(event.key === 'ArrowRight')
  }
}
onMounted(() => window.addEventListener('keydown', keyboard))
onBeforeUnmount(() => window.removeEventListener('keydown', keyboard))
</script>

<template>
  <div class="mx-auto max-w-5xl">
    <div class="flex flex-wrap items-center justify-between gap-4">
      <h1 class="font-display text-4xl font-semibold sm:text-5xl">Smart picks</h1>
      <div class="flex flex-wrap items-center gap-4">
        <NuxtLink to="/history" class="text-sm font-semibold text-accent">Import history</NuxtLink>
        <button class="btn primary" :disabled="!card || busy" @click="openList(true)"><Glyph name="spark" />Auto-list</button>
      </div>
    </div>
    <div class="tabs mt-3 mb-5 border-b border-line">
      <button v-for="m in modes" :key="m.id" :disabled="busy || loading" :aria-pressed="m.id === mode" @click="load(m.id)">{{ m.label }}</button>
    </div>
    <div class="mb-5 flex flex-wrap items-center gap-3 text-sm">
      <label for="dest" class="text-mist">Save to</label>
      <select id="dest" class="max-w-[50%] truncate bg-transparent py-2 font-semibold" :disabled="busy" :value="destination?.id ?? ''" @change="selected = ($event.target as HTMLSelectElement).value">
        <option v-if="!destination" value="">My watchlist (new)</option>
        <option v-for="l in lists" :key="l.id" :value="l.id">{{ l.name }}</option>
      </select>
      <button class="flex items-center gap-1 text-accent" :disabled="busy" @click="openList(false)"><Glyph name="plus" class="size-4" />New list</button>
      <NuxtLink v-if="destination" class="ml-auto font-semibold text-accent" :to="'/lists/' + destination.id">Open list ↗</NuxtLink>
    </div>
    <p v-if="listError" class="text-flare">Couldn't load lists. Reload before saving to an existing list.</p>
    <p v-if="error" role="alert" class="mb-4 text-flare">{{ error }} <button class="underline" @click="load(mode)">Refresh picks</button></p>
    <div v-if="loading" class="h-100 animate-pulse rounded-3xl bg-panel-2" aria-label="Finding picks" />
    <article v-else-if="card" class="deck overflow-hidden rounded-[1.6rem] bg-white shadow-sm ring-1 ring-line">
      <div class="poster-stage">
        <div :key="key(card)" class="swipe select-none" :style="{ transform: 'translateX(' + x + 'px) rotate(' + x / 14 + 'deg)', transition: held ? 'none' : 'transform .22s' }"
          @pointerdown="start" @pointermove="held && $event.isPrimary && (x = $event.clientX - origin)" @pointerup="release" @pointercancel="held = false; x = 0">
          <img v-if="card.posterPath" :src="posterUrl(card.posterPath, 'w500')!" :alt="card.title" draggable="false" class="size-full object-cover">
          <span v-else class="grid size-full place-items-center p-6 text-center font-display text-2xl text-lime">{{ card.title }}</span>
          <strong v-if="Math.abs(x) > 35" class="absolute inset-x-2 top-5 rounded-lg bg-white p-2 text-center" :class="x > 0 ? 'text-accent' : 'text-flare'">{{ x > 0 ? 'Save' : 'Pass' }}</strong>
        </div>
      </div>
      <div class="flex min-w-0 flex-col justify-center p-5 sm:p-9 lg:p-12">
        <p class="flex items-center gap-2 text-sm font-semibold text-accent"><Glyph name="spark" class="shrink-0" />{{ card.reason }}</p>
        <h2 class="mt-2 font-display text-3xl leading-tight font-semibold text-balance lg:text-4xl">
          <NuxtLink :to="'/title/' + card.mediaType + '/' + card.tmdbId">{{ card.title }}</NuxtLink>
        </h2>
        <p class="mt-2 text-sm text-mist">{{ [card.mediaType === 'tv' ? 'Series' : 'Movie', card.year, ...card.genres.slice(0, 2), card.tmdbRating && '★ ' + card.tmdbRating].filter(Boolean).join(' · ') }}</p>
        <p class="mt-4 line-clamp-3 leading-relaxed text-mist sm:line-clamp-5">{{ card.overview }}</p>
        <div class="mt-6 flex gap-3">
          <button class="btn min-w-0 flex-1" :disabled="busy" @click="decide(false)"><Glyph name="close" />Pass</button>
          <button class="btn primary min-w-0 flex-1" :disabled="busy || !!listError" @click="decide(true)"><Glyph name="heart" class="text-lime" />Save</button>
        </div>
        <p class="mt-3 text-center text-xs text-mist">Swipe the poster or use ← to pass and → to save.</p>
      </div>
    </article>
    <EmptyState v-else-if="!error" title="You’ve seen these picks." body="Try a different category or load another batch.">
      <button class="btn" @click="load(mode, page < 20 ? page + 1 : 1)">Find more</button>
    </EmptyState>
    <div class="mt-5 flex min-h-10 items-center justify-between gap-4 text-sm" aria-live="polite">
      <template v-if="last">
        <span>{{ last.card.title }} {{ last.item ? 'saved to ' + last.list : 'hidden for 30 days' }}</span>
        <button class="flex items-center gap-2 font-semibold text-accent" :disabled="busy || loading" @click="undo"><Glyph name="undo" />Undo</button>
      </template>
      <span v-else class="text-mist">Your ratings, history and swipes shape future picks.</span>
    </div>
    <dialog ref="dialog" aria-labelledby="create-title" @cancel="busy && $event.preventDefault()">
      <form class="space-y-4" @submit.prevent="create">
        <h2 id="create-title" class="font-display text-2xl font-semibold">{{ generate ? 'Your next ' + preview.length + ' picks' : 'New watchlist' }}</h2>
        <input v-model.trim="name" required maxlength="100" aria-label="List name" placeholder="List name" class="field w-full">
        <ol v-if="generate" class="space-y-2">
          <li v-for="p in preview" :key="key(p)" class="flex items-center gap-3">
            <img v-if="p.posterPath" :src="posterUrl(p.posterPath, 'w185')!" alt="" class="h-12 w-8 rounded object-cover">
            {{ p.title }}
          </li>
        </ol>
        <p v-if="formError" class="text-flare">{{ formError }}</p>
        <div class="flex justify-end gap-3">
          <button type="button" class="btn" :disabled="busy" @click="dialog?.close()">Cancel</button>
          <button class="btn primary" :disabled="busy || !name">{{ busy ? 'Saving…' : generate ? 'Create with picks' : 'Create and select' }}</button>
        </div>
      </form>
    </dialog>
  </div>
</template>

<style scoped>
.deck { display:grid; grid-template-columns:42% minmax(0,1fr) }
.poster-stage { display:grid; place-items:center; padding:2rem; background:radial-gradient(circle at 23% 20%,#daf1c5,#bad9c7 65%,#93b6a7); overflow:hidden }
.swipe { width:min(100%,19rem); aspect-ratio:2/3; touch-action:pan-y; position:relative; cursor:grab; overflow:hidden; border-radius:1rem; background:var(--color-accent); box-shadow:0 15px 24px #102b2440; border:3px solid #fff }
.swipe:active { cursor:grabbing }
@media(max-width:680px){
  .deck { grid-template-columns:1fr }
  .poster-stage { padding:1rem }
  .swipe { width:clamp(9rem,19dvh,13rem) }
}
</style>
