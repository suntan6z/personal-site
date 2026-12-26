import { error, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { dev } from '$app/environment';
import { env } from '$env/dynamic/private';
import { IS_LOCAL } from '$lib/server/env.ts';
import { issueSession } from '$lib/server/auth/session.ts';
import { readAuthState } from '$lib/server/auth/state.ts';

/**
 * Development shortcut: issues a session without a passkey ceremony, so
 * `npm run dev` does not demand Touch ID on every reload.
 *
 * Triple-gated:
 *   - `dev` is a build-time constant, false in every `vite build`, so the
 *     deployed image (and any `node build`) answers 404 whatever its env says;
 *   - local mode only (ADMIN_MODE=local, or no GitHub App configured);
 *   - ALLOW_DEV_LOGIN must additionally be set to "1" by hand.
 *
 * The session it issues is signed with DEV_SESSION_SECRET and bound to the dev
 * server's origin, so it is worthless anywhere else (see auth/tokens.ts).
 */
export const GET: RequestHandler = async ({ cookies }) => {
	if (!dev || !IS_LOCAL || env.ALLOW_DEV_LOGIN !== '1') error(404, 'Not found');
	console.warn('[admin] dev-login used — no passkey was verified (local dev server only)');
	await issueSession(cookies, (await readAuthState()).epoch);
	redirect(303, '/');
};
