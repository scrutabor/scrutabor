// Refresh the standalone favicon and the installation icons together.
// Run node scripts/make-icons.mjs followed by node scripts/social-card.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { portal, smallMark } from '../src/lib/assets/portal.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'static');

// The tab has its own colour scheme. Start with the small drawing even
// when the browser doesn't supply a viewport for its icon.
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="16" height="16" fill="${portal.light.frame}">
	<style>
		@media (width > ${smallMark}px) {
			.medium { display: inline }
			.strong { display: none }
		}
		@media (prefers-color-scheme: dark) {
			svg { fill: ${portal.dark.frame} }
			.letter { fill: ${portal.dark.ink} }
		}
	</style>
	<path class="medium" display="none" d="${portal.medium}" />
	<path class="strong" d="${portal.strong}" />
	<path d="${portal.diamond}" />
	<path class="letter medium" display="none" fill="${portal.light.ink}" fill-rule="evenodd" d="${portal.letter}" />
	<path class="letter strong" fill="${portal.light.ink}" fill-rule="evenodd" d="${portal.smallLetter}" />
</svg>
`;
writeFileSync(join(root, 'src/lib/assets/favicon.svg'), icon);
const src = 'data:image/svg+xml;base64,' + Buffer.from(icon).toString('base64');

const targets = [
	{ scale: 0.8, size: 192, file: 'icon-192.png' },
	{ scale: 0.8, size: 512, file: 'icon-512.png' },
	// Keep the bottom corners within the launcher's 80% safe circle.
	{ scale: 0.66, size: 512, file: 'icon-maskable-512.png' }
];

const browser = await chromium.launch();
const page = await browser.newPage({ colorScheme: 'light' });
mkdirSync(OUT, { recursive: true });

for (const { scale, size, file } of targets) {
	await page.setViewportSize({ width: size, height: size });
	const mark = Math.round(size * scale);
	await page.setContent(
		`<style>body{margin:0;display:grid;place-items:center;height:100vh;background:white}</style>
		<img src="${src}" width="${mark}" height="${mark}" alt="">`
	);
	await page.screenshot({ path: join(OUT, file) });
	console.log(`${file} — ${size}×${size}`);
}

await browser.close();
