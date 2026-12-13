import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/db.js';
import User, { MAX_ITEM_LENGTH, MAX_ITEMS } from '../src/models/user.js';
import { createTestRealm, silentLogger, testConfig } from './helpers.js';

// Integration tests: they require a running MongoDB (MONGODB_URI, see README).
describe('items API', () => {
  let app;
  let realm;
  let token;

  const api = {
    init: (t = token) => request(app).put('/api/me').auth(t, { type: 'bearer' }),
    list: (t = token) => request(app).get('/api/me/items').auth(t, { type: 'bearer' }),
    add: (body, t = token) =>
      request(app).post('/api/me/items').auth(t, { type: 'bearer' }).send(body),
    remove: (index, t = token) =>
      request(app).delete(`/api/me/items/${index}`).auth(t, { type: 'bearer' }),
  };

  beforeAll(async () => {
    await connectDatabase(testConfig.MONGODB_URI);
    await User.init(); // make sure the unique index exists
    realm = await createTestRealm();
    token = await realm.signToken({ sub: 'user-1' });
    app = createApp(testConfig, { logger: silentLogger, keyResolver: realm.keyResolver });
  });

  beforeEach(async () => {
    await User.deleteMany({});
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  });

  it('reports readiness', async () => {
    await request(app).get('/ready').expect(200, { status: 'ready' });
  });

  it('returns 404 while the list is not initialised', async () => {
    await api.list().expect(404);
    await api.add({ item: 'milk' }).expect(404);
    await api.remove(0).expect(404);
  });

  it('initialises the list idempotently', async () => {
    const first = await api.init().expect(201);
    expect(first.body).toEqual({ message: 'List created', items: [] });
    const second = await api.init().expect(200);
    expect(second.body.message).toBe('List already exists');
    expect(await User.countDocuments({ userId: 'user-1' })).toBe(1);
  });

  it('survives concurrent initialisations', async () => {
    const results = await Promise.all([api.init(), api.init(), api.init()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 201]);
    expect(await User.countDocuments({ userId: 'user-1' })).toBe(1);
  });

  it('adds, lists and removes items', async () => {
    await api.init().expect(201);
    await api.add({ item: '  milk ' }).expect(201);
    await api.add({ item: 'eggs' }).expect(201);
    const added = await api.add({ item: 'bread' }).expect(201);
    expect(added.body).toEqual({ message: 'Item added', items: ['milk', 'eggs', 'bread'] });

    const removed = await api.remove(1).expect(200);
    expect(removed.body).toEqual({ message: 'Item removed', items: ['milk', 'bread'] });
    await api.remove(0).expect(200);

    const list = await api.list().expect(200);
    expect(list.body).toEqual({ message: 'List retrieved', items: ['bread'] });
  });

  it('keeps every item when adding concurrently', async () => {
    await api.init().expect(201);
    const items = Array.from({ length: 20 }, (_, i) => `item-${i}`);
    await Promise.all(items.map((item) => api.add({ item }).expect(201)));
    const list = await api.list().expect(200);
    expect(list.body.items.sort()).toEqual([...items].sort());
  });

  it('validates the item', async () => {
    await api.init().expect(201);
    await api.add({}).expect(400);
    await api.add({ item: '   ' }).expect(400);
    await api.add({ item: 42 }).expect(400);
    await api.add({ item: { $gt: '' } }).expect(400);
    await api.add({ item: 'x'.repeat(MAX_ITEM_LENGTH + 1) }).expect(400);
    await api.add({ item: 'x'.repeat(MAX_ITEM_LENGTH) }).expect(201);
  });

  it('rejects malformed JSON bodies with a 400', async () => {
    await api.init().expect(201);
    const res = await request(app)
      .post('/api/me/items')
      .auth(token, { type: 'bearer' })
      .set('Content-Type', 'application/json')
      .send('{"item":')
      .expect(400);
    expect(res.body.message).not.toMatch(/at |\n/); // no stack trace leaked
  });

  it('validates the index', async () => {
    await api.init().expect(201);
    await api.add({ item: 'milk' }).expect(201);
    // Previously a non numeric index silently removed the first element.
    await api.remove('abc').expect(400);
    await api.remove('-1').expect(400);
    await api.remove('0.5').expect(400);
    await api.remove(1).expect(404);
    const list = await api.list().expect(200);
    expect(list.body.items).toEqual(['milk']);
  });

  it('caps the size of a list', async () => {
    await User.create({ userId: 'user-1', itemList: Array(MAX_ITEMS).fill('x') });
    await api.add({ item: 'one too many' }).expect(409);
  });

  it('isolates the lists of different users', async () => {
    const bobToken = await realm.signToken({ sub: 'user-2', preferred_username: 'bob' });
    await api.init().expect(201);
    await api.init(bobToken).expect(201);
    await api.add({ item: 'alice item' }).expect(201);

    const bobList = await api.list(bobToken).expect(200);
    expect(bobList.body.items).toEqual([]);
  });
});
