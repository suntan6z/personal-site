import type { Cookies } from '@sveltejs/kit';
import { auth } from '../env.ts';
import { signChallenge, verifyChallenge, type ChallengePurpose, type TokenKey } from './tokens.ts';

/**
 * The WebAuthn challenge is carried in a short-lived signed cookie rather than
 * server memory. With min-scale=0 and more than one container instance, an
 * in-memory map fails whenever /options and /verify land on different
 * instances — and it fails nondeterministically, which is the worst kind.
 */

const COOKIE = 'webauthn-challenge';
const MAX_AGE = 120;
const key = (): TokenKey => ({ secret: auth.sessionSecret, audience: auth.origin });

export async function stashChallenge(cookies: Cookies, challenge: string, purpose: ChallengePurpose): Promise<void> {
	const token = await signChallenge(key(), challenge, purpose, MAX_AGE);

	cookies.set(COOKIE, token, {
		path: '/',
		httpOnly: true,
		secure: !auth.origin.startsWith('http://'),
		sameSite: 'strict',
		maxAge: MAX_AGE
	});
}

export async function takeChallenge(cookies: Cookies, purpose: ChallengePurpose): Promise<string | null> {
	const token = cookies.get(COOKIE);
	if (!token) return null;
	cookies.delete(COOKIE, { path: '/' });
	return verifyChallenge(key(), token, purpose);
}
