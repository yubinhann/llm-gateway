import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { LLM_PROVIDER } from '../src/providers/llm-provider';
import { MockProvider } from '../src/providers/mock.provider';
import { RedisService } from '../src/ratelimit/redis.service';

describe('POST /v1/chat/completions', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const fakePrisma = {
      apiKey: { findUnique: async () => ({ id: 'test', revokedAt: null }) },
      requestLog: {
        create: async () => ({}),
        createMany: async () => ({ count: 0 }),
        groupBy: async () => [],
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(fakePrisma)
      .overrideProvider(RedisService)
      .useValue({ eval: async () => [1, 60] })
      .overrideProvider(LLM_PROVIDER)
      .useClass(MockProvider)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('올바른 요청이면 mock 응답을 반환한다', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/chat/completions')
      .set('Authorization', 'Bearer test-key')
      .send({ model: 'fast', messages: [{ role: 'user', content: '안녕' }] })
      .expect(201);

    expect(response.body).toEqual({ content: 'mock 응답: 안녕' });
  });

  it('messages가 비어 있으면 400을 반환한다', async () => {
    await request(app.getHttpServer())
      .post('/v1/chat/completions')
      .set('Authorization', 'Bearer test-key')
      .send({ model: 'fast', messages: [] })
      .expect(400);
  });

  it('없는 모델이면 400을 반환한다', async () => {
    await request(app.getHttpServer())
      .post('/v1/chat/completions')
      .set('Authorization', 'Bearer test-key')
      .send({ model: 'abc', messages: [{ role: 'user', content: '안녕' }] })
      .expect(400);
  });

  it('API 키가 없으면 401을 반환한다', async () => {
    await request(app.getHttpServer())
      .post('/v1/chat/completions')
      .send({ model: 'fast', messages: [{ role: 'user', content: '안녕' }] })
      .expect(401);
  });

  it('stream: true면 SSE로 조각을 보낸다', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/chat/completions')
      .set('Authorization', 'Bearer test-key')
      .send({
        model: 'fast',
        stream: true,
        messages: [{ role: 'user', content: '안녕' }],
      })
      .expect(200)
      .expect('Content-Type', /text\/event-stream/);

    expect(response.text).toContain('data: {"content":"mock"}');
    expect(response.text).toContain('data: [DONE]');
  });

});