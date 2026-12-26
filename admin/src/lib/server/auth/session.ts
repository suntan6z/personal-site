import type { Cookies } from '@sveltejs/kit';
import { auth } from '../env.ts';
import { readAuthState } from './state.ts';
import { signSession, verifySession, type TokenKey } from './tokens.ts';

export interface Session {
	sub: string;
	epoch: number;
}

const COOKIE = 'session';
const MAX_AGE = 60 * 60 * 24 * 14; // 14 days
const key = (): TokenKey => ({ secret: auth.sessionSecret, audience: auth.origin });

export async function issueSession(cookies: Cookies, epoch: number): Promise<void> {
	const token = await signSession(key(), epoch, MAX_AGE);

	cookies.set(COOKIE, token, {
		path: '/',
		httpOnly: true,
		secure: !auth.origin.startsWith('http://'),
		// Lax, not Strict: Strict drops the cookie on a top-level navigation from
		// a bookmark, which is exactly how this portal gets opened.
		sameSite: 'lax',
		maxAge: MAX_AGE
	});
}

export async function readSession(cookies: Cookies): Promise<Session | null> {
	const token = cookies.get(COOKIE);
	if (!token) return null;
	const claims = await verifySession(key(), token);
	if (!claims) return null;
	// Reject tokens issued before the last "sign out everywhere".
	if ((await readAuthState()).epoch !== claims.epoch) return null;
	return claims;
}

export function clearSession(cookies: Cookies): void {
	cookies.delete(COOKIE, { path: '/' });
}
