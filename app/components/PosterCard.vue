<script setup lang="ts">
import type { MediaType } from '#shared/types'
import { posterUrl } from '#shared/utils/media'

const props = defineProps<{
  tmdbId: number
  mediaType: MediaType
  title: string
  year?: string | null
  posterPath?: string | null
  imdbRating?: string | null
  tmdbRating?: number | null
  userRating?: number | null
  compact?: boolean
  order?: number
  genres?: string[]
  inLibrary?: boolean
}>()
defineEmits<{ add: [] }>()
const src = computed(() => posterUrl(props.posterPath, 'w342'))
const failed = ref(false)
const rating = computed(() => props.userRating ?? props.imdbRating ?? props.tmdbRating)
</script>

<template>
  <article class="group relative min-w-0">
    <NuxtLink :to="'/title/' + mediaType + '/' + tmdbId" class="block">
      <div class="bw-tile relative overflow-hidden rounded-xl bg-panel-2 shadow-sm">
        <img v-if="src && !failed" :src="src" alt="" width="342" height="513" class="size-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" @error="failed = true">
        <div v-else class="flex size-full items-center justify-center bg-accent p-4 text-center font-display text-xl text-lime">{{ title }}</div>
        <span v-if="order" class="absolute top-2 left-2 rounded-lg bg-ink/90 px-2 py-1 text-sm text-white">{{ order }}</span>
      </div>
      <h3 class="mt-3 truncate font-semibold tracking-tight" :title="title">{{ title }}</h3>
      <div class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-mist">
        <span>{{ mediaType === 'tv' ? 'Series' : 'Movie' }}</span>
        <span v-if="year">· {{ year }}</span>
        <span v-if="rating" class="ml-auto font-semibold text-accent" :title="userRating ? 'Your rating' : imdbRating ? 'IMDb' : 'TMDB'">{{ userRating ? 'You' : '★' }} {{ rating }}</span>
      </div>
    </NuxtLink>
    <button v-if="!compact" type="button" class="absolute top-2 right-2 grid size-10 place-items-center rounded-full shadow-sm transition hover:scale-110" :class="inLibrary ? 'bg-lime text-ink' : 'bg-white/95 text-ink'" :aria-label="(inLibrary ? 'Saved. Add to another list: ' : 'Add to list: ') + title" @click="$emit('add')">
      <Glyph :name="inLibrary ? 'check' : 'plus'" />
    </button>
  </article>
</template>
