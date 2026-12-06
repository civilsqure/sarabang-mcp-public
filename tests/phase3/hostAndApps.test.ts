import Fastify, { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, BuildAppResult } from '../../src/app.js';
import { loadEnv } from '../../src/config/env.js';

describe('Phase 3 Host MCP Tools & MCP Apps UI Resources (API Key)', () => {
  let mockApi: FastifyInstance;
  let mockApiUrl: string;
  let ctx: BuildAppResult;
  let mcpBaseUrl: string;

  const HOST_KEY = 'sbmcp_host_key_1234567890abcdef';
  const GUEST_KEY = 'sbmcp_guest_key_1234567890abcdef';
  let currentPropertyStatus = 1;
  let lastSearchQuery: Record<string, unknown> = {};

  beforeAll(async () => {
    mockApi = Fastify();

    mockApi.get('/sarabang/users', async (req, reply) => {
      if (req.headers.authorization === `Bearer ${HOST_KEY}`) {
        return {
          statusCode: 200,
          data: { id: 10, uid: 'fb_host_10', name: '박호스트', email: 'host@sarabang.life', isHost: 1 },
        };
      }
      if (req.headers.authorization === `Bearer ${GUEST_KEY}`) {
        return {
          statusCode: 200,
          data: { id: 20, uid: 'fb_guest_20', name: '김게스트', email: 'guest@sarabang.life', isHost: 0 },
        };
      }
      return reply.code(401).send({ error: true, message: 'Unauthorized' });
    });

    mockApi.get('/sarabang/host/v2', async () => ({
      statusCode: 200,
      data: {
        count: 1,
        rows: [
          {
            id: 501,
            address: '서울특별시 마포구 서교동',
            deposit: 300,
            amount: 120,
            maintenanceFee: 100000,
            maintenanceFeeYn: 1,
            buildingType: 1,
            roomType: 1,
            contractTerms: 2,
            trialStayYn: 1,
            propertyV2Detail: { title: '합정역 풀옵션 스튜디오', exclusiveArea: 24, parking: 0, direction: 1 },
          },
        ],
      },
    }));

    mockApi.put('/sarabang/host/v2/:propertyId/status', async (req) => {
      const body = req.body as { status: number };
      currentPropertyStatus = body.status;
      return { statusCode: 200, data: null };
    });

    mockApi.get('/sarabang/host/bookings', async () => ({
      statusCode: 200,
      data: {
        count: 1,
        rows: [
          {
            id: 9001,
            status: 'CONFIRMED',
            requestedAt: '2026-12-10',
            endedAt: '2027-01-10',
            user: { id: 20, name: '김게스트', email: 'guest-pii@example.com', phone: '010-1234-5678' },
            property: { id: 501, address: '서울특별시 마포구 서교동', detail: '101동 302호' },
          },
        ],
      },
    }));

    mockApi.get('/sarabang/health', async () => ({ statusCode: 200, data: { ok: true } }));

    mockApi.get('/sarabang/properties/v2', async (req) => {
      lastSearchQuery = (req.query as Record<string, unknown>) ?? {};
      const cleanRoomOnly = lastSearchQuery.cleanRoomOnly === 'true';
      const rows = [
        {
          id: 501,
          address: '서울특별시 마포구 서교동',
          detail: '101동 302호',
          dongNm: '101동',
          hoNm: '302호',
          contact: '010-9999-0000',
          deposit: 300,
          amount: 120,
          maintenanceFeeYn: 1,
          maintenanceFee: 100000,
          buildingType: 1,
          roomType: 1,
          contractTerms: 2,
          trialStayYn: 1,
          cleanRoomStatus: 'AUTO_VERIFIED',
          cleanRoomTier: 1,
          cleanRoomVerifiedAt: '2026-12-02T00:00:00.000Z',
          cleanRoom: {
            verified: true,
            status: 'AUTO_VERIFIED',
            tier: 1,
            badgeLabel: '클린룸 · 건축물대장 확인',
            verifiedAt: '2026-12-02',
            officialMainUse: '업무시설(오피스텔)',
            approvalYear: 2021,
            isViolationChecked: false,
            officetelNotice: true,
          },
          propertyV2Detail: { title: '합정역 스튜디오', exclusiveArea: '29.85', parking: 0, direction: 1 },
        },
        ...(cleanRoomOnly
          ? []
          : [
              {
                id: 502,
                address: '서울특별시 강남구 역삼동',
                deposit: 500,
                amount: 160,
                maintenanceFeeYn: 1,
                maintenanceFee: 120000,
                buildingType: 1,
                roomType: 2,
                contractTerms: 2,
                trialStayYn: 0,
                cleanRoomStatus: 'UNVERIFIED',
                propertyV2Detail: { title: '역삼 투룸 레지던스', exclusiveArea: '38.50', parking: 0, direction: 3 },
              },
            ]),
      ];
      return { statusCode: 200, data: { count: rows.length, rows } };
    });

    mockApi.get('/sarabang/properties/v2/:propertyId', async (req, reply) => {
      const id = Number((req.params as { propertyId: string }).propertyId);
      if (id === 501) {
        return {
          statusCode: 200,
          data: {
            id: 501,
            address: '서울특별시 마포구 서교동',
            detail: '101동 302호',
            dongNm: '101동',
            hoNm: '302호',
            contact: '010-9999-0000',
            deposit: 300,
            amount: 120,
            maintenanceFeeYn: 1,
            maintenanceFee: 100000,
            buildingType: 1,
            roomType: 1,
            contractTerms: 2,
            trialStayYn: 1,
            cleanRoomStatus: 'AUTO_VERIFIED',
            cleanRoomTier: 1,
            cleanRoomVerifiedAt: '2026-12-02T00:00:00.000Z',
            cleanRoom: {
              verified: true,
              status: 'AUTO_VERIFIED',
              tier: 1,
              badgeLabel: '클린룸 · 건축물대장 확인',
              verifiedAt: '2026-12-02',
              officialMainUse: '업무시설(오피스텔)',
              approvalYear: 2021,
              isViolationChecked: false,
              officetelNotice: true,
            },
            user: { id: 10, name: '박호스트', email: 'secret@host.com' },
            propertyV2Detail: { title: '합정역 스튜디오', exclusiveArea: '24.55', parking: 0, direction: 1 },
          },
        };
      }
      if (id === 502) {
        return {
          statusCode: 200,
          data: {
            id: 502,
            address: '서울특별시 강남구 역삼동',
            contact: '010-8888-0000',
            deposit: 500,
            amount: 160,
            maintenanceFeeYn: 1,
            maintenanceFee: 120000,
            buildingType: 1,
            roomType: 2,
            contractTerms: 2,
            trialStayYn: 0,
            cleanRoomStatus: 'UNVERIFIED',
            user: { id: 11, name: '이호스트', email: 'secret2@host.com' },
            propertyV2Detail: { title: '역삼 투룸 레지던스', exclusiveArea: '38.50', parking: 0, direction: 3 },
          },
        };
      }
      return reply.code(404).send({ statusCode: 404, message: 'Not found' });
    });

    mockApiUrl = await mockApi.listen({ port: 0, host: '127.0.0.1' });

    const config = loadEnv({
      NODE_ENV: 'test',
      PORT: '3000',
      HOST: '127.0.0.1',
      LOG_LEVEL: 'silent',
      MCP_PUBLIC_URL: 'https://mcp.sarabang.life',
      SARABANG_API_BASE_URL: `${mockApiUrl}/sarabang`,
      SARABANG_WEB_URL: 'https://sarabang.life',
      IMAGE_RESOURCE_DOMAINS: 'https://cdn.example.com',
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

  async function mcpRpc(method: string, params: Record<string, unknown>, apiKey?: string) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    };
    if (apiKey) headers['X-API-Key'] = apiKey;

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

  it('일반 게스트 API 키로는 호스트 전용 도구가 차단된다', async () => {
    const hostCall = await mcpRpc('tools/call', { name: 'host_list_properties', arguments: {} }, GUEST_KEY);
    expect(hostCall.json.result.isError).toBe(true);
    expect(hostCall.json.result.content[0].text).toContain('호스트 권한이 없는 계정');
  });

  it('호스트 API 키로 host_list_properties 및 host_update_property_status가 정상 실행된다', async () => {
    const listRes = await mcpRpc('tools/call', { name: 'host_list_properties', arguments: {} }, HOST_KEY);
    expect(listRes.json.result.isError).not.toBe(true);
    expect(listRes.json.result.structuredContent.totalCount).toBe(1);
    expect(listRes.json.result.structuredContent.items[0].manageUrl).toBe(
      'https://sarabang.life/manage/properties/501/edit',
    );

    const statusRes = await mcpRpc(
      'tools/call',
      { name: 'host_update_property_status', arguments: { propertyId: 501, status: 'paused' } },
      HOST_KEY,
    );
    expect(statusRes.json.result.structuredContent.updated).toBe(true);
    expect(statusRes.json.result.structuredContent.statusCode).toBe(2);
    expect(currentPropertyStatus).toBe(2);
  });

  it('MCP Apps UI 리소스(text/html;profile=mcp-app) 및 도구 _meta.ui.resourceUri가 규격대로 제공된다', async () => {
    const toolsRes = await mcpRpc('tools/list', {});
    const tools = toolsRes.json.result.tools as Array<{
      name: string;
      annotations?: { destructiveHint?: boolean };
      _meta?: { ui?: { resourceUri?: string } };
    }>;

    const searchTool = tools.find((t) => t.name === 'search_properties');
    const compareTool = tools.find((t) => t.name === 'compare_properties');
    const hostStatusTool = tools.find((t) => t.name === 'host_update_property_status');

    expect(searchTool?._meta?.ui?.resourceUri).toBe('ui://sarabang/property-cards.html');
    expect(compareTool?._meta?.ui?.resourceUri).toBe('ui://sarabang/property-compare.html');
    expect(hostStatusTool?.annotations?.destructiveHint).toBe(true);

    const resourcesRes = await mcpRpc('resources/list', {});
    const resources = resourcesRes.json.result.resources as Array<{ uri: string; mimeType: string }>;
    expect(resources).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ uri: 'ui://sarabang/property-cards.html', mimeType: 'text/html;profile=mcp-app' }),
        expect.objectContaining({ uri: 'ui://sarabang/property-compare.html', mimeType: 'text/html;profile=mcp-app' }),
      ]),
    );

    const cardHtmlRes = await mcpRpc('resources/read', { uri: 'ui://sarabang/property-cards.html' });
    const htmlContent = cardHtmlRes.json.result.contents[0];
    expect(htmlContent.mimeType).toBe('text/html;profile=mcp-app');
    expect(htmlContent.text).toContain('<!doctype html>');
    expect(htmlContent.text).toContain('<script type="module">');
    expect(htmlContent.text).toContain('pill-clean-room');
    expect(htmlContent.text).toContain('건축물대장 확인');
    expect(htmlContent.text).not.toContain('안전 매물');
    expect(htmlContent.text).not.toContain('전세사기 안심');
    expect(htmlContent.text).not.toContain('클린룸 보증');
    expect(htmlContent._meta?.ui?.csp?.resourceDomains).toContain('https://sarabang.life');
    expect(htmlContent._meta?.ui?.csp?.resourceDomains).toContain('https://cdn.example.com');
    expect(htmlContent._meta?.ui?.csp?.resourceDomains).not.toContain('https://*.amazonaws.com');
    expect(htmlContent._meta?.ui?.csp?.resourceDomains).not.toContain('https://loremflickr.com');

    const compareHtmlRes = await mcpRpc('resources/read', { uri: 'ui://sarabang/property-compare.html' });
    const compareHtml = compareHtmlRes.json.result.contents[0];
    expect(compareHtml.mimeType).toBe('text/html;profile=mcp-app');
    expect(compareHtml.text).toContain('건축물대장 확인(클린룸)');
    expect(compareHtml.text).toContain('공식 용도 · 준공연도');
    expect(compareHtml.text).toContain('등기부등본상 소유권·근저당·압류 등 권리관계나 보증금 안전성을 보증하지 않습니다');
    expect(compareHtml.text).not.toContain('안전 매물');
    expect(compareHtml.text).not.toContain('전세사기 안심');
    expect(compareHtml.text).not.toContain('클린룸 보증');
  });

  it('search_properties가 cleanRoomOnly=true 쿼리를 전달하고 DECIMAL 면적 및 cleanRoom DTO를 반환하며 PII를 제거한다', async () => {
    const searchRes = await mcpRpc('tools/call', {
      name: 'search_properties',
      arguments: { region: '마포구', cleanRoomOnly: true, lang: 'ko' },
    });
    expect(searchRes.json.result.isError).not.toBe(true);
    expect(lastSearchQuery.cleanRoomOnly).toBe('true');

    const sc = searchRes.json.result.structuredContent;
    expect(sc.totalCount).toBe(1);
    expect(sc.items[0].specs.exclusiveAreaSqm).toBe(29.85);
    expect(sc.items[0].cleanRoom.verified).toBe(true);
    expect(sc.items[0].cleanRoom.badgeLabel).toBe('클린룸 · 건축물대장 확인');
    expect(sc.items[0].cleanRoom.officialMainUse).toBe('업무시설(오피스텔)');
    expect(sc.items[0].cleanRoom.approvalYear).toBe(2021);

    const serialized = JSON.stringify(sc);
    expect(serialized).not.toContain('101동');
    expect(serialized).not.toContain('302호');
    expect(serialized).not.toContain('010-9999-0000');
  });

  it('compare_properties가 2개 매물의 최저 월비용/최대 면적/클린룸 인증 하이라이트와 PII 마스킹을 반환한다', async () => {
    const cmpRes = await mcpRpc('tools/call', {
      name: 'compare_properties',
      arguments: { propertyIds: [501, 502], lang: 'ko' },
    });
    expect(cmpRes.json.result.isError).not.toBe(true);
    const sc = cmpRes.json.result.structuredContent;
    expect(sc.comparedCount).toBe(2);
    expect(sc.highlights.lowestMonthlyPropertyId).toBe(501);
    expect(sc.highlights.largestAreaPropertyId).toBe(502);
    expect(sc.highlights.cleanRoomVerifiedIds).toEqual([501]);
    expect(sc.properties[0].specs.exclusiveAreaSqm).toBe(24.55);
    expect(sc.properties[0].cleanRoom.verified).toBe(true);
    expect(sc.properties[1].cleanRoom.verified).toBe(false);
    const serialized = JSON.stringify(sc);
    expect(serialized).not.toContain('secret@host.com');
    expect(serialized).not.toContain('010-9999-0000');
    expect(serialized).not.toContain('101동');
    expect(serialized).not.toContain('302호');
  });

  it('host_list_bookings 응답에서 게스트 이메일·전화번호·상세 호수 등 PII가 제거된다', async () => {
    const res = await mcpRpc('tools/call', { name: 'host_list_bookings', arguments: { page: 1, limit: 10 } }, HOST_KEY);
    expect(res.json.result.isError).not.toBe(true);
    const serialized = JSON.stringify(res.json.result.structuredContent);
    expect(serialized).toContain('9001');
    expect(serialized).not.toContain('guest-pii@example.com');
    expect(serialized).not.toContain('010-1234-5678');
    expect(serialized).not.toContain('101동 302호');
  });

  it('/health 응답에 내부 아키텍처 정보(cacheBackend, authMethod, version)가 노출되지 않는다', async () => {
    const res = await fetch(`${mcpBaseUrl}/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.status).toBe('ok');
    expect(body.upstreamHealthy).toBe(true);
    expect(body.cacheBackend).toBeUndefined();
    expect(body.authMethod).toBeUndefined();
    expect(body.version).toBeUndefined();
  });
});
