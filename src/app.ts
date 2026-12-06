import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { EnvConfig } from './config/env.js';
import { SarabangApiClient } from './client/sarabangApiClient.js';
import { createCacheStore } from './middleware/cache.js';
import { ApiKeyAuthService } from './auth/apiKeyAuth.js';
import { registerMcpHttpRoutes } from './transport/streamableHttp.js';

export interface BuildAppResult {
  app: FastifyInstance;
  closeResources: () => Promise<void>;
}

export function parseTrustProxy(
  raw: string,
): boolean | string | string[] | ((address: string, hop: number) => boolean) {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'false') return false;
  if (trimmed.toLowerCase() === 'true') return true;
  if (/^\d+$/.test(trimmed)) {
    const maxHops = Number(trimmed);
    return (_address: string, hop: number) => hop <= maxHops;
  }
  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : (parts[0] ?? false);
}

export async function buildApp(config: EnvConfig): Promise<BuildAppResult> {
  const app = Fastify({
    logger: { level: config.LOG_LEVEL },
    trustProxy: parseTrustProxy(config.TRUST_PROXY),
    bodyLimit: 1024 * 1024, // 1MB
  });

  const allowedOrigins =
    config.CORS_ALLOWED_ORIGINS === '*'
      ? true
      : config.CORS_ALLOWED_ORIGINS.split(',')
          .map((o) => o.trim())
          .filter(Boolean);

  await app.register(helmet, {
    contentSecurityPolicy: false,
  });

  await app.register(cors, {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'Mcp-Session-Id', 'Accept', 'Accept-Language'],
    exposedHeaders: ['Mcp-Session-Id'],
  });

  const { cache, redis } = createCacheStore({
    host: config.REDIS_HOST,
    port: config.REDIS_PORT,
    password: config.REDIS_PASSWORD,
  });

  await app.register(rateLimit, {
    max: config.RATE_LIMIT_MAX_PER_MIN,
    timeWindow: '1 minute',
    ...(redis ? { redis } : {}),
  });

  const apiClient = new SarabangApiClient({
    baseUrl: config.SARABANG_API_BASE_URL,
    timeoutMs: config.API_TIMEOUT_MS,
    ncpGeoBaseUrl: config.NCP_GEO_BASE_URL,
    ncpClientId: config.NCP_CLIENT_ID,
    ncpClientSecret: config.NCP_CLIENT_SECRET,
  });

  const apiKeyAuth = new ApiKeyAuthService(apiClient, cache);

  const extraImageDomains = config.IMAGE_RESOURCE_DOMAINS.split(',')
    .map((d) => d.trim())
    .filter((d) => d.startsWith('https://'));

  app.get('/health', async (_request, reply) => {
    const healthCacheKey = 'SARA:mcp:health:upstream';
    let cachedHealth = await cache.get<{ ok: boolean }>(healthCacheKey);
    if (!cachedHealth) {
      const ok = await apiClient.checkHealth();
      cachedHealth = { ok };
      await cache.set(healthCacheKey, cachedHealth, 10);
    }
    reply.code(200).send({
      status: 'ok',
      service: 'sarabang-mcp',
      upstreamHealthy: cachedHealth.ok,
      timestamp: new Date().toISOString(),
    });
  });

  registerMcpHttpRoutes(app, {
    apiClient,
    cache,
    apiKeyAuth,
    webBaseUrl: config.SARABANG_WEB_URL,
    extraImageDomains,
  });

  return {
    app,
    closeResources: async () => {
      await cache.close();
    },
  };
}
