import request from 'supertest';
import { Service } from 'encore.dev/service';

const NUM_REQUESTS = 20;
const RESPONSE_TIME_THRESHOLD_MS = 1000; // Looser threshold for AI requests

describe('Performance Tests', () => {
  it('/ai/chat should have an average response time below the threshold', async () => {
    const promises = [];
    const start = Date.now();

    for (let i = 0; i < NUM_REQUESTS; i++) {
      promises.push(
        request(Service)
          .post('/ai/chat')
          .send({ message: `performance test ${i}` })
      );
    }

    await Promise.all(promises);

    const end = Date.now();
    const averageResponseTime = (end - start) / NUM_REQUESTS;

    console.log(`Average response time for /ai/chat: ${averageResponseTime.toFixed(2)}ms`);
    expect(averageResponseTime).toBeLessThan(RESPONSE_TIME_THRESHOLD_MS);
  }, 30000); // Increase timeout for this test
});
