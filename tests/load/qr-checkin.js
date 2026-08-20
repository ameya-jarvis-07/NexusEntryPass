/**
 * EventPass — k6 High-Concurrency Check-in Load Test
 * 
 * Tests the atomic gate check-in endpoint (POST /validate-qr) under 100, 250, and 500 concurrent requests.
 * 
 * Verifies Non-Negotiable Concurrency Requirement (Rule 7, Rule 11, Section 24 & 27):
 * When multiple concurrent requests attempt to check in with the SAME QR token,
 * EXACTLY ONE must receive `ENTRY APPROVED`, and all concurrent/subsequent requests
 * MUST receive `ALREADY USED`.
 * 
 * Usage:
 * k6 run -e SUPABASE_URL=https://<project-ref>.supabase.co \
 *        -e VOLUNTEER_JWT=<volunteer_auth_token> \
 *        -e TEST_QR_TOKEN=<active_qr_token> \
 *        tests/load/qr-checkin.js
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

// Custom metrics to verify atomic uniqueness
const approvedCounter = new Counter('entry_approved_count');
const alreadyUsedCounter = new Counter('already_used_count');
const otherErrorCounter = new Counter('other_error_count');

export const options = {
  scenarios: {
    // 1. Warm-up stage: 100 concurrent requests
    concurrency_100: {
      executor: 'per-vu-iterations',
      vus: 100,
      iterations: 1,
      maxDuration: '30s',
      startTime: '0s',
    },
    // 2. High load stage: 250 concurrent requests
    concurrency_250: {
      executor: 'per-vu-iterations',
      vus: 250,
      iterations: 1,
      maxDuration: '30s',
      startTime: '35s',
    },
    // 3. Peak stress burst: 500 concurrent requests
    concurrency_500: {
      executor: 'per-vu-iterations',
      vus: 500,
      iterations: 1,
      maxDuration: '45s',
      startTime: '70s',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<350'], // 95% of requests must respond under 350ms
    http_req_failed: ['rate<0.01'],    // Network failure rate < 1%
  },
};

const BASE_URL = __ENV.SUPABASE_URL || 'http://localhost:54321';
const VOLUNTEER_TOKEN = __ENV.VOLUNTEER_JWT || 'mock-volunteer-jwt-token';
const TEST_TOKEN = __ENV.TEST_QR_TOKEN || 'ep_test_participant_token_001837';

export default function () {
  const url = `${BASE_URL}/functions/v1/validate-qr`;

  const payload = JSON.stringify({
    qr_token: TEST_TOKEN,
    gate: 'Main Gate',
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${VOLUNTEER_TOKEN}`,
    },
    timeout: '10s',
  };

  const response = http.post(url, payload, params);

  const isStatus200 = check(response, {
    'status is 200': (r) => r.status === 200,
  });

  if (isStatus200) {
    try {
      const json = response.json();
      if (json.result === 'APPROVED' && json.success === true) {
        approvedCounter.add(1);
      } else if (json.result === 'ALREADY_USED') {
        alreadyUsedCounter.add(1);
      } else {
        otherErrorCounter.add(1);
      }
    } catch {
      otherErrorCounter.add(1);
    }
  } else {
    otherErrorCounter.add(1);
  }

  sleep(0.1);
}

export function handleSummary(data) {
  const approved = data.metrics.entry_approved_count ? data.metrics.entry_approved_count.values.count : 0;
  const alreadyUsed = data.metrics.already_used_count ? data.metrics.already_used_count.values.count : 0;
  const otherErrors = data.metrics.other_error_count ? data.metrics.other_error_count.values.count : 0;

  console.log('\n==================================================');
  console.log('EVENTPASS CONCURRENCY CHECK-IN TEST RESULTS');
  console.log('==================================================');
  console.log(`Total Requests: ${data.metrics.iterations.values.count}`);
  console.log(`ENTRY APPROVED: ${approved} (Target: Exactly 1)`);
  console.log(`ALREADY USED:   ${alreadyUsed}`);
  console.log(`Errors/Invalid: ${otherErrors}`);
  console.log('==================================================\n');

  return {
    stdout: JSON.stringify({
      approved_count: approved,
      already_used_count: alreadyUsed,
      other_errors: otherErrors,
      passed_atomic_guarantee: approved === 1,
    }, null, 2),
  };
}
