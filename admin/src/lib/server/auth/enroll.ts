import { auth, IS_LOCAL } from '../env.ts';
import { readAuthState } from './state.ts';
import type { Session } from './session.ts';
import { mayEnrol, type EnrolContext } from './enroll-rules.ts';

/**
 * The rules are in enroll-rules.ts. A refusal 404s rather than 401s: there is
 * no reason to confirm to an unauthenticated caller that this route exists.
 */
export async function enrolContext(session: Session | null): Promise<EnrolContext> {
	const { credentials } = await readAuthState();
	return {
		signedIn: !!session,
		passkeys: credentials.length,
		local: IS_LOCAL,
		configuredToken: auth.bootstrapToken
	};
}

export async function assertMayEnroll(session: Session | null, suppliedToken: unknown): Promise<boolean> {
	return mayEnrol(await enrolContext(session), typeof suppliedToken === 'string' ? suppliedToken : '');
}
