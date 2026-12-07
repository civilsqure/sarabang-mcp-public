import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { AuthContext } from '../../auth/apiKeyAuth.js';
import { hasScope, McpScope } from '../../auth/scopes.js';
import { buildPropertyWebUrl, mapPropertySummary } from '../../mappers/propertyMapper.js';
import { sanitizePii } from '../../mappers/piiSanitizer.js';
import { logToolAudit } from '../../middleware/auditLogger.js';
import { AuthenticatedToolContext } from './userTools.js';

const HOST_STATUS_TO_CODE = {
  inactive: 0,
  active: 1,
  paused: 2,
} as const;

function requireHostAuth(
  ctx: AuthenticatedToolContext,
  scope: McpScope,
): { ok: true; bearer: string; auth: AuthContext } | { ok: false; response: { isError: true; content: Array<{ type: 'text'; text: string }> } } {
  if (!ctx.authContext) {
    const guideUrl = `${ctx.webBaseUrl.replace(/\/+$/, '')}/mcp`;
    return {
      ok: false,
      response: {
        isError: true,
        content: [
          {
            type: 'text',
            text: `호스트 전용 도구입니다. 호스트 계정으로 ${guideUrl} 에서 API 키를 발급받아 X-API-Key 또는 Authorization: Bearer 헤더에 설정해 주세요.`,
          },
        ],
      },
    };
  }

  if (Number(ctx.authContext.isHost) < 1) {
    return {
      ok: false,
      response: {
        isError: true,
        content: [
          {
            type: 'text',
            text: '호스트 권한이 없는 계정입니다. 사라방 호스트 등록·승인 후 이용할 수 있습니다.',
          },
        ],
      },
    };
  }

  if (!hasScope(ctx.authContext.scopes, scope)) {
    return {
      ok: false,
      response: {
        isError: true,
        content: [
          {
            type: 'text',
            text: `권한이 부족합니다. 필요한 권한: ${scope}`,
          },
        ],
      },
    };
  }

  return { ok: true, bearer: ctx.authContext.apiKey, auth: ctx.authContext };
}

