<script setup lang="ts">
const icons = {
  heart: 'M20 5a5.5 5.5 0 0 0-8 0 5.5 5.5 0 0 0-8 8l8 8 8-8a5.5 5.5 0 0 0 0-8Z',
  close: 'M5 5l14 14M19 5 5 19',
  plus: 'M12 4v16M4 12h16',
  check: 'm4 12 5 5L20 6',
  search: 'M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  undo: 'M4 10h10a6 6 0 0 1 0 12h-3M10 4l-6 6 6 6',
  stack: 'm3 7 9-4 9 4-9 4zM3 12l9 4 9-4M3 17l9 4 9-4',
  spark: 'M10 3Q10 12 2 13q8 1 8 9 1-8 9-9-8-1-9-10Zm9-1v6m-3-3h6',
  filter: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0Zm6 10a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z',
  out: 'M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5',
}
defineProps<{ name: keyof typeof icons }>()
</script>

<template>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path :d="icons[name]" />
  </svg>
</template>
