<script lang="ts" module>
  const shapes = {
    sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,
    moon: `<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>`,
    play: `<path d="M7 4l13 8-13 8z"/>`,
    pause: `<path d="M8 5v14M16 5v14"/>`,
    stop: `<rect x="6" y="6" width="12" height="12" rx="1"/>`,
    x: `<path d="M6 6l12 12M18 6L6 18"/>`,
    left: `<path d="M19 12H5M12 5l-7 7 7 7"/>`,
    right: `<path d="M5 12h14M12 5l7 7-7 7"/>`,
    external: `<path d="M14 3h7v7M10 14L21 3M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6"/>`,
    github: `<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.5a3.4 3.4 0 0 0-.9-2.6c3-.3 6.2-1.5 6.2-6.8A5.3 5.3 0 0 0 19.9 5a4.9 4.9 0 0 0-.1-3.7s-1.1-.3-3.7 1.4a12.8 12.8 0 0 0-6.6 0C6.9 1 5.8 1.3 5.8 1.3A4.9 4.9 0 0 0 5.7 5a5.3 5.3 0 0 0-1.5 4.1c0 5.3 3.2 6.5 6.2 6.8a3.4 3.4 0 0 0-.9 2.6V22"/>`,
    home: `<path d="M3 10l9-7 9 7v11a2 2 0 0 1-2 2h-4v-7h-6v7H5a2 2 0 0 1-2-2z"/>`,
    grid: `<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>`,
    list: `<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>`,
    timer: `<circle cx="12" cy="14" r="8"/><path d="M12 14V9.5M9.5 2h5"/>`,
  };
</script>

<script lang="ts">
  let { name, size = 16 }: { name: keyof typeof shapes; size?: number | string } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">{@html shapes[name]}</svg>

<style>
  svg {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
