<script setup lang="ts">
import { posterUrl } from '#shared/utils/media'

definePageMeta({ layout: 'marketing' })
useHead({ title: 'BingeWatcher', titleTemplate: null })
const { user } = useAuth()
if (user.value) await navigateTo('/discover')
const { data } = await useFetch('/api/landing/spotlight', { lazy: true, server: false })
const art = computed(() => data.value?.posters.slice(0, 3) ?? [])
const features = [
  { icon: 'search', title: 'Find a title', text: 'Browse movies, series and anime. Narrow the shelf to one genre when you’re in the mood.' },
  { icon: 'spark', title: 'Make it yours', text: 'Bring your Crunchyroll history and rate what you’ve watched to shape your next picks.' },
  { icon: 'stack', title: 'Build a watchlist', text: 'Swipe right to save a pick or turn five recommendations into a ready-made list.' },
] as const
</script>

<template>
  <div>
    <section class="grid items-center gap-8 py-10 lg:grid-cols-[1fr_1.05fr] lg:py-22">
      <div>
        <h1 class="font-display text-[clamp(3rem,6vw,5.25rem)] leading-[.99] font-semibold">Your next<br><span class="text-accent">great watch.</span></h1>
        <p class="mt-6 max-w-md text-lg leading-relaxed text-mist">A personal library for movies, series and anime. Get picks based on what you watch and save the ones you love.</p>
        <div class="mt-8 flex flex-wrap gap-3">
          <NuxtLink to="/register" class="btn primary">Get started <Glyph name="arrow" /></NuxtLink>
          <a href="mailto:samannan1999@gmail.com?subject=BingeWatcher%20invite%20request" class="btn">Request an invite</a>
        </div>
      </div>
      <div class="stage" aria-hidden="true">
        <div v-for="n in 3" :key="n" class="poster">
          <Glyph name="spark" class="size-1/2" />
          <img v-if="art[n - 1]" class="absolute inset-0 size-full object-cover" :src="posterUrl(art[n - 1]?.posterPath, 'w500')!" alt="">
        </div>
        <div class="absolute right-[16%] bottom-[9%] z-10 grid size-16 rotate-12 place-items-center rounded-full bg-lime text-accent shadow-lg sm:size-20">
          <Glyph name="heart" class="size-1/2 fill-accent" />
        </div>
      </div>
    </section>
    <div class="grid gap-8 border-y border-line py-10 md:grid-cols-3 md:gap-14">
      <article v-for="f in features" :key="f.title">
        <Glyph :name="f.icon" class="mb-4 size-7 text-accent" />
        <h2 class="font-display text-2xl font-semibold">{{ f.title }}</h2>
        <p class="mt-2 leading-relaxed text-mist">{{ f.text }}</p>
      </article>
    </div>
    <footer class="flex flex-wrap justify-between gap-4 py-8 text-sm text-mist">
      <span>BingeWatcher · Invite only</span>
      <span>This product uses the TMDB API but is not endorsed or certified by TMDB.</span>
    </footer>
  </div>
</template>

<style scoped>
.stage { position:relative; display:grid; place-items:center; aspect-ratio:1.2; width:100%; max-width:38rem; margin:auto; isolation:isolate; overflow:hidden; background:radial-gradient(ellipse at 48% 55%,#d9eac9 0%,transparent 68%) }
.poster { position:absolute; display:grid; place-items:center; width:41%; aspect-ratio:2/3; border:4px solid white; border-radius:6%; overflow:hidden; box-shadow:0 16px 28px #12352d35; background:#174f43; color:#bcf196; z-index:1; transform:rotate(-3deg) }
.poster:first-child { transform:translate(-52%,6%) rotate(-15deg) scale(.85); background:#e7ac6b; z-index:0; color:white }
.poster:nth-child(3) { transform:translate(52%,6%) rotate(13deg) scale(.85); background:#94b4b8; color:white; z-index:0 }
</style>
