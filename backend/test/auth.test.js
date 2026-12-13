import { generateKeyPair } from 'jose';
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createTestRealm, silentLogger, testConfig } from './helpers.js';

// These tests never reach the database: requests are rejected by the auth middleware.
describe('authentication', () => {
  let app;
  let realm;

  beforeAll(async () => {
    realm = await createTestRealm();
    app = createApp(testConfig, { logger: silentLogger, keyResolver: realm.keyResolver });
  });

  it('serves public routes without a token', async () => {
    await request(app).get('/').expect(200, { message: 'Public route!' });
    await request(app).get('/health').expect(200, { status: 'ok' });
  });

  it('rejects requests without a token', async () => {
    const res = await request(app).get('/api/me/items').expect(401);
    expect(res.body).toEqual({ message: 'Missing bearer token' });
    expect(res.headers['www-authenticate']).toBe('Bearer');
  });

  it('rejects malformed authorization headers', async () => {
    await request(app).get('/api/me/items').set('Authorization', 'Basic abc').expect(401);
    await request(app).get('/api/me/items').set('Authorization', 'Bearer not-a-jwt').expect(401);
  });

  it('rejects expired tokens', async () => {
    const token = await realm.signToken({}, { expiresIn: '-1m' });
    const res = await request(app).get('/api/me/items').auth(token, { type: 'bearer' }).expect(401);
    expect(res.body.message).toBe('Invalid or expired token');
  });

  it('rejects tokens from another issuer', async () => {
    const token = await realm.signToken({ iss: 'http://evil.test/realms/MyRealm' });
    await request(app).get('/api/me/items').auth(token, { type: 'bearer' }).expect(401);
  });

  it('rejects tokens issued to another client', async () => {
    const token = await realm.signToken({ azp: 'other-client' });
    const res = await request(app).get('/api/me/items').auth(token, { type: 'bearer' }).expect(401);
    expect(res.body.message).toBe('Token was not issued for this client');
  });

  it('rejects tokens signed with an unknown key', async () => {
    const { privateKey } = await generateKeyPair('RS256');
    const token = await realm.signToken({}, { key: privateKey });
    await request(app).get('/api/me/items').auth(token, { type: 'bearer' }).expect(401);
  });

  it('returns a JSON 404 for unknown routes', async () => {
    await request(app).get('/nope').expect(404, { message: 'Not found' });
  });

  it('sets security headers and restricts CORS', async () => {
    const res = await request(app).get('/').set('Origin', 'http://localhost:4000').expect(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:4000');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();

    const other = await request(app).get('/').set('Origin', 'http://evil.test').expect(200);
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });
});
