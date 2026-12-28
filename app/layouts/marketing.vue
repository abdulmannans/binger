<template>
  <div>
    <header class="wrap flex h-20 items-center justify-between">
      <Brand />
      <nav class="flex items-center gap-5 text-sm font-semibold">
        <NuxtLink to="/login">Sign in</NuxtLink>
        <NuxtLink to="/register" class="btn primary max-sm:hidden">Join the library</NuxtLink>
      </nav>
    </header>
    <main class="wrap"><slot /></main>
  </div>
</template>
