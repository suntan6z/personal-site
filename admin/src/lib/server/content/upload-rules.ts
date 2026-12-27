/**
 * What the server accepts as a picture name, a picture's bytes, and a path a
 * save may write to. Free of $env so the suite can drive it directly.
 *
 * The browser resizes uploads and names them itself, but a form action is an
 * HTTP endpoint: anything can arrive in a filename or a JSON list of names, so
 * nothing from the request is joined into a path until it passes these.
 */

/** One path segment: lowercase, no leading dot, a picture extension. Every name the portal writes fits. */
export const IMAGE_NAME = /^[a-z0-9][a-z0-9._-]{0,80}\.(webp|jpe?g|png|gif|avif)$/;

/** A name that may be deleted from a bundle: also SVGs, which older articles carry but the portal never uploads. */
export const BUNDLE_FILE_NAME = /^[a-z0-9][a-z0-9._-]{0,80}\.(webp|jpe?g|png|gif|avif|svg)$/;

export const isImageName = (name: unknown): boolean => typeof name === 'string' && IMAGE_NAME.test(name);

export type RasterKind = 'jpeg' | 'png' | 'webp' | 'gif' | 'avif';

const startsWith = (b: Uint8Array, sig: number[], at = 0) =>
	b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

/** The format the bytes really are, from their magic number. */
export function rasterKind(b: Uint8Array): RasterKind | null {
	if (startsWith(b, [0xff, 0xd8, 0xff])) return 'jpeg';
	if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
	if (startsWith(b, ascii('RIFF')) && startsWith(b, ascii('WEBP'), 8)) return 'webp';
	if (startsWith(b, ascii('GIF87a')) || startsWith(b, ascii('GIF89a'))) return 'gif';
	if (startsWith(b, ascii('ftyp'), 4) && (startsWith(b, ascii('avif'), 8) || startsWith(b, ascii('avis'), 8))) return 'avif';
	return null;
}

export function kindOfName(name: string): RasterKind | null {
	const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
	if (ext === 'jpg' || ext === 'jpeg') return 'jpeg';
	return ext === 'png' || ext === 'webp' || ext === 'gif' || ext === 'avif' ? ext : null;
}

/** Why an uploaded picture is refused, or null when it may be committed under `name`. */
export function uploadProblem(name: string, bytes: Uint8Array): string | null {
	if (!isImageName(name)) return `“${name.slice(0, 100)}” is not a usable picture name.`;
	if (bytes.byteLength === 0) return `${name} is empty.`;
	const kind = rasterKind(bytes);
	if (!kind) return `${name} is not a picture.`;
	if (kind !== kindOfName(name)) return `${name} is not the kind of picture its name says.`;
	return null;
}

/**
 * Where a save may write. Everything the portal edits lives under these; the
 * rest of the repository (layouts/, admin/, functions/, .github/, scripts/) is
 * code, and no content save has a reason to touch it.
 */
const WRITABLE_DIRS = ['content/', 'data/', 'i18n/', 'static/', 'assets/'];
const WRITABLE_FILES = ['hugo.toml'];

export function isWritablePath(p: string): boolean {
	if (typeof p !== 'string' || p === '' || p.startsWith('/') || p.includes('\\') || p.includes('\0')) return false;
	const segments = p.split('/');
	if (segments.some((s) => s === '' || s === '.' || s === '..')) return false;
	return WRITABLE_FILES.includes(p) || WRITABLE_DIRS.some((d) => p.startsWith(d));
}
