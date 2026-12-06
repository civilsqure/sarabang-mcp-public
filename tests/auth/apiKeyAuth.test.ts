import Fastify, { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, BuildAppResult } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';

describe('API Key Authentication & Authenticated Guest Tools', () => {
  let mockApi: FastifyInstance;
  let mockApiUrl: string;
  let ctx: BuildAppResult;
  let mcpBaseUrl: string;

  const GUEST_KEY = 'sbmcp_guest_key_1234567890abcdef';
  const wishlistItems = new Set<number>([1042]);

  beforeAll(async () => {
    mockApi = Fastify();

    mockApi.get('/sarabang/users', async (req, reply) => {
      if (req.headers.authorization !== `Bearer ${GUEST_KEY}`) {
        return reply.code(401).send({ error: true, message: 'Unauthorized' });
      }
      return {
        statusCode: 200,
        data: { id: 77, uid: 'fb_uid_77', name: '김사라', email: 'sara@example.com', isHost: 0 },
      };
    });

    mockApi.get('/sarabang/users/wishlists', async () => ({
      statusCode: 200,
      data: {
        count: wishlistItems.size,
        rows: Array.from(wishlistItems).map((pid, idx) => ({
          id: idx + 1,
          propertiesV2: {
            id: pid,
            address: '서울특별시 강남구 역삼동',
            deposit: 500,
            amount: 140,
            buildingType: 1,
            roomType: 1,
            contractTerms: 2,
          },
        })),
      },
    }));

    mockApi.post('/sarabang/users/cart', async () => ({ statusCode: 200, data: null }));

    mockApiUrl = await mockApi.listen({ port: 0, host: '127.0.0.1' });

    const config = loadEnv({
      NODE_ENV: 'test',
      PORT: '3000',
      HOST: '127.0.0.1',
      LOG_LEVEL: 'silent',
      MCP_PUBLIC_URL: 'https://mcp.sarabang.life',
      SARABANG_API_BASE_URL: `${mockApiUrl}/sarabang`,
      SARABANG_WEB_URL: 'https://sarabang.life',
    });
    ctx = await buildApp(config);
    mcpBaseUrl = await ctx.app.listen({ port: 0, host: '127.0.0.1' });
  });

  afterAll(async () => {
    if (ctx) {
      await ctx.app.close();
      await ctx.closeResources();
    }
    if (mockApi) {
      await mockApi.close();
    }
  });

  async function mcpRpc(
    method: string,
    params: Record<string, unknown>,
    auth?: { header: 'x-api-key' | 'authorization'; value: string },
  ) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    };
    if (auth) headers[auth.header] = auth.value;

    const res = await fetch(`${mcpBaseUrl}/`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const text = await res.text();
    const dataLine = text.split('\n').find((line) => line.startsWith('data: '));
    const json = dataLine ? JSON.parse(dataLine.slice(6)) : JSON.parse(text);
    return { status: res.status, json };
  }

  it('잘못된 API 키로 호출 시 401과 발급 안내 메시지를 반환한다', async () => {
    const res = await mcpRpc('tools/list', {}, { header: 'x-api-key', value: 'sbmcp_invalid_key_000000' });
    expect(res.status).toBe(401);
    expect(res.json.error).toBe('invalid_api_key');
    expect(res.json.message).toContain('https://sarabang.life/mcp');
  });

  it('sbmcp_ 접두사가 없는 토큰(임의 문자열/JWT 등)은 즉시 401 거부된다', async () => {
    const res = await mcpRpc(
      'tools/list',
      {},
      { header: 'authorization', value: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.fake.sig' },
    );
    expect(res.status).toBe(401);
    expect(res.json.error).toBe('invalid_api_key');
  });

  it('API 키 없이 개인화 도구 호출 시 친화적 안내 에러를 반환한다', async () => {
    const res = await mcpRpc('tools/call', { name: 'get_my_wishlists', arguments: {} });
    expect(res.status).toBe(200);
    expect(res.json.result.isError).toBe(true);
    expect(res.json.result.content[0].text).toContain('API 키 인증이 필요합니다');
  });

  it('X-API-Key와 Authorization Bearer 헤더 모두로 게스트 도구(위시리스트·장바구니)가 정상 동작한다', async () => {
    const wishRes = await mcpRpc(
      'tools/call',
      { name: 'get_my_wishlists', arguments: { page: 1, limit: 10 } },
      { header: 'x-api-key', value: GUEST_KEY },
    );
    expect(wishRes.status).toBe(200);
    expect(wishRes.json.result.isError).not.toBe(true);
    expect(wishRes.json.result.structuredContent.totalCount).toBe(1);

    const cartRes = await mcpRpc(
      'tools/call',
      {
        name: 'prepare_booking_cart',
        arguments: { propertyId: 1042, requestedAt: '2026-12-10', endedAt: '2027-03-10' },
      },
      { header: 'authorization', value: `Bearer ${GUEST_KEY}` },
    );
    expect(cartRes.status).toBe(200);
    expect(cartRes.json.result.structuredContent.addedToCart).toBe(true);
    expect(cartRes.json.result.structuredContent.checkoutUrl).toContain('https://sarabang.life/properties/1042');
  });
});
