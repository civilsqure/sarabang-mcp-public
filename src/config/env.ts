import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  MCP_PUBLIC_URL: z.string().url().default('https://mcp.sarabang.life'),
  SARABANG_API_BASE_URL: z.string().url().default('https://api.example.com/sarabang'),
  SARABANG_WEB_URL: z.string().url().default('https://sarabang.life'),
  API_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),

  TRUST_PROXY: z.string().default('false'),
  CORS_ALLOWED_ORIGINS: z.string().default('*'),
  RATE_LIMIT_MAX_PER_MIN: z.coerce.number().int().min(1).max(10000).default(60),
  IMAGE_RESOURCE_DOMAINS: z.string().default(''),

  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(6379),
  REDIS_PASSWORD: z.string().optional(),

  NCP_GEO_BASE_URL: z.string().url().optional(),
  NCP_CLIENT_ID: z.string().optional(),
  NCP_CLIENT_SECRET: z.string().optional(),
});

export type EnvConfig = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): EnvConfig {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`환경변수 검증 실패: ${formatted}`);
  }
  return parsed.data;
}

export const env = loadEnv();
