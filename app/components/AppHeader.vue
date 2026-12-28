<script setup lang="ts">
const { user, logout } = useAuth()
const links = [
  { to: '/discover', label: 'Discover', icon: 'search' },
  { to: '/picks', label: 'Smart picks', icon: 'spark' },
  { to: '/lists', label: 'My lists', icon: 'stack' },
] as const
</script>

<template>
  <header class="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur-md">
    <div class="wrap flex h-18 items-center justify-between gap-4">
      <Brand />
      <nav aria-label="Main" class="main-nav">
        <NuxtLink v-for="link in links" :key="link.to" :to="link.to">
          <Glyph :name="link.icon" />{{ link.label }}
        </NuxtLink>
      </nav>
      <div class="flex items-center gap-3 text-sm">
        <span class="hidden max-w-30 truncate text-mist lg:block">{{ user?.displayName }}</span>
        <button class="btn icon" title="Sign out" aria-label="Sign out" @click="logout"><Glyph name="out" /></button>
      </div>
    </div>
  </header>
</template>
