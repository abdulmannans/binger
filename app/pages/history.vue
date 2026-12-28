<script setup lang="ts">
import type { TitleCard } from '#shared/types'
import { suggestedMatch, titleKey, uniqueTitles } from '#shared/utils/history'
import { posterUrl } from '#shared/utils/media'

definePageMeta({ middleware: 'auth' })
useHead({ title: 'Import history' })

interface Match {
  query: string
  options: TitleCard[]
  selected: string
  pending: boolean
  failed: boolean
}

const input = ref('')
const names = computed(() => uniqueTitles(input.value))
const rows = ref<Match[]>([])
const busy = ref(false)
const error = ref('')
const result = ref<{ id: string, added: number, total: number }>()
const chosen = computed(() => [...new Set(rows.value.map(r => r.selected).filter(Boolean))])
const progress = computed(() => rows.value.filter(row => !row.pending).length)
const controller = new AbortController()
onBeforeUnmount(() => controller.abort())

function paste(event: ClipboardEvent) {
  const html = event.clipboardData?.getData('text/html')
  if (!html) return
  // A template keeps copied HTML inert, including images and scripts.
  const template = document.createElement('template')
  template.innerHTML = html
  const titles = [...template.content.querySelectorAll('a[href]')]
    .filter(a => /^(?:https:\/\/(?:www\.)?crunchyroll\.com)?\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?series\//i.test(a.getAttribute('href') ?? ''))
    .map(a => a.textContent?.trim()).filter(Boolean)
  if (titles.length) {
    event.preventDefault()
    input.value = uniqueTitles([input.value, ...titles].join('\n')).join('\n')
  }
  else if (html.includes('crunchyroll.com/')) {
    event.preventDefault()
    error.value = 'No series links found. Copy a section with show names or type one title per line.'
  }
}
async function search(row: Match) {
  row.pending = true
  row.failed = false
  row.selected = ''
  row.options = []
  try {
    const { results } = await $fetch<{ results: TitleCard[] }>('/api/search', {
      query: { q: row.query }, signal: controller.signal, retry: 0,
    })
    row.options = results
    row.selected = suggestedMatch(row.query, results)
  }
  catch { row.failed = true }
  finally { row.pending = false }
}
async function review() {
  if (busy.value || !names.value.length || names.value.length > 100) return
  error.value = ''
  busy.value = true
  rows.value = names.value.map(query => ({ query, options: [], selected: '', pending: true, failed: false }))
  const queue = [...rows.value]
  async function worker() {
    while (queue.length && !controller.signal.aborted) await search(queue.shift()!)
  }
  await Promise.all([worker(), worker(), worker()])
  busy.value = false
}
async function save() {
  if (busy.value || !chosen.value.length || progress.value < rows.value.length) return
  error.value = ''
  busy.value = true
  const titles = chosen.value.map(key => {
    const [mediaType, id] = key.split(':')
    return { mediaType, tmdbId: Number(id) }
  })
  let added = 0
  let id = ''
  try {
    for (let i = 0; i < titles.length; i += 5) {
      const batch = await $fetch('/api/library/history', {
        method: 'POST', body: { titles: titles.slice(i, i + 5) }, signal: controller.signal,
      })
      added += batch.added
      id = batch.id
    }
    result.value = { id, added, total: titles.length }
  }
  catch {
    error.value = 'Import interrupted. Earlier batches may have saved. Retry safely to skip duplicates.'
  }
  finally { busy.value = false }
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <NuxtLink to="/picks" class="text-sm font-semibold text-accent">← Smart picks</NuxtLink>
    <h1 class="mt-5 font-display text-4xl font-semibold sm:text-5xl">Crunchyroll history</h1>
    <section v-if="result" class="mt-7 rounded-2xl bg-panel-2 p-6" role="status">
      <h2 class="font-display text-2xl font-semibold">{{ result.added }} added · {{ result.total - result.added }} already in history</h2>
      <p class="mt-2">Your picks now take these titles into account. Set watch status and ratings in your list.</p>
      <div class="mt-6 flex flex-wrap gap-3">
        <NuxtLink to="/picks" class="btn primary">See my picks <Glyph name="arrow" /></NuxtLink>
        <NuxtLink :to="'/lists/' + result.id" class="btn">Open history</NuxtLink>
      </div>
    </section>
    <form v-else-if="!rows.length" class="mt-6 space-y-5" @submit.prevent="review">
      <p class="leading-relaxed text-mist">
        Open <a href="https://www.crunchyroll.com/history" target="_blank" rel="noopener noreferrer" class="font-semibold text-accent underline">Crunchyroll History ↗</a>
        in Brave. Copy a section of the page and paste it below. Scroll and repeat for older episodes. Only loaded shows are included.
      </p>
      <div class="rounded-2xl border border-line bg-panel p-5 sm:p-7">
        <label for="history" class="font-semibold">Series and movies</label>
        <textarea id="history" v-model="input" class="field mt-3 w-full" rows="8" placeholder="Paste copied shows or enter one title per line" @paste="paste" @input="error = ''" />
        <p class="mt-2 text-sm text-mist">{{ names.length }} unique titles · Up to 100 at a time</p>
        <p v-if="names.length > 100" class="mt-2 text-flare">Split your history into smaller groups.</p>
        <p v-if="error" role="alert" class="mt-2 text-flare">{{ error }}</p>
        <div class="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p class="max-w-sm text-sm text-mist">We search TMDB by title. Review matches before saving. No Crunchyroll login details needed.</p>
          <button class="btn primary" :disabled="!names.length || names.length > 100">Find matches <Glyph name="arrow" /></button>
        </div>
      </div>
    </form>
    <section v-else class="mt-5">
      <p class="text-mist">Check the matches below. Choose a title or skip it. Your history stays separate from your other lists and leaves watch status unset.</p>
      <div class="sticky top-18 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-canvas py-4">
        <button class="text-sm font-semibold text-accent" :disabled="busy || progress < rows.length" @click="rows = []; error = ''">Edit titles</button>
        <span class="text-sm text-mist" aria-live="polite">{{ progress < rows.length ? 'Checked ' + progress + ' of ' + rows.length : chosen.length + ' selected' }}</span>
        <button class="btn primary" :disabled="busy || !chosen.length || progress < rows.length" @click="save">{{ busy && progress === rows.length ? 'Saving…' : 'Import selected' }}</button>
        <p v-if="error" role="alert" class="w-full text-flare">{{ error }}</p>
      </div>
      <div v-for="(row, index) in rows" :key="index" class="flex items-center gap-4 border-b border-line py-5">
        <div class="grid h-21 w-14 shrink-0 place-items-center overflow-hidden rounded-lg bg-panel-2 text-accent">
          <img v-if="row.options.find(t => titleKey(t) === row.selected)?.posterPath" class="size-full object-cover" alt=""
            :src="posterUrl(row.options.find(t => titleKey(t) === row.selected)?.posterPath, 'w185')!">
          <Glyph v-else name="search" />
        </div>
        <div class="min-w-0 flex-1">
          <form class="flex items-center gap-2" @submit.prevent="search(row)">
            <input v-model.trim="row.query" required minlength="2" :disabled="busy || row.pending" class="min-w-0 flex-1 truncate font-semibold" :aria-label="'Search title ' + (index + 1)" @input="row.selected = ''; row.options = []">
            <button class="py-2 text-sm text-accent underline" :disabled="busy || row.pending">Search again</button>
          </form>
          <p v-if="row.pending" class="text-mist">Searching…</p>
          <p v-else-if="row.failed" class="text-flare">Search failed. Try again.</p>
          <p v-else-if="!row.options.length" class="text-sm text-mist">Skipped. Edit the title above to try a different name.</p>
          <select v-else v-model="row.selected" class="field w-full truncate" :disabled="busy" :aria-label="'Match for ' + row.query">
            <option value="">Skip this title</option>
            <option v-for="t in row.options" :key="titleKey(t)" :value="titleKey(t)">{{ t.title }} · {{ t.mediaType === 'movie' ? 'Movie' : 'Series' }} {{ t.year }}</option>
          </select>
        </div>
      </div>
    </section>
  </div>
</template>
