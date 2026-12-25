
import { defineConfig } from 'vite';

export default defineConfig({
	build: {
		rolldownOptions: {
			input: {
				main: 'index.html',
				admin: 'admin.html',
			},
		},
	},
});
