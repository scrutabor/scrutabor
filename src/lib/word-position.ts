/** Attach the analysis to the whole selected construction when there is
 * enough room. On small screens the regular bottom sheet takes over. */
export function positionAnalysis(sheet: HTMLElement, id: string) {
	const wide = window.matchMedia('(min-width: 800px) and (min-height: 600px)');
	function position() {
		const target = document.getElementById(id);
		const anchor = target?.closest('.token-group') ?? target;
		if (!wide.matches || !anchor || !anchor.closest('.reading')) {
			delete sheet.dataset.floating;
			return;
		}
		const rect = anchor.getBoundingClientRect();
		const gap = 12;
		const header = document.querySelector('.book-top')?.getBoundingClientRect().bottom ?? 0;
		const rail = document.querySelector('.book-rail')?.getBoundingClientRect().right ?? 0;
		const footer = document.querySelector('.order')?.getBoundingClientRect().height ?? 0;
		const height = sheet.offsetHeight;
		const min = header + gap;
		const max = window.innerHeight - footer - height - gap;
		const below = rect.bottom + gap;
		const above = rect.top - height - gap;
		const left = rail + gap;
		const right = document.documentElement.clientWidth - sheet.offsetWidth - gap;
		let y = below <= max ? below : above;
		let x = Math.min(right, Math.max(left, rect.left + (rect.width - sheet.offsetWidth) / 2));
		if (y < min || y > max) {
			// A selected word near mid-screen may have space beside it only.
			x = rect.right + gap <= right ? rect.right + gap : rect.left - gap - sheet.offsetWidth;
			y = Math.max(min, Math.min(max, rect.top));
			if (
				x < left ||
				x > right ||
				min > max ||
				rect.top < header ||
				rect.bottom > window.innerHeight - footer
			) {
				delete sheet.dataset.floating;
				return;
			}
		}
		sheet.style.setProperty('--anchor-left', x + 'px');
		sheet.style.setProperty('--anchor-top', y + 'px');
		sheet.dataset.floating = 'true';
	}
	position();
	const observer = new ResizeObserver(position);
	observer.observe(sheet);
	const main = document.querySelector('.reading main');
	if (main) observer.observe(main);
	window.addEventListener('scroll', position);
	window.addEventListener('resize', position);
	return () => {
		window.removeEventListener('scroll', position);
		window.removeEventListener('resize', position);
		observer.disconnect();
	};
}
