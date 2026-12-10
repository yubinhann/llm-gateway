
import http from 'k6/http';
import { check } from 'k6';

export const options = {
    stages: [
        { duration: '10s', target: 20 },
        { duration: '30s', target: 50 },
        { duration: '30s', target: 100 },
        { duration: '10s', target: 0 },
    ],
    thresholds: {
        http_req_failed: ['rate<0.01'],
        http_req_duration: ['p(95)<500'],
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