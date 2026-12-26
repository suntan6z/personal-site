import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
	mayEnrol, mayShowEnrolment, needsBootstrapToken, tokenMatches, type EnrolContext
} from '../src/lib/server/auth/enroll-rules.ts';

const TOKEN = 'bootstrap-token-for-tests';
const deployed = (over: Partial<EnrolContext> = {}): EnrolContext => ({
	signedIn: false, passkeys: 0, local: false, configuredToken: TOKEN, ...over
});

describe('passkey enrolment', () => {
	test('signed in, another passkey can always be added', () => {
		const c = deployed({ signedIn: true, passkeys: 2 });
		assert.equal(mayShowEnrolment(c), true);
		assert.equal(mayEnrol(c, ''), true);
		assert.equal(needsBootstrapToken(c), false);
	});

	test('deployed first run: the right token enrols, a wrong or missing one does not', () => {
		const c = deployed();
		assert.equal(mayShowEnrolment(c), true);
		assert.equal(needsBootstrapToken(c), true);
		assert.equal(mayEnrol(c, TOKEN), true);
		assert.equal(mayEnrol(c, 'wrong'), false);
		assert.equal(mayEnrol(c, TOKEN + 'x'), false);
		assert.equal(mayEnrol(c, ''), false);
	});

	test('once a passkey exists the token opens nothing, not even the page', () => {
		const c = deployed({ passkeys: 1 });
		assert.equal(mayShowEnrolment(c), false);
		assert.equal(mayEnrol(c, TOKEN), false);
	});

	test('deployed without a bootstrap token configured, first-run enrolment is closed', () => {
		const c = deployed({ configuredToken: '' });
		assert.equal(mayShowEnrolment(c), false);
		assert.equal(mayEnrol(c, ''), false);
		assert.equal(mayEnrol(c, 'anything'), false);
	});

	test('local first run needs no token; a local portal with a passkey still needs a session', () => {
		assert.equal(mayEnrol(deployed({ local: true, configuredToken: '' }), ''), true);
		assert.equal(needsBootstrapToken(deployed({ local: true })), false);
		assert.equal(mayEnrol(deployed({ local: true, passkeys: 1 }), TOKEN), false);
	});

	test('token comparison', () => {
		assert.equal(tokenMatches(TOKEN, TOKEN), true);
		assert.equal(tokenMatches('', ''), false);
		assert.equal(tokenMatches(TOKEN, ''), false);
		assert.equal(tokenMatches('', TOKEN), false);
	});
});
