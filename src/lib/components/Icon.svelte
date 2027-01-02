<script module lang="ts">
	const paths = {
		day: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM3 10h18M8 3v4m8-4v4M7.5 14h.1m4.4 0h.1m4.4 0h.1M7.5 17h.1m4.4 0h.1',
		role: 'M12 12a4.4 4.4 0 1 0 0-8.8 4.4 4.4 0 1 0 0 8.8ZM4 21a8 6.1 0 0 1 16 0',
		cantu:
			'M9 17V5l12-2v12M9 17.5c0 3.8-7 4.8-7 .8S9 13.5 9 17.5ZM21 15.5c0 3.8-7 4.8-7 .8s7-4.8 7-.8ZM9 9l12-2',
		lecta: 'M5 4h14v16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 4v16m6-12v8m-3-5h6',
		controls:
			'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
		order: 'M3 5h.7m4.3 0h13M3 12h.7m4.3 0h13M3 19h.7m4.3 0h13',
		auto: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 3v18m-2-17v16M8 5v14M6 6v12M4 9v6',
		light:
			'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5',
		dark: 'M20.9 14.3A9.2 9.2 0 0 1 9.7 3.1a9.2 9.2 0 1 0 11.2 11.2Z',
		book: 'M12 6C9 3.8 5 3.8 2 4.7v14c3-.9 7-.9 10 1.3 3-2.2 7-2.2 10-1.3v-14c-3-.9-7-.9-10 1.3v14',
		search: 'M17 17l4 4M18.5 10.8a7.7 7.7 0 1 1-15.4 0 7.7 7.7 0 1 1 15.4 0',
		home: 'M2.5 10.6 12 2.8l9.5 7.8M4.5 9v10.5q0 1 1 1h4v-7h5v7h4q1 0 1-1V9',
		down: 'm6 9 6 6 6-6',
		up: 'm6 15 6-6 6 6',
		back: 'M20 12H4m7-7-7 7 7 7',
		forward: 'M4 12h16m-7-7 7 7-7 7',
		help: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM9.4 9.2a2.7 2.7 0 1 1 4.1 2.3q-1.5.9-1.5 2.2M12 17v.1',
		bookmark: 'M6 3.3c0-.7.6-1.3 1.3-1.3h9.4c.7 0 1.3.6 1.3 1.3V22l-6-4.1L6 22Z',
		church:
			'M12 2v6m-2.1-4h4.2M3 21v-8l5-3v11m8 0V10l5 3v8M2 21h20M8 11V8l4-2.5L16 8v3m-6 10v-4a2 2 0 0 1 4 0v4M12 10v2',
		psalm:
			'M6 3h12c2 0 3 2 3 5h-5V6a3 3 0 0 1 5 0M16 7v11a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-1h10v1a3 3 0 0 0 3 2.2M5 16V6q0-3 2-3m1 5h5m-5 4h4',
		latin: 'M4 6h16M4 12h16M4 18h10',
		paired: 'M3 5h7v14H3zM14 5h7v14h-7z',
		study: 'M2.5 5h8m3 0h8M3 9h5m6 0h6M2.5 15h12m3 0h4M3 19h8m6 0h3',
		check: 'm4 12 5 5L20 6',
		close: 'M5 5l14 14m0-14L5 19',
		next: 'm9 5 7 7-7 7',
		settings:
			'M10.3 2h3.4l.5 2.4 1.6.7 2.1-1.4 2.4 2.4-1.4 2.1.7 1.6 2.4.5v3.4l-2.4.5-.7 1.6 1.4 2.1-2.4 2.4-2.1-1.4-1.6.7-.5 2.4h-3.4l-.5-2.4-1.6-.7-2.1 1.4-2.4-2.4 1.4-2.1-.7-1.6-2.4-.5v-3.4l2.4-.5.7-1.6-1.4-2.1 2.4-2.4 2.1 1.4 1.6-.7ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
		menu: 'M3 5.5h18M3 12h18M3 18.5h18'
	};
	export type IconName = keyof typeof paths;
</script>

<script lang="ts">
	let {
		name,
		size = 18,
		filled = false
	}: { name: IconName; size?: number; filled?: boolean } = $props();
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill={filled ? 'currentColor' : 'none'}
	stroke="currentColor"
	stroke-width="1.65"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"><path d={paths[name]} /></svg
>

<style>
	svg {
		display: block;
		flex-shrink: 0;
	}
</style>
