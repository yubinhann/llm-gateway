import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('POST /v1/chat/completions', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1'); // main.ts와 똑같이
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('올바른 요청이면 mock 응답을 반환한다', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/chat/completions')
      .send({ model: 'fast', messages: [{ role: 'user', content: '안녕' }] })
      .expect(201);

    expect(response.body).toEqual({ content: 'mock 응답: 안녕' });
  });

  it('messages가 비어 있으면 400을 반환한다', async () => {
    await request(app.getHttpServer())
      .post('/v1/chat/completions')
      .send({ model: 'fast', messages: [] })
      .expect(400);
  });

  it('없는 모델이면 400을 반환한다', async () => {
    await request(app.getHttpServer())
      .post('/v1/chat/completions')
      .send({ model: 'abc', messages: [{ role: 'user', content: '안녕' }] })
      .expect(400);
  });

});