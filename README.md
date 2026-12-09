![CI](https://github.com/yubinhann/llm-gateway/actions/workflows/ci.yml/badge.svg)

# llm-gateway

여러 LLM 제공자를 하나의 API로 묶는 NestJS 게이트웨이입니다.
학습과 설계 검증을 위한 개인 프로젝트이며, Gemini 연동하고 테스트는 Mock 제공자 사용하고 있습니다.

## 기술 스택

| 구분 | 기술 | 상태 |
| --- | --- | --- |
| Runtime | Node.js 24 LTS | 사용 중 |
| Framework | NestJS 11 | 사용 중 |
| Language | TypeScript | 사용 중 |
| Validation | Zod | 사용 중 |
| Test | Jest, Supertest | 사용 중 |
| Database | PostgreSQL | 사용 중 |
| ORM | Prisma 7 | 사용 중 |
| Cache / Rate limit | Redis | 사용 중 |
| Load test | k6 | 예정 |
| Infra / CI | Docker Compose, GitHub Actions | 예정 |

## 실행 방법

```bash
npm install
docker compose up -d
# .env에 DATABASE_URL, ADMIN_TOKEN, GEMINI_API_KEY, GEMINI_MODEL 설정
npx prisma migrate dev
npx prisma generate
npm run start:dev
```

## API

`POST /v1/chat/completions`

```bash
curl -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer 발급받은_키" \
  -H "Content-Type: application/json" \
  -d '{"model":"fast","stream":true,"messages":[{"role":"user","content":"안녕 반가워"}]}'
```

응답 (201)

```json
{"content":"안녕하세요!"}
{"content":" 반가워요. 오늘 어떤 일로 저를 찾아오셨나요? 무엇"}
{"content":"이든 편하게 말씀해 주세요! 😊"}
```

## 테스트

```bash
npm run test:e2e
```

## 설계 포인트

- 제공자를 `LlmProvider` 인터페이스로 분리해, 서비스 코드 수정 없이 교체할 수 있게 했습니다.
- 요청은 Zod 스키마와 Pipe로 검증하고, 스키마에서 타입을 추론합니다.
- SSE로 응답을 스트리밍하고, 클라이언트 연결이 끊기면 AbortController로 제공자 호출을 취소합니다.
- 서비스 코드를 바꾸지 않고 Mock 제공자를 Gemini 제공자로 교체했습니다.
- Redis Lua 스크립트로 카운터 증가와 만료를 원자적으로 처리합니다.
- Redis 장애 시에는 비용 보호를 위해 요청을 거절(503)합니다.
- 고정 윈도우 방식이라 시간 경계에서 요청이 몰릴 수 있는 한계가 있습니다.

## 진행 상황

- [x] 채팅 API, 요청 검증, Mock 제공자, e2e 테스트
- [x] API 키 발급·인증
- [x] SSE 스트리밍, 실제 제공자 연결
- [x] 요청 수·토큰 제한 (토큰 제한은 예정으로 남기기)
- [ ] 재시도, 대체 모델, 서킷 브레이커
- [ ] 사용량·비용 기록
- [ ] 부하 테스트와 개선
