import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { devServiceWorkerGuard } from './scripts/dev-service-worker.ts';

export default defineConfig({
	plugins: [
		devServiceWorkerGuard(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			adapter: adapter(),

			// The static host reuses 404.html at every missing URL depth.
			// Root-relative assets and runtime base keep that document styled
			// and interactive. The folder edition has its own Vite build.
			paths: { relative: false },

			typescript: {
				// The offline runtime and the build scripts' tests are code
				// like any other and were the only code no type-checker read:
				// a planted `const wrong: number = 'x'` in offline/routes.ts
				// passed `npm run check` clean, because the generated include
				// covers src/ and tests/ alone. The runtime that renders the
				// whole downloaded book does not get to be the exception.
				config: (config) => {
					config.include.push('../offline/**/*.ts', '../scripts/**/*.ts');
				}
			},

			serviceWorker: {
				// Registered by src/routes/app/+layout.svelte with scope /app/,
				// so the worker serves the book and never the landing pages.
				// The framework's own registration knows no scope.
				register: false
			}
		}),
		{
			name: 'name-lazy-corpus-chunks',
			apply: 'build',
			outputOptions(options) {
				// One module per compact text kept each request exquisitely small,
				// but a complete liturgical year crossed Pages' 20,000-file ceiling.
				// These JSON modules have no side effects, so gather only the text and
				// bibliography leaves into modest lazy chunks. Manifests, indexes and
				// language resources retain their independent loading boundaries.
				if (options.dir?.replaceAll('\\', '/').endsWith('/client')) {
					options.codeSplitting = {
						groups: [
							// These small, dependency-free link helpers otherwise each cost
							// a separate request in the offline shell.
							{
								name: 'reader-links',
								test: /\/src\/lib\/(?:site|url|lemma-url|text-anchor)\.ts$/
							},
							{
								name: 'corpus-texts',
								test: /\/src\/lib\/data\/(?:texts|bibliography\/texts|languages\/[^/]+\/(?:texts|bibliography\/texts))\//,
								minSize: 48 * 1024,
								maxSize: 120 * 1024
							}
						]
					};
				}
				// Candidate texts and language resources are genuine lazy entry
				// points. Give their JSON facades a stable directory boundary so
				// the service worker can keep them out of a first web visit while
				// still packaging every one for an installed book.
				options.chunkFileNames = (chunk) => {
					const facade = chunk.facadeModuleId?.split('?')[0];
					// The search module eagerly folds the neutral concordance into
					// its own chunk, so its facade is a .ts file — and missing it
					// here put half a megabyte of index into every first visit's
					// shell precache. The boundary is the data, not the extension.
					const corpusResource =
						chunk.name.startsWith('corpus-texts') ||
						chunk.name === 'concordance' ||
						(facade?.includes('/src/lib/data/') && facade.endsWith('.json')) ||
						facade?.endsWith('/src/lib/concordance.ts') ||
						facade?.endsWith('/src/lib/search.ts') ||
						facade?.endsWith('/src/lib/lemma-data.ts');
					return corpusResource
						? '_app/immutable/corpus/[name].[hash].js'
						: '_app/immutable/chunks/[name].[hash].js';
				};
			}
		}
	],
	build: {
		// Keep font files as files. Vite inlines assets under 4 KB as data
		// URIs, which for the small Greek ranges means every page carries
		// them in its stylesheet whether or not it sets a Greek word.
		// false = never inline; undefined = leave the default limit alone.
		assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined)
	},
	test: {
		// scripts too: a build script that does the wrong thing on the
		// production branch is not something to find out about afterwards
		include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
		environment: 'node'
	}
});
