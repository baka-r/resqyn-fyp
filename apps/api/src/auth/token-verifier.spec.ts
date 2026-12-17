import { ConfigService } from '@nestjs/config';
import { SignJWT } from 'jose';
import { TokenError, TokenVerifier } from './token-verifier.js';

const SECRET = 'a-test-secret-that-is-at-least-32-characters-long';
const key = (value: string) => new TextEncoder().encode(value);

function config(secret: string | undefined) {
  return { get: () => secret } as unknown as ConfigService<never, true>;
}

async function sign(
  claims: Record<string, unknown>,
  options: { secret?: string; exp?: string | number; aud?: string } = {},
) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject('11111111-1111-4111-8111-111111111111')
    .setAudience(options.aud ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(options.exp ?? '15m')
    .sign(key(options.secret ?? SECRET));
}

describe('TokenVerifier', () => {
  const verifier = new TokenVerifier(config(SECRET));
  const claims = { email: 'a@uni.edu', session_id: 'session-1' };

  it('accepts a valid access token and returns the user and session ids', async () => {
    const result = await verifier.verify(await sign(claims));
    expect(result).toEqual({
      authUserId: '11111111-1111-4111-8111-111111111111',
      email: 'a@uni.edu',
      sessionId: 'session-1',
    });
  });

  it('reports an expired token as expired (session expiry)', async () => {
    const expired = await sign(claims, { exp: Math.floor(Date.now() / 1000) - 60 });
    await expect(verifier.verify(expired)).rejects.toMatchObject({ reason: 'expired' });
  });

  it('rejects a token signed with another secret', async () => {
    const forged = await sign(claims, {
      secret: 'another-secret-that-is-also-32-characters-long!!',
    });
    await expect(verifier.verify(forged)).rejects.toMatchObject({ reason: 'invalid' });
  });

  it('rejects a token for another audience, a tampered token and garbage', async () => {
    await expect(verifier.verify(await sign(claims, { aud: 'service' }))).rejects.toBeInstanceOf(
      TokenError,
    );
    const good = await sign(claims);
    await expect(verifier.verify(`${good.slice(0, -3)}abc`)).rejects.toBeInstanceOf(TokenError);
    await expect(verifier.verify('not-a-token')).rejects.toBeInstanceOf(TokenError);
  });

  it('rejects a token without a session id', async () => {
    await expect(verifier.verify(await sign({ email: 'a@uni.edu' }))).rejects.toMatchObject({
      reason: 'invalid',
    });
  });

  it('refuses to start without a secret', () => {
    expect(() => new TokenVerifier(config(undefined))).toThrow(/GOTRUE_JWT_SECRET/);
  });
});
