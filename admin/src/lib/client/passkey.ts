import { startRegistration, startAuthentication } from '@simplewebauthn/browser';

async function post(url: string, body?: unknown) {
	const r = await fetch(url, {
		method: 'POST',
		headers: body ? { 'Content-Type': 'application/json' } : {},
		body: body ? JSON.stringify(body) : undefined
	});
	const data = await r.json().catch(() => ({}));
	if (!r.ok) throw new Error(data.error ?? `request failed (${r.status})`);
	return data;
}

export async function login(): Promise<void> {
	const options = await post('/api/auth/options');
	const response = await startAuthentication({ optionsJSON: options });
	await post('/api/auth/verify', response);
}

/** `token` is the bootstrap token on a first run, sent in the body and never in the URL. */
export async function enroll(label: string, token = ''): Promise<void> {
	const options = await post('/api/auth/enroll-options', { token });
	const response = await startRegistration({ optionsJSON: options });
	await post('/api/auth/enroll-verify', { ...response, label, token });
}
