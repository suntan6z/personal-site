import { SignJWT, jwtVerify } from 'jose';

/**
 * The portal's two signed tokens: the session cookie and the short-lived
 * WebAuthn challenge cookie. Free of $env, so the suite and the integration
 * harness can sign and check them directly.
 *
 * Each token names the portal it was issued by (`aud`, the origin) and what it
 * is (`typ`). A cookie minted by a dev server on localhost is then refused by
 * admin.loconsole.eu even if the two ever shared a secret, and a challenge
 * cookie can never pass for a session, although both are signed with one key.
 */

export interface TokenKey {
	secret: string;
	/** The portal's origin, e.g. https://admin.loconsole.eu. */
	audience: string;
}

export interface SessionClaims {
	sub: string;
	epoch: number;
}

export type ChallengePurpose = 'login' | 'enroll';

const SESSION_TYP = 'session+jwt';
const CHALLENGE_TYP = 'webauthn-challenge+jwt';

const bytes = (secret: string) => new TextEncoder().encode(secret);

export function signSession(key: TokenKey, epoch: number, maxAgeSeconds: number): Promise<string> {
	return new SignJWT({ epoch })
		.setProtectedHeader({ alg: 'HS256', typ: SESSION_TYP })
		.setSubject('lorenzo')
		.setAudience(key.audience)
		.setIssuedAt()
		.setExpirationTime(`${maxAgeSeconds}s`)
		.sign(bytes(key.secret));
}

/** The session's claims, or null for anything not a live session of this portal. Never throws. */
export async function verifySession(key: TokenKey, token: string): Promise<SessionClaims | null> {
	try {
		const { payload } = await jwtVerify(token, bytes(key.secret), {
			algorithms: ['HS256'],
			audience: key.audience,
			typ: SESSION_TYP,
			requiredClaims: ['sub', 'exp']
		});
		if (typeof payload.epoch !== 'number' || !Number.isInteger(payload.epoch)) return null;
		return { sub: String(payload.sub), epoch: payload.epoch };
	} catch {
		return null;
	}
}

export function signChallenge(
	key: TokenKey,
	challenge: string,
	purpose: ChallengePurpose,
	maxAgeSeconds: number
): Promise<string> {
	return new SignJWT({ challenge, purpose })
		.setProtectedHeader({ alg: 'HS256', typ: CHALLENGE_TYP })
		.setAudience(key.audience)
		.setIssuedAt()
		.setExpirationTime(`${maxAgeSeconds}s`)
		.sign(bytes(key.secret));
}

/** The challenge, or null when the token is not one for this purpose. Never throws. */
export async function verifyChallenge(key: TokenKey, token: string, purpose: ChallengePurpose): Promise<string | null> {
	try {
		const { payload } = await jwtVerify(token, bytes(key.secret), {
			algorithms: ['HS256'],
			audience: key.audience,
			typ: CHALLENGE_TYP
		});
		if (payload.purpose !== purpose || typeof payload.challenge !== 'string') return null;
		return payload.challenge;
	} catch {
		return null;
	}
}
