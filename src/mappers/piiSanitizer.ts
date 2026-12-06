const SENSITIVE_KEYS = new Set([
  'email',
  'phone',
  'phonenumber',
  'mobile',
  'contact',
  'tel',
  'detail',
  'detailaddress',
  'dongnm',
  'honm',
  'pnu',
  'password',
  'passwd',
  'secret',
  'token',
  'accesstoken',
  'refreshtoken',
  'apikey',
  'uid',
  'firebaseuid',
  'impuid',
  'merchantuid',
  'cardnumber',
  'bankaccount',
  'accountnumber',
  'rrn',
  'ssn',
  'residentnumber',
]);

const MAX_DEPTH = 12;

function normalizeKey(key: string): string {
  return key.replace(/[_-]/g, '').toLowerCase();
}

/**
 * 백엔드 원본 응답을 LLM 컨텍스트로 전달하기 전 민감 PII·인증 필드를 재귀적으로 제거
 */
export function sanitizePii<T>(value: T, depth = 0): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (depth >= MAX_DEPTH) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizePii(item, depth + 1)) as unknown as T;
  }

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(normalizeKey(key))) {
      continue;
    }
    out[key] = sanitizePii(val, depth + 1);
  }
  return out as T;
}
