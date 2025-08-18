import request from 'supertest';
import { Service } from 'encore.dev/service';
import api from './entries';

describe('Journal Entry Insights', () => {
  let entryId: string;

  beforeAll(async () => {
    // Create a journal entry to test with
    const res = await request(Service)
      .post('/journal/entries')
      .send({
        title: 'Test Entry for Insights',
        content: 'This is a test entry to see if we can get AI insights.'
      });
    expect(res.statusCode).toBe(200);
    entryId = res.body.id;
  });

  it('should stream back AI insights for a journal entry', async () => {
    const res = await request(Service)
      .post(`/journal/entries/${entryId}/insights`);

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/event-stream/);
    expect(res.text).not.toBe('');
  });

  afterAll(async () => {
    // Clean up the created entry
    await request(Service).delete(`/journal/entries/${entryId}`);
  });
});
