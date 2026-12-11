const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { test } = require('node:test');
const { Pool } = require('pg');
const { createDatabase } = require('../db/database');
const { prepare } = require('../db/setup');
const { createApp } = require('../server');

test('LightBnB workflows with PostgreSQL', { skip: !process.env.TEST_DATABASE_URL }, async t => {
  const schema = 'test_' + randomBytes(8).toString('hex');
  const config = { connectionString: process.env.TEST_DATABASE_URL };
  const admin = new Pool(config);
  await admin.query('CREATE SCHEMA ' + schema);
  const pool = new Pool({ ...config, options: '-c search_path=' + schema });
  const server = createApp(createDatabase(pool)).listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.end();
    await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
    await admin.end();
  });
  await prepare(pool);
  await prepare(pool);
  const base = 'http://127.0.0.1:' + server.address().port;
  const guest = {};
  const host = {};
  const listing = {
    title: 'Harbour Test Loft', description: 'Quiet place', city: 'Halifax',
    province: 'Nova Scotia', country: 'Canada', street: '1 Test Lane', post_code: 'B3H 1Y1',
    cost_per_night: '175.50', number_of_bedrooms: 1, number_of_bathrooms: 1, parking_spaces: 0,
  };
  let propertyId;
  let reservationId;
  const future = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  const stay = { start_date: future(45), end_date: future(48) };

  async function call(path, expected, { as, body, method = body ? 'POST' : 'GET' } = {}) {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (as?.cookie) headers.Cookie = as.cookie;
    const response = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) });
    const data = await response.json();
    if (expected !== undefined) assert.equal(response.status, expected, JSON.stringify(data));
    const cookies = response.headers.getSetCookie();
    if (as && cookies.length) as.cookie = cookies.map(value => value.split(';')[0]).join('; ');
    return { ...data, status: response.status };
  }

  await t.test('schema, seeds, and five exercises are repeatable', async () => {
    const results = await pool.query(await readFile('db/exercises.sql', 'utf8'));
    assert.deepEqual(results.map(result => result.rowCount), [1, 1, 1, 3, 3]);
    assert.equal(results[1].rows[0].average_nights, '3.00');
  });

  await t.test('browse and filter by city, price and rating', async () => {
    const { properties } = await call('/api/properties?city=halIFAX&maximum_price_per_night=200&minimum_rating=4', 200);
    assert.deepEqual(properties.map(p => p.title), ['Harbour House']);
    const none = await call('/api/properties?minimum_price_per_night=999', 200);
    assert.deepEqual(none.properties, []);
    await call('/api/properties?start_date=2028-02-31&end_date=2028-03-05', 400);
  });

  await t.test('the expanded catalog has one listing per city and serves its local photos', async () => {
    const { properties } = await call('/api/properties', 200);
    assert.deepEqual(properties.map(({ city }) => city).sort(), [
      'Canmore', 'Halifax', 'Kelowna', 'Montreal', 'Ottawa', 'Quebec City',
      "St. John's", 'Tofino', 'Toronto', 'Vancouver', 'Victoria',
    ]);

    const photos = properties.map(({ thumbnail_photo_url }) => thumbnail_photo_url)
      .filter((url) => url.startsWith('/images/destinations/'));
    assert.equal(new Set(photos).size, 8);
    await Promise.all(photos.map(async (url) => {
      const response = await fetch(base + url, { method: 'HEAD' });
      assert.equal(response.status, 200, url);
      assert.equal(response.headers.get('content-type'), 'image/webp', url);
    }));
    const filtered = await call('/api/properties?city=Tofino', 200);
    assert.deepEqual(filtered.properties.map(({ title }) => title), ['Cedarline Cabin']);
  });

  await t.test('accounts and owner-scoped listing creation', async () => {
    await call('/api/properties', 401, { body: listing });
    const password = 'course-passphrase';
    const account = await call('/users', 201, { as: host, body: { name: 'Test Host', email: 'HOST@example.test', password } });
    assert.equal(account.user.email, 'host@example.test');
    assert.equal(account.user.password_hash, undefined);
    await call('/users', 409, { body: { name: 'Repeat', email: 'host@example.test', password } });
    await call('/users', 201, { as: guest, body: { name: 'Test Guest', email: 'guest@example.test', password } });
    await call('/users/login', 401, { body: { email: 'guest@example.test', password: 'wrong' } });
    const result = await call('/api/properties', 201, { as: host, body: listing });
    propertyId = result.property.id;
  });

  await t.test('overlapping bookings are serialized and trips are private', async () => {
    const body = { property_id: propertyId, ...stay };
    await call('/api/reservations', 409, { as: host, body });
    await call('/api/reservations', 401);
    const attempts = await Promise.all([1, 2].map(() => call('/api/reservations', undefined, { as: guest, body })));
    assert.deepEqual(attempts.map(attempt => attempt.status).sort(), [201, 409]);
    reservationId = attempts.find(attempt => attempt.status === 201).reservation.id;
    const trips = await call('/api/reservations', 200, { as: guest });
    assert.equal(trips.reservations[0].cost_per_night, 17550);
    assert.equal(trips.reservations[0].nights, 3);
    assert.deepEqual((await call('/api/reservations', 200, { as: host })).reservations, []);
    const query = '/api/properties?start_date=' + stay.start_date + '&end_date=' + stay.end_date;
    assert.ok(!(await call(query, 200)).properties.some(property => property.id === propertyId));
    await call('/api/reservations/' + reservationId + '/cancel', 404, { as: host, body: {} });
    await call('/api/reservations/' + reservationId + '/cancel', 200, { as: guest, body: {} });
    assert.ok((await call(query, 200)).properties.some(property => property.id === propertyId));
  });

  await t.test('completed guests can leave one rating and signing out clears the session', async () => {
    const { user } = await call('/users/me', 200, { as: guest });
    const { rows: [stay] } = await pool.query(
      'INSERT INTO reservations (property_id, guest_id, start_date, end_date, cost_per_night) VALUES ($1, $2, CURRENT_DATE - 4, CURRENT_DATE - 1, 17550) RETURNING id',
      [propertyId, user.id]
    );
    const path = '/api/reservations/' + stay.id + '/review';
    const body = { rating: 4, message: 'Quiet and comfortable.' };
    await call(path, 409, { as: host, body });
    await call(path, 201, { as: guest, body });
    await call(path, 409, { as: guest, body });
    const { properties } = await call('/api/properties?minimum_rating=4', 200);
    assert.equal(properties.find(property => property.id === propertyId).average_rating, 4);
    await call('/users/logout', 200, { as: guest, body: {} });
    assert.equal((await call('/users/me', 200, { as: guest })).user, null);
  });
});
