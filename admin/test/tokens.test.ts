import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { SignJWT } from 'jose';
import {
	signSession, verifySession, signChallenge, verifyChallenge, type TokenKey
} from '../src/lib/server/auth/tokens.ts';

const PROD: TokenKey = { secret: 'production-secret-for-tests-only', audience: 'https://admin.loconsole.eu' };
const DEV: TokenKey = { secret: 'dev-secret-for-tests-only', audience: 'http://localhost:5180' };

describe('session tokens', () => {
	test('a session verifies on the portal that issued it', async () => {
		const token = await signSession(PROD, 3, 60);
		assert.deepEqual(await verifySession(PROD, token), { sub: 'lorenzo', epoch: 3 });
	});

	test('a dev server\'s session is refused by production, even signed with the same secret', async () => {
		const sameSecret = { ...DEV, secret: PROD.secret };
		assert.equal(await verifySession(PROD, await signSession(sameSecret, 1, 60)), null);
		assert.equal(await verifySession(PROD, await signSession(DEV, 1, 60)), null);
	});

	test('a token from before audiences existed is refused', async () => {
		const legacy = await new SignJWT({ epoch: 1 })
			.setProtectedHeader({ alg: 'HS256' })
			.setSubject('lorenzo')
			.setIssuedAt()
			.setExpirationTime('60s')
			.sign(new TextEncoder().encode(PROD.secret));
		assert.equal(await verifySession(PROD, legacy), null);
	});

	test('a WebAuthn challenge cookie does not pass for a session', async () => {
		const challenge = await signChallenge(PROD, 'abc', 'login', 60);
		assert.equal(await verifySession(PROD, challenge), null);
	});

	test('an expired, tampered or malformed token is refused without throwing', async () => {
		assert.equal(await verifySession(PROD, await signSession(PROD, 1, -10)), null);
		const token = await signSession(PROD, 1, 60);
		assert.equal(await verifySession(PROD, token.slice(0, -2) + 'xx'), null);
		assert.equal(await verifySession(PROD, 'not a token'), null);
		assert.equal(await verifySession(PROD, ''), null);
	});

	test('a session without a whole-number epoch is refused', async () => {
		const sign = (epoch: unknown) =>
			new SignJWT({ epoch })
				.setProtectedHeader({ alg: 'HS256', typ: 'session+jwt' })
				.setSubject('lorenzo')
				.setAudience(PROD.audience)
				.setExpirationTime('60s')
				.sign(new TextEncoder().encode(PROD.secret));
		for (const epoch of ['1', 1.5, null]) assert.equal(await verifySession(PROD, await sign(epoch)), null);
	});
});

describe('challenge tokens', () => {
	test('round-trips for its own purpose only', async () => {
		const token = await signChallenge(PROD, 'c-123', 'enroll', 60);
		assert.equal(await verifyChallenge(PROD, token, 'enroll'), 'c-123');
		assert.equal(await verifyChallenge(PROD, token, 'login'), null);
	});

	test('a session does not pass for a challenge, and another origin\'s challenge is refused', async () => {
		assert.equal(await verifyChallenge(PROD, await signSession(PROD, 1, 60), 'login'), null);
		assert.equal(await verifyChallenge(PROD, await signChallenge(DEV, 'c', 'login', 60), 'login'), null);
	});
});
