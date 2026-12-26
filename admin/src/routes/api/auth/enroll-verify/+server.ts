import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { verifyRegistration } from '$lib/server/auth/webauthn.ts';
import { takeChallenge } from '$lib/server/auth/challenge.ts';
import { issueSession } from '$lib/server/auth/session.ts';
import { bumpEpoch, readAuthState } from '$lib/server/auth/state.ts';
import { assertMayEnroll } from '$lib/server/auth/enroll.ts';
import { clientAddress } from '$lib/server/auth/client-address.ts';
import { audit } from '$lib/server/store/kv.ts';
import { integrations } from '$lib/server/env.ts';
import { isConfigured as resendConfigured, sendAlert, looksLikeEmail } from '$lib/server/integrations/resend.ts';

export const POST: RequestHandler = async (event) => {
	const { request, cookies, locals } = event;
	const body = await request.json().catch(() => null);
	if (!body || typeof body !== 'object') return json({ error: 'malformed request' }, { status: 400 });
	const { label, token, ...response } = body;
	if (!(await assertMayEnroll(locals.session, token))) error(404, 'Not found');

	const challenge = await takeChallenge(cookies, 'enroll');
	if (!challenge) return json({ error: 'challenge expired, try again' }, { status: 400 });

	let cred;
	try {
		cred = await verifyRegistration(response, challenge, label || 'passkey');
	} catch (e) {
		return json({ error: String(e) }, { status: 400 });
	}

	// Enrolling signs you in, so a first-run setup lands straight in the portal.
	// Without a session this is a first run or a recovery: end every session
	// issued before it, since whoever held one may be why it is needed.
	const signedOut = !locals.session;
	const epoch = signedOut ? await bumpEpoch() : (await readAuthState()).epoch;
	await issueSession(cookies, epoch);
	const ip = clientAddress(event);
	await audit('passkey-enrolled', { credential: cred.label, via: signedOut ? 'bootstrap' : 'session', ip });

	const to = integrations.alertEmail.trim();
	if (signedOut && to && looksLikeEmail(to) && resendConfigured()) {
		await sendAlert(
			to,
			'A passkey was enrolled without signing in',
			`The passkey "${cred.label}" was enrolled on the admin portal from ${ip} at ${new Date().toISOString()}, ` +
				'through first-run enrolment. Every earlier session has been signed out. ' +
				'If this was not you, empty auth/credentials.json in the state bucket and rotate BOOTSTRAP_TOKEN (admin/DEPLOY.md).'
		).catch(() => {});
	}
	return json({ ok: true });
};
