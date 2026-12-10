# llm-gateway

![CI](https://github.com/yubinhann/llm-gateway/actions/workflows/ci.yml/badge.svg)

LLM API 호출 앞단에서 **인증, 요청 제한, 장애 대응, 사용량 기록**을 담당하는 NestJS 게이트웨이입니다.
학습과 설계 검증을 위한 개인 프로젝트입니다.

## 주요 기능

- API 키 발급·폐기 및 인증 (DB에는 SHA-256 해시만 저장)
- SSE 스트리밍 응답, 클라이언트 연결이 끊기면 제공자 호출 취소
- Gemini, Groq 연동과 Mock 제공자 (테스트와 시연용)
- 제공자 장애 시 다음 제공자로 자동 전환 (Gemini → Groq → Mock)
- 제공자별 재시도와 서킷 브레이커
- API 키별 분당 요청 수 제한
- 요청별 사용 기록과 키별 사용량 조회

## 아키텍처

```mermaid
flowchart LR
  C[Client] -->|POST /v1/chat/completions| A[API Key Guard]
  A --> L[Rate Limit Guard]
  L --> CC[Chat Controller]
  CC --> FB

  subgraph FB["Fallback Provider (제공자마다 재시도 + 서킷 브레이커)"]
    direction LR
    G[Gemini] -->|실패 시| Q[Groq] -->|실패 시| M[Mock]
  end

  A -.->|키 조회| DB[(PostgreSQL)]
  L -.->|카운터| RD[(Redis)]
  CC -.->|사용 기록, 비동기| DB
```

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| Runtime / Framework | Node.js 24 LTS, NestJS 11, TypeScript |
| Database / ORM | PostgreSQL 17, Prisma 7 |
| Rate limit | Redis |
| LLM 제공자 | Gemini, Groq (OpenAI 호환 형식) |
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
| `ADMIN_TOKEN` | 키 발급·폐기 API용 관리자 토큰 |
| `GEMINI_API_KEY` | Gemini API 키 |
| `GEMINI_MODEL` | 사용할 Gemini 모델 ID |
| `GROQ_API_KEY` | Groq API 키 |
| `GROQ_MODEL` | 사용할 Groq 모델 ID |
| `LLM_PROVIDERS` | 제공자 우선순위, 쉼표로 구분 (기본 `gemini`, 예: `gemini,groq,mock`) |
| `RATE_LIMIT_RPM` | 키별 분당 요청 수 (기본 10) |

`mock`은 가짜 응답을 돌려주므로 시연이나 테스트에서만 목록에 넣습니다.

## API

### 키 발급

```bash
curl -X POST http://localhost:3000/admin/keys \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name":"test"}'
```

발급된 키 원문은 이때 한 번만 확인할 수 있습니다.

### 키 폐기

```bash
curl -i -X DELETE http://localhost:3000/admin/keys/<id> \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

성공하면 204, 없거나 이미 폐기된 키는 404입니다. 폐기된 키는 이후 요청에서 401이 됩니다.

### 채팅

```bash
curl -N -X POST http://localhost:3000/v1/chat/completions \
  -H "Authorization: Bearer <API_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"model":"fast","stream":true,"messages":[{"role":"user","content":"안녕"}]}'
```

`stream`을 생략하면 `{ "content": "..." }` 형태로 한 번에 응답합니다(201).

### 사용량 조회

```bash
curl http://localhost:3000/v1/usage \
  -H "Authorization: Bearer <API_KEY>"
```

```json
[
  { "provider": "gemini", "status": "success", "count": 3 },
  { "provider": "groq", "status": "success", "count": 1 }
]
```

`provider`가 `null`인 행은 응답을 시작하지 못한 요청입니다. `status`는 `success`, `failed`, `cancelled`입니다.

### 비스트리밍 요청의 주요 에러

| 상태 | 상황 |
| --- | --- |
| 400 | 요청 형식 오류 |
| 401 | API 키 없음, 잘못된 키, 폐기된 키 |
| 429 | 요청 한도 초과 (`Retry-After` 포함) |
| 502 | 모든 제공자 실패 |
| 503 | 모든 제공자의 서킷 차단 중, Redis 장애 |
| 504 | 제공자 응답 시작 전 타임아웃 |

스트리밍이 시작된 뒤의 제공자 오류는 `{"error":"provider_error"}` 이벤트로 전달합니다.

## 설계 결정

**제공자 인터페이스 분리**
서비스는 `LlmProvider`에만 의존합니다. 제공자를 추가해도 서비스 코드는 바뀌지 않고, 모듈의 조립 설정만 달라집니다.

**원자적인 요청 제한**
Redis Lua 스크립트로 카운터 증가와 만료 설정을 한 번에 실행합니다.

**Redis 장애 시 거절**
제한을 확인할 수 없으면 503을 반환합니다. 가용성보다 비용 보호를 우선했습니다.

**제한적인 재시도**
첫 조각을 받기 전의 네트워크 오류, 429, 5xx만 최대 2회 재시도합니다. 응답 중간에 재시도하면 내용이 중복될 수 있기 때문입니다.

**제공자별 서킷 브레이커**
연속 5회 실패하면 30초 동안 차단하고, 이후 시험 요청 1건으로 복구를 확인합니다. 제공자마다 따로 두어 한 곳의 장애가 다른 곳으로 번지지 않습니다. 요청 자체의 오류(400, 404)와 클라이언트 취소는 실패로 세지 않습니다.

**제공자 대체**
`LLM_PROVIDERS` 순서대로 시도합니다. 응답이 시작되기 전의 실패와 차단만 다음 제공자로 넘기고, 응답이 시작된 뒤에는 내용이 섞이지 않도록 전환하지 않습니다. 모두 실패하면 차단(503)보다 실제 원인(502, 504)을 알려줍니다.

**비동기 사용 기록**
요청의 키, 응답한 제공자, 성공 여부, 걸린 시간을 저장합니다. 응답을 기다리게 하지 않도록 기다리지 않고 저장하며, 저장에 실패해도 요청은 영향을 받지 않고 로그만 남깁니다.

## 테스트

```bash
npm test           # 서킷 브레이커, 제공자 전환, Groq 제공자 단위 테스트
npm run test:e2e   # API 테스트 (DB, Redis, 제공자는 가짜 사용)
```

## 알려진 한계

- 고정 윈도우 방식이라 시간 경계에서 요청이 몰릴 수 있습니다.
- 서킷 상태가 서버 메모리에 있어 인스턴스마다 따로 동작합니다.
- 응답을 받는 도중의 타임아웃은 아직 별도로 분류하지 않습니다.
- 토큰 수와 비용은 기록하지 않습니다. 요청 수, 제공자, 성공 여부, 지연 시간만 저장합니다.
- 요청 형식 오류(400), 인증 실패(401), 한도 초과(429)는 사용 기록에 남지 않습니다.
- 서버가 종료되는 순간에는 아직 저장되지 않은 기록이 유실될 수 있습니다.
- 요청 형식은 OpenAI Chat Completions의 일부만 따르며, 완전한 호환은 아닙니다.
- 키 캐시는 30초 동안 유지되며, 폐기 시 캐시를 즉시 비웁니다. 인스턴스를 여러 대로 늘리면 다른 인스턴스는 최대 30초 늦게 반영됩니다.
- 사용 기록은 모아서 저장하므로, 비정상 종료 시 최대 1초분이 유실될 수 있고 과부하에서는 버려질 수 있습니다.
- 잘못된 키는 캐시하지 않아 매번 DB를 조회합니다.

## 로드맵

- [x] API 키 발급·인증
- [x] SSE 스트리밍, 실제 제공자 연결
- [x] 키별 요청 수 제한
- [x] 재시도, 서킷 브레이커
- [x] 대체 제공자 전환
- [x] 키 폐기 API
- [x] 사용 기록과 조회
- [ ] 토큰·비용 기록과 토큰 제한
- [x] k6 부하 테스트와 개선

## 부하 테스트

측정 환경: 개발용 노트북 한 대, 게이트웨이·PostgreSQL·Redis·k6 모두 같은 머신, Mock 제공자(응답 지연 0).
절대 수치가 아니라 개선 전후의 상대 비교를 위한 측정입니다.

| 단계 | 처리량 | p95 |
| --- | --- | --- |
| 기준 (요청마다 디버그 로그) | 2,049 req/s | 454ms |
| 디버그 로그 제거 | 2,718 req/s | 333ms |
| API 키 조회 캐시 + 사용 기록 모아서 저장 | 최대 9,035 req/s | 77ms |

1,000명 동시 접속 기준입니다. 마지막 구성에서는 저장 속도(약 4,000건/초)가 요청 속도를 못 따라가서
기록의 일부를 버렸고, 초당 3,000건 일정 부하에서는 기록 유실 없이 p95 37ms를 유지했습니다.

배운 점

- 요청마다 찍는 로그 한 줄이 처리량을 약 30% 깎았습니다.
- 사용 기록을 건별로 저장하는 것이 가장 큰 병목이었고, 저장을 끄면 처리량이 2배가 됐습니다.
- 키 조회를 DB에서 캐시로 옮기자 DB 부하가 줄었습니다.
- 모아서 저장하는 방식은 과부하 시 버퍼 상한으로 메모리를 보호하고, 버린 건수를 로그로 남깁니다.
