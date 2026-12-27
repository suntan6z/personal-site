import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
	isImageName, uploadProblem, rasterKind, isWritablePath, BUNDLE_FILE_NAME
} from '../src/lib/server/content/upload-rules.ts';

const REPO = path.resolve(import.meta.dirname, '..', '..');
const bytesOf = (...parts: (number[] | string)[]) =>
	new Uint8Array(parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)));

const JPEG = bytesOf([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const PNG = bytesOf([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP = bytesOf('RIFF', [0, 0, 0, 0], 'WEBPVP8 ');
const GIF = bytesOf('GIF89a', [0, 0]);
const AVIF = bytesOf([0, 0, 0, 0x1c], 'ftypavif', [0, 0]);

describe('picture names', () => {
	test('names the portal writes pass', () => {
		for (const n of ['photo.webp', 'my-trip-2.webp', '01.jpg', 'a.b.png', 'logo.gif', 'x.avif', 'IMG'.toLowerCase() + '.jpeg']) {
			assert.equal(isImageName(n), true, n);
		}
	});

	test('paths, hidden files, other types and odd values are refused', () => {
		for (const n of ['../x.webp', '../../layouts/x.png', 'a/b.webp', '.hidden.webp', 'x.svg', 'x.html', 'x.webp.html',
			'Photo.webp', 'x y.webp', '', 'x.webp\0', `${'a'.repeat(90)}.webp`, 42, null, undefined]) {
			assert.equal(isImageName(n), false, String(n));
		}
	});

	test('every picture already in content/ has a name the rules accept', () => {
		const walk = (dir: string): string[] =>
			fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
				e.isDirectory() ? walk(path.join(dir, e.name)) : [e.name]
			);
		const pictures = walk(path.join(REPO, 'content')).filter((n) => /\.(webp|jpe?g|png|gif|avif|svg)$/i.test(n));
		assert.ok(pictures.length > 10);
		for (const n of pictures) assert.match(n, BUNDLE_FILE_NAME);
	});
});

describe('picture bytes', () => {
	test('the format is read from the bytes', () => {
		assert.equal(rasterKind(JPEG), 'jpeg');
		assert.equal(rasterKind(PNG), 'png');
		assert.equal(rasterKind(WEBP), 'webp');
		assert.equal(rasterKind(GIF), 'gif');
		assert.equal(rasterKind(AVIF), 'avif');
		assert.equal(rasterKind(bytesOf('<svg xmlns="http://www.w3.org/2000/svg">')), null);
		assert.equal(rasterKind(new Uint8Array()), null);
	});

	test('an upload must be the picture its name says', () => {
		assert.equal(uploadProblem('a.webp', WEBP), null);
		assert.equal(uploadProblem('a.jpg', JPEG), null);
		assert.equal(uploadProblem('a.jpeg', JPEG), null);
		assert.match(uploadProblem('a.webp', PNG)!, /not the kind/);
		assert.match(uploadProblem('a.png', bytesOf('<html><script>alert(1)</script>'))!, /not a picture/);
		assert.match(uploadProblem('a.webp', new Uint8Array())!, /empty/);
		assert.match(uploadProblem('../a.webp', WEBP)!, /not a usable/);
	});
});

describe('where a save may write', () => {
	test('the places the portal edits', () => {
		for (const p of ['content/blog/x/index.md', 'content/redirects/x.md', 'data/gallery_photos.json', 'i18n/en.toml',
			'static/img/logo.svg', 'static/cv-fr.pdf', 'assets/img/hero.webp', 'hugo.toml']) {
			assert.equal(isWritablePath(p), true, p);
		}
	});

	test('code, traversal and odd paths are refused', () => {
		for (const p of ['layouts/index.html', 'admin/src/hooks.server.ts', '.github/workflows/x.yml', 'functions/contact.js',
			'statichost.yml', 'content/../layouts/x.html', 'content/blog/../../admin/x', '/etc/passwd', 'content//x.md',
			'content/./x.md', 'content\\x.md', '', 'hugo.toml/x', 'contentx/a.md']) {
			assert.equal(isWritablePath(p), false, p);
		}
	});
});
