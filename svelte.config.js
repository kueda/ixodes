import adapter from '@sveltejs/adapter-static';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	kit: {
		// GitHub Pages serves this for any path that doesn't exist
		adapter: adapter({ fallback: '404.html' })
	}
};

export default config;
