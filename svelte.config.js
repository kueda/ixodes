import adapter from '@sveltejs/adapter-static';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		// Keeps injected scripts from running. SvelteKit adds hashes for its own inline scripts.
		csp: {
			directives: {
				'default-src': ['self'],
				'script-src': ['self'],
				// Svelte and MapLibre style elements directly
				'style-src': ['self', 'unsafe-inline'],
				// MapLibre makes its worker and some images from blobs
				'worker-src': ['self', 'blob:'],
				'img-src': ['self', 'https:', 'data:', 'blob:'],
				// Atmosphere accounts can be on any server
				'connect-src': ['self', 'https:'],
				'object-src': ['none'],
				'base-uri': ['none'],
				'form-action': ['self']
			}
		},
		// GitHub Pages serves this for any path that doesn't exist
		adapter: adapter({ fallback: '404.html' })
	}
};

export default config;
