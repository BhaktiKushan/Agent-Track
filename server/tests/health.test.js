import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

describe('API foundation', () => {
  it('GET /api/health returns ok status and metadata', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('AgentTrack API');
    expect(typeof res.body.timezone).toBe('string');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('GET /api/unknown returns 404 with standard error shape', async () => {
    const res = await request(app).get('/api/unknown');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      message: 'API route not found',
      errors: [],
    });
  });
});
