import crypto from 'node:crypto';
import { IncomingHttpHeaders } from 'node:http';
import { SarabangApiClient } from '../client/sarabangApiClient.js';
import { CacheStore } from '../middleware/cache.js';
import { DEFAULT_MCP_SCOPES, MCP_SCOPES, McpScope } from './scopes.js';

export const MCP_API_KEY_PREFIX = 'sbmcp_';
const AUTH_CACHE_TTL_SEC = 15;

export interface AuthContext {
  userId: number;
  uid: string;
  name: string | null;
  isHost: number;
  scopes: McpScope[];
  apiKey: string;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

/**
 * 요청 헤더에서 API 키 추출 (X-API-Key 우선, 없으면 Authorization: Bearer <key>)
 */
export function extractApiKey(headers: IncomingHttpHeaders): { present: boolean; key: string | null } {
  const xApiKey = headers['x-api-key'];
  if (typeof xApiKey === 'string' && xApiKey.trim().length > 0) {
    return { present: true, key: xApiKey.trim() };
  }

  const authHeader = headers.authorization;
  if (typeof authHeader === 'string' && authHeader.trim().length > 0) {
    const [scheme, token] = authHeader.trim().split(/\s+/);
    if (scheme?.toLowerCase() === 'bearer' && token && token.trim().length > 0) {
      return { present: true, key: token.trim() };
    }
    return { present: true, key: null };
  }

  return { present: false, key: null };
}

export class ApiKeyAuthService {
  constructor(
    private readonly apiClient: SarabangApiClient,
    private readonly cache: CacheStore,
  ) {}

  private cacheKey(apiKey: string): string {
    return `SARA:mcp:auth_cache:${sha256Hex(apiKey)}`;
  }

  async verifyApiKey(apiKey: string): Promise<AuthContext | null> {
    if (!apiKey || apiKey.length < 16 || !apiKey.startsWith(MCP_API_KEY_PREFIX)) {
      return null;
    }

    const cached = await this.cache.get<Omit<AuthContext, 'apiKey'>>(this.cacheKey(apiKey));
    if (cached) {
      return { ...cached, apiKey };
    }

    try {
      const user = await this.apiClient.getCurrentUser(apiKey);
      if (!user || !user.id) {
        return null;
      }

      const isHost = Number(user.isHost ?? 0);
      const scopes: McpScope[] = isHost >= 1 ? [...MCP_SCOPES] : [...DEFAULT_MCP_SCOPES];

      const identity: Omit<AuthContext, 'apiKey'> = {
        userId: Number(user.id),
        uid: String(user.uid ?? ''),
        name: user.name ?? null,
        isHost,
        scopes,
      };

      await this.cache.set(this.cacheKey(apiKey), identity, AUTH_CACHE_TTL_SEC);
      return { ...identity, apiKey };
    } catch {
      return null;
    }
  }
}
