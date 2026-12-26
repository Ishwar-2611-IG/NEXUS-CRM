import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';

describe('HTTP application', () => {
  it('reports invalid JSON as a client error', async () => {
    const response = await request(createApp()).post('/api/v1/auth/login').type('json').send('{');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_BODY');
    expect(response.headers['cache-control']).toBe('no-store');
  });
  it('exposes a health endpoint without database access', async () => {
    const response = await request(createApp()).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ success: true, data: { status: 'ok' } });
  });
  it('protects Prometheus metrics with the configured bearer token', async () => {
    const denied = await request(createApp()).get('/metrics');
    expect(denied.status).toBe(404);
    const allowed = await request(createApp())
      .get('/metrics')
      .set('Authorization', `Bearer ${process.env.METRICS_TOKEN}`);
    expect(allowed.status).toBe(200);
    expect(allowed.text).toContain('nexus_http_requests_total');
  });
  it('returns a consistent 404 for unknown routes', async () => {
    const response = await request(createApp()).get('/not-a-route');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
  it('rejects unauthenticated CRM access before database queries', async () => {
    const response = await request(createApp()).get('/api/v1/leads');
    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });
  it('rejects a malformed registration body before database queries', async () => {
    const response = await request(createApp())
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:5173')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'not-an-email' });
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
