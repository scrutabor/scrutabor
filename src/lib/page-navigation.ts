import { goto } from '$app/navigation';

export function isPlainClick(event: MouseEvent): boolean {
	return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/** Leave a menu in place while the browser loads a different document.
 * Its pagehide handler dismisses it for Back. The folder router already
 * handled the link in capture, and a same-route choice can leave the
 * original menu mounted. */
export function menuLink(close: () => void) {
	return (event: MouseEvent & { currentTarget: HTMLAnchorElement }) => {
		if (!isPlainClick(event)) return;
		if (location.protocol !== 'file:') {
			if (event.currentTarget.href !== location.href) return;
			event.preventDefault();
		}
		close();
	};
}

/** Open another static page in the hosted reader or another hash route in
 * the downloaded, single-document edition. */
export function openPage(href: string): void {
	if (location.protocol === 'file:') {
		void goto(href);
		return;
	}
	location.assign(href);
}
