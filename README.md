# llm-gateway

![CI](https://github.com/yubinhann/llm-gateway/actions/workflows/ci.yml/badge.svg)

LLM API 호출 앞단에서 **인증, 요청 제한, 장애 대응**을 담당하는 NestJS 게이트웨이입니다.
학습과 설계 검증을 위한 개인 프로젝트입니다.

## 주요 기능

- API 키 발급 및 인증 (DB에는 SHA-256 해시만 저장)
- SSE 스트리밍 응답, 클라이언트 연결이 끊기면 제공자 호출 취소
- Gemini 연동 (테스트에서는 Mock 제공자 사용)
- API 키별 분당 요청 수 제한
- 제공자 오류 재시도, 서킷 브레이커

## 아키텍처

```mermaid
flowchart LR
  C[Client] -->|POST /v1/chat/completions| A[API Key Guard]
  A --> L[Rate Limit Guard]
  L --> S[Chat Service]
  S --> B[Circuit Breaker]
  B --> R[Retry]
  R --> P[LlmProvider]
  P --> G[Gemini API]
  A -.-> DB[(PostgreSQL)]
  L -.-> RD[(Redis)]
```

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| Runtime / Framework | Node.js 24 LTS, NestJS 11, TypeScript |
| Database / ORM | PostgreSQL 17, Prisma 7 |
| Rate limit | Redis |
| Validation | Zod |
| Test / CI | Jest, Supertest, GitHub Actions |
| Infra (로컬) | Docker Compose |

## 실행 방법

```bash
npm install
cp .env.example .env        # 값 채우기
docker compose up -d
npx prisma migrate dev
npx prisma generate
npm run start:dev
```

| 환경 변수 | 설명 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 접속 주소 |
| `REDIS_URL` | Redis 접속 주소 |
| `ADMIN_TOKEN` | 키 발급 API용 관리자 토큰 |
| `GEMINI_API_KEY` | Gemini API 키 |
| `GEMINI_MODEL` | 사용할 Gemini 모델 ID |
| `RATE_LIMIT_RPM` | 키별 분당 요청 수 (기본 10) |

## API

### 키 발급

```bash
curl -X POST http://localhost:3000/admin/keys \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name":"test"}'
```

발급된 키 원문은 이때 한 번만 확인할 수 있습니다.

### 채팅

```bash
curl -N -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer <API_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"model":"fast","stream":true,"messages":[{"role":"user","content":"안녕"}]}'
```

`stream`을 생략하면 `{ "content": "..." }` 형태로 한 번에 응답합니다(201).

### 키 삭제

```bash
curl -i -X DELETE http://localhost:3000/admin/keys/<id> \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

### 비스트리밍 요청의 주요 에러

| 상태 | 상황 |
| --- | --- |
| 400 | 요청 형식 오류 |
| 401 | API 키 없음, 잘못된 키 |
| 429 | 요청 한도 초과 (`Retry-After` 포함) |
| 502 | 제공자 오류 |
| 503 | 서킷 차단 중, Redis 장애 |
| 504 | 제공자 응답 시작 전 타임아웃 |

스트리밍이 시작된 뒤의 제공자 오류는 `{"error":"provider_error"}` 이벤트로 전달합니다.

## 설계 결정

**제공자 인터페이스 분리**
서비스는 `LlmProvider`에만 의존합니다. Mock에서 Gemini로 바꿀 때 모듈의 주입 설정을 교체했습니다.

**원자적인 요청 제한**
Redis Lua 스크립트로 카운터 증가와 만료 설정을 한 번에 실행합니다.

**Redis 장애 시 거절**
제한을 확인할 수 없으면 503을 반환합니다. 가용성보다 비용 보호를 우선했습니다.

**제한적인 재시도**
첫 조각을 받기 전의 네트워크 오류, 429, 5xx만 최대 2회 재시도합니다. 응답 중간에 재시도하면 내용이 중복될 수 있기 때문입니다.

**서킷 브레이커**
연속 5회 실패하면 30초 동안 차단하고, 이후 시험 요청 1건으로 복구를 확인합니다.

**제공자 대체**
Gemini → Groq → Mock 순으로 시도합니다. 응답이 시작되기 전의 실패만 다음 제공자로 넘기고, 제공자마다 서킷 브레이커를 따로 둡니다. 요청 오류(400, 404)는 재시도하지 않고 서킷 실패로도 세지 않습니다.

## 테스트

```bash
npm test           # 서킷 브레이커 단위 테스트
npm run test:e2e   # API 테스트 (DB, Redis, 제공자는 가짜 사용)
```

## 알려진 한계

- 고정 윈도우 방식이라 시간 경계에서 요청이 몰릴 수 있습니다.
- 서킷 상태가 서버 메모리에 있어 인스턴스마다 따로 동작합니다.
- 응답을 받는 도중의 타임아웃은 아직 별도로 분류하지 않습니다.

## 로드맵

- [x] 대체 제공자 전환
- [x] 키 폐기 API
- [ ] 토큰·비용 기록과 토큰 제한
- [ ] k6 부하 테스트와 개선
