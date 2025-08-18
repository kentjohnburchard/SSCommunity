import request from 'supertest';
import { Service } from 'encore.dev/service';
import api from './assistant';
import path from 'path';
import fs from 'fs';

describe('AI Assistant File Analysis', () => {
  it('should accept a file and stream back a response', async () => {
    // Create a dummy file for testing
    const filePath = path.join(__dirname, 'test.txt');
    fs.writeFileSync(filePath, 'This is a test file.');

    const res = await request(Service)
      .post('/ai/analyzeFile')
      .attach('file', filePath)
      .field('message', 'Analyze this test file.');

    expect(res.statusCode).toBe(200);
    // For streaming responses, we can check the content type
    // and that the response body is not empty.
    expect(res.headers['content-type']).toMatch(/text\/event-stream/);
    expect(res.text).not.toBe('');

    // Clean up the dummy file
    fs.unlinkSync(filePath);
  });
});
