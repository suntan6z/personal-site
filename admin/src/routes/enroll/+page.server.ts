import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { enrolContext } from '$lib/server/auth/enroll.ts';
import { mayShowEnrolment, needsBootstrapToken } from '$lib/server/auth/enroll-rules.ts';
import { readAuthState } from '$lib/server/auth/state.ts';

export const load: PageServerLoad = async ({ locals }) => {
	const ctx = await enrolContext(locals.session);
	if (!mayShowEnrolment(ctx)) error(404, 'Not found');
	const { credentials } = await readAuthState();
	return {
		existing: locals.session ? credentials.map((c) => ({ label: c.label, createdAt: c.createdAt })) : [],
		signedIn: !!locals.session,
		needsToken: needsBootstrapToken(ctx)
	};
};
