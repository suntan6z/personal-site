import crypto from 'node:crypto';

/**
 * Who may enrol a passkey. Free of $env so the suite can drive it directly.
 *
 *   1. Signed in: always. The normal way to add a second passkey.
 *   2. Signed out: only while no passkey exists at all. Then
 *        - local mode lets the first one in, since there is nothing to protect;
 *        - the deployed portal asks for BOOTSTRAP_TOKEN, typed into the page and
 *          sent in the request body, never in the URL, where it would sit in
 *          history, logs and Referer headers. Without a token configured
 *          enrolment is closed, rather than open to whoever arrives first.
 *
 * So the token cannot add a passkey beside the owner's, however it leaked.
 * Recovering from a lockout means emptying the credential list first (see
 * DEPLOY.md), which only someone with the Scaleway console can do.
 */
export interface EnrolContext {
	signedIn: boolean;
	passkeys: number;
	local: boolean;
	/** BOOTSTRAP_TOKEN, or '' when unset. */
	configuredToken: string;
}

/** Whether the enrol page may be shown at all. Anything else is a 404. */
export function mayShowEnrolment(c: EnrolContext): boolean {
	if (c.signedIn) return true;
	if (c.passkeys > 0) return false;
	return c.local || c.configuredToken !== '';
}

/** Whether the page has to ask for the bootstrap token. */
export function needsBootstrapToken(c: EnrolContext): boolean {
	return !c.signedIn && !c.local;
}

export function mayEnrol(c: EnrolContext, supplied: string): boolean {
	if (c.signedIn) return true;
	if (c.passkeys > 0) return false;
	if (c.local) return true;
	return tokenMatches(supplied, c.configuredToken);
}

/** Constant-time, and says nothing about the token's length. */
export function tokenMatches(supplied: string, configured: string): boolean {
	if (!configured || !supplied) return false;
	const digest = (s: string) => crypto.createHash('sha256').update(s).digest();
	return crypto.timingSafeEqual(digest(supplied), digest(configured));
}
