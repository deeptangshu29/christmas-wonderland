
import { defineConfig } from 'vite';
import { readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

async function generateMusicPlaylist() {
	const musicDirectory = resolve(process.cwd(), 'public/music');
	const playlistFile = resolve(musicDirectory, 'tracks.json');

	const supportedFormats = new Set([
		'.mp3',
		'.wav',
		'.ogg',
		'.m4a',
		'.aac',
		'.flac',
	]);

	const files = await readdir(musicDirectory, {
		withFileTypes: true,
	});

	const tracks = files
		.filter((file) => file.isFile())
		.filter((file) =>
			supportedFormats.has(
				file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
			)
		)
		.map((file) => file.name)
		.sort((a, b) => a.localeCompare(b));

	await writeFile(
		playlistFile,
		JSON.stringify(tracks, null, 2),
		'utf8'
	);

}

function musicPlaylistPlugin() {
	return {
		name: 'generate-music-playlist',

		async configureServer() {
			await generateMusicPlaylist();
		},

		async buildStart() {
			await generateMusicPlaylist();
		},
	};
}

export default defineConfig({
	plugins: [musicPlaylistPlugin()],

	build: {
		rolldownOptions: {
			input: {
				main: 'index.html',
				admin: 'admin.html',
			},
		},
	},
});
