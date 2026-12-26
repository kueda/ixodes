import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	// atproto only sends people back to 127.0.0.1 during development, not localhost
	server: { host: '127.0.0.1' },
	// Otherwise the dev server finds this when someone first uses it, and reloads the page
	optimizeDeps: { include: ['@atproto/oauth-client-browser'] },
	test: {
		exclude: ['.claude/worktrees/**', '**/node_modules/**', '**/tests/**']
	}
});
