import http from 'k6/http';
import { check } from 'k6';

export const options = {
    scenarios: {
        steady: {
            executor: 'constant-arrival-rate',
            rate: Number(__ENV.RATE || 3000),
            timeUnit: '1s',
            duration: '60s',
            preAllocatedVUs: 300,
            maxVUs: 1000,
        },
    },
    thresholds: {
        http_req_failed: ['rate<0.01'],
        http_req_duration: ['p(95)<200'],
    },
};

const BASE = __ENV.BASE_URL || 'http://localhost:3000';
const body = JSON.stringify({
    model: 'fast',
    messages: [{ role: 'user', content: '안녕' }],
});
const params = {
    headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${__ENV.API_KEY}`,
    },
};

export default function () {
    const res = http.post(`${BASE}/v1/chat/completions`, body, params);
    check(res, { 'status 201': (r) => r.status === 201 });
}