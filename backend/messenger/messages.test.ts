import request from 'supertest';
import { Service } from 'encore.dev/service';
import api from './messages';
import threadsApi from './threads';

describe('Message Search', () => {
  let threadId: string;

  beforeAll(async () => {
    // Create a thread to test with
    const res = await request(Service)
      .post('/messenger/threads')
      .send({
        memberIds: ['11111111-1111-1111-1111-111111111111'] // Some other user
      });
    expect(res.statusCode).toBe(200);
    threadId = res.body.threadId;

    // Send some messages
    await request(Service).post('/messenger/messages').send({
      threadId,
      body: 'This is the first message.'
    });
    await request(Service).post('/messenger/messages').send({
      threadId,
      body: 'This is the second message, with a unique word: xylophone.'
    });
    await request(Service).post('/messenger/messages').send({
      threadId,
      body: 'This is the third message.'
    });
  });

  it('should return only the message that matches the search query', async () => {
    const res = await request(Service)
      .get(`/messenger/threads/${threadId}/messages?search=xylophone`);

    expect(res.statusCode).toBe(200);
    expect(res.body.messages).toHaveLength(1);
    expect(res.body.messages[0].body).toContain('xylophone');
  });

  it('should return all messages when there is no search query', async () => {
    const res = await request(Service)
      .get(`/messenger/threads/${threadId}/messages`);

    expect(res.statusCode).toBe(200);
    expect(res.body.messages).toHaveLength(3);
  });
});
