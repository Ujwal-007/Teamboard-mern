import request from 'supertest';
import app from '../src/app.js';

describe('API basics (no database needed)', () => {
  test('health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('boards require authentication', async () => {
    const res = await request(app).get('/api/boards');
    expect(res.status).toBe(401);
  });

  test('register rejects short passwords', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'a@b.com', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/8 characters/);
  });

  test('register rejects bad email', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', email: 'nope', password: 'longenough1' });
    expect(res.status).toBe(400);
  });

  test('unknown route returns 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
  });
});
