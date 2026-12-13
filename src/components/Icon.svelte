<script lang="ts">
  // Line icons from the mock-up, drawn on a 24 grid.
  const PATHS: Record<string, string> = {
    pin: 'M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z M12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    bookmark: 'M6 3.5h12v17l-6-4-6 4z',
    calendar: 'M3.5 7.5a2.5 2.5 0 0 1 2.5-2.5h12a2.5 2.5 0 0 1 2.5 2.5v10.5a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5zM3.5 10h17M8 3v4M16 3v4',
    calcheck: 'M3.5 7.5a2.5 2.5 0 0 1 2.5-2.5h12a2.5 2.5 0 0 1 2.5 2.5v10.5a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5zM3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4',
    tag: 'M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z M8.5 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
    insta: 'M8.5 3.5h7a5 5 0 0 1 5 5v7a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5v-7a5 5 0 0 1 5-5z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M17.2 6.2v1.2',
    fork: 'M5 3v6a2 2 0 0 0 4 0V3M7 9v12M17 3c-1.6 1.5-2.5 4-2.5 7v3H17v8',
    plus: 'M12 5v14M5 12h14',
    close: 'M6 6l12 12M18 6L6 18',
    dice: 'M7.5 4h9A3.5 3.5 0 0 1 20 7.5v9a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 16.5v-9A3.5 3.5 0 0 1 7.5 4z M9 9h.01M15 15h.01M15 9h.01M9 15h.01',
    cards: 'M8 4.5l9.2 1.6a2.5 2.5 0 0 1 2 2.9l-1.9 10.3 M7.5 5h6a2.5 2.5 0 0 1 2.5 2.5v10a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 5 17.5v-10A2.5 2.5 0 0 1 7.5 5z',
    glass: 'M8 3.5h8l-1 6a3 3 0 0 1-6 0zM12 12.5v7M8.5 20.5h7',
    send: 'M21 3.5 10.5 13.5M21 3.5l-6.5 17-4-7-7-4z',
    mail: 'M5 5.5h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z M3.5 6.5l8.5 6.5 8.5-6.5',
    star: 'M12 3.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L12 16.9l-5.25 2.7 1-5.8L3.5 9.7l5.9-.9z',
    left: 'M15 5l-7 7 7 7',
    right: 'M9 5l7 7-7 7',
    check: 'M5 12.5l4.5 4.5L19 7.5',
    edit: 'M4 20h4l10.5-10.5a2.1 2.1 0 0 0-4-4L4 16z M13.5 6.5l4 4',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  }
  let { name, size = 24, stroke = 1.8, fill = 'none' }: { name: string; size?: number; stroke?: number; fill?: string } = $props()
</script>

<svg width={size} height={size} viewBox="0 0 24 24" {fill} stroke="currentColor" stroke-width={stroke} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={PATHS[name]} />
</svg>