export function registerHostTools(server: McpServer, ctx: AuthenticatedToolContext): void {
  // 1. 내 등록 매물(V2) 목록 조회
  server.registerTool(
    'host_list_properties',
    {
      title: '호스트 내 매물 목록 조회',
      description: '로그인한 호스트 계정에 등록된 사라방 V2 매물 목록과 상태를 조회합니다. (필요 스코프: host:read)',
      inputSchema: {
        page: z.number().int().min(1).default(1),
        limit: z.number().int().min(1).max(20).default(10),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const start = Date.now();
      const gate = requireHostAuth(ctx, 'host:read');
      if (!gate.ok) return gate.response;

      try {
        const res = await ctx.apiClient.hostListPropertiesV2(gate.bearer, args.page, args.limit);
        const items = res.rows.map((row) => ({
          ...mapPropertySummary(row, ctx.webBaseUrl, 'host_list_properties'),
          manageUrl: `${ctx.webBaseUrl.replace(/\/+$/, '')}/manage/properties/${row.id}/edit`,
        }));
        const payload = {
          totalCount: res.count,
          page: args.page,
          limit: args.limit,
          items,
        };
        logToolAudit({
          toolName: 'host_list_properties',
          actorType: 'host',
          userId: gate.auth.userId,
          durationMs: Date.now() - start,
          resultCount: items.length,
          isError: false,
        });
        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '호스트 매물 조회 실패';
        logToolAudit({ toolName: 'host_list_properties', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `호스트 매물 조회 실패: ${message}` }] };
      }
    },
  );

  // 2. 호스트 예약 목록 조회
  server.registerTool(
    'host_list_bookings',
    {
      title: '호스트 예약 현황 조회',
      description: '호스트 매물에 접수된 게스트 예약 내역을 조회합니다. (필요 스코프: host:read)',
      inputSchema: {
        page: z.number().int().min(1).default(1),
        limit: z.number().int().min(1).max(20).default(10),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const start = Date.now();
      const gate = requireHostAuth(ctx, 'host:read');
      if (!gate.ok) return gate.response;

      try {
        const rawBookings = await ctx.apiClient.hostListBookings(gate.bearer, args.page, args.limit);
        const bookings = sanitizePii(rawBookings);
        const payload = { page: args.page, limit: args.limit, bookings };
        logToolAudit({
          toolName: 'host_list_bookings',
          actorType: 'host',
          userId: gate.auth.userId,
          durationMs: Date.now() - start,
          isError: false,
        });
        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '호스트 예약 조회 실패';
        logToolAudit({ toolName: 'host_list_bookings', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `호스트 예약 조회 실패: ${message}` }] };
      }
    },
  );

  // 3. 호스트 리뷰 목록 조회
  server.registerTool(
    'host_list_reviews',
    {
      title: '호스트 매물 리뷰 조회',
      description: '호스트가 관리하는 매물에 작성된 게스트 리뷰 및 답변 현황을 조회합니다. (필요 스코프: host:read)',
      inputSchema: {
        page: z.number().int().min(1).default(1),
        limit: z.number().int().min(1).max(20).default(10),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const start = Date.now();
      const gate = requireHostAuth(ctx, 'host:read');
      if (!gate.ok) return gate.response;

      try {
        const rawReviews = await ctx.apiClient.hostListReviews(gate.bearer, args.page, args.limit);
        const reviews = sanitizePii(rawReviews);
        const payload = { page: args.page, limit: args.limit, reviews };
        logToolAudit({
          toolName: 'host_list_reviews',
          actorType: 'host',
          userId: gate.auth.userId,
          durationMs: Date.now() - start,
          isError: false,
        });
        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '호스트 리뷰 조회 실패';
        logToolAudit({ toolName: 'host_list_reviews', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `호스트 리뷰 조회 실패: ${message}` }] };
      }
    },
  );

  // 4. 호스트 매물 상태 변경 (destructiveHint: true -> 사용자 승인 필수)
  server.registerTool(
    'host_update_property_status',
    {
      title: '호스트 매물 노출 상태 변경',
      description:
        '호스트 본인 소유의 V2 매물 노출 상태(active: 활성, inactive: 비활성, paused: 일시중지)를 변경합니다. 실행 전 반드시 사용자의 명시적 승인을 받아야 합니다. (필요 스코프: host:write)',
      inputSchema: {
        propertyId: z.number().int().positive().describe('상태를 변경할 매물 ID'),
        status: z.enum(['active', 'inactive', 'paused']).describe('목표 상태 (active=1, inactive=0, paused=2)'),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const start = Date.now();
      const gate = requireHostAuth(ctx, 'host:write');
      if (!gate.ok) return gate.response;

      try {
        const statusCode = HOST_STATUS_TO_CODE[args.status];
        await ctx.apiClient.hostUpdatePropertyStatus(gate.bearer, args.propertyId, statusCode);
        const payload = {
          updated: true,
          propertyId: args.propertyId,
          status: args.status,
          statusCode,
          webUrl: buildPropertyWebUrl(ctx.webBaseUrl, args.propertyId, 'host_update_property_status'),
        };
        logToolAudit({
          toolName: 'host_update_property_status',
          actorType: 'host',
          userId: gate.auth.userId,
          durationMs: Date.now() - start,
          resultCount: 1,
          isError: false,
        });
        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '매물 상태 변경 실패';
        logToolAudit({ toolName: 'host_update_property_status', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `매물 상태 변경 실패: ${message}` }] };
      }
    },
  );

  // 5. 호스트 전용 주변 적정 월세·보증금 가격 제안 (게스트 비노출, host:read)
  server.registerTool(
    'host_recommend_pricing',
    {
      title: '호스트 주변 적정 임대료 제안',
      description:
        '호스트 전용 도구입니다. 매물 주소·건물유형·전용면적·보증금·옵션을 바탕으로 국토부 전월세 실거래가와 사라방 유사 매물을 분석해 3구간(빠른 거래/적정 시세/프리미엄) 추천가를 만원 단위로 제안합니다. (필요 스코프: host:read)',
      inputSchema: {
        address: z.string().trim().min(2).describe('매물 주소 (예: "서울 강남구 테헤란로 152")'),
        buildingType: z
          .number()
          .int()
          .min(1)
          .max(7)
          .describe('건물 유형 코드 (1:오피스텔, 2:아파트, 3:빌라, 4:주택, 5:고시원, 6:상가/사무실, 7:쉐어하우스)'),
        exclusiveArea: z.number().positive().describe('전용면적 (㎡)'),
        deposit: z.number().min(0).optional().describe('기준 보증금 (만원 단위 정수, 미입력 시 표본 중앙값 사용)'),
        contractTerms: z
          .number()
          .int()
          .min(1)
          .max(3)
          .optional()
          .describe('임대 유형 (1:전세, 2:월세, 3:단기임대, 기본 2)'),
        parking: z.number().int().min(0).max(1).optional().describe('주차 가능 여부 (0:가능, 1:불가)'),
        facilityOptions: z.array(z.number().int()).optional().describe('시설 옵션 코드 배열 (예: 3=엘리베이터)'),
        isSemiBasement: z.boolean().optional().describe('반지하 여부'),
        isRooftop: z.boolean().optional().describe('옥탑 여부'),
        floor: z.number().int().optional().describe('해당 층수'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true,
      },
    },
    async (args) => {
      const start = Date.now();
      const gate = requireHostAuth(ctx, 'host:read');
      if (!gate.ok) return gate.response;

      try {
        const payload = await ctx.apiClient.hostRecommendPricing(gate.bearer, {
          address: args.address,
          buildingType: args.buildingType,
          exclusiveArea: args.exclusiveArea,
          deposit: args.deposit,
          contractTerms: args.contractTerms,
          parking: args.parking,
          facilityOptions: args.facilityOptions,
          isSemiBasement: args.isSemiBasement,
          isRooftop: args.isRooftop,
          floor: args.floor,
        });
        logToolAudit({
          toolName: 'host_recommend_pricing',
          actorType: 'host',
          userId: gate.auth.userId,
          durationMs: Date.now() - start,
          resultCount: 1,
          isError: false,
        });
        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '주변 적정가 제안 실패';
        logToolAudit({
          toolName: 'host_recommend_pricing',
          durationMs: Date.now() - start,
          isError: true,
          errorMessage: message,
        });
        return { isError: true, content: [{ type: 'text', text: `주변 적정가 제안 실패: ${message}` }] };
      }
    },
  );
}
