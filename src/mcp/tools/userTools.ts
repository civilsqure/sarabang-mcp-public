import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { AuthContext } from '../../auth/apiKeyAuth.js';
import { hasScope, McpScope } from '../../auth/scopes.js';
import { buildPropertyWebUrl, mapPropertySummary } from '../../mappers/propertyMapper.js';
import { sanitizePii } from '../../mappers/piiSanitizer.js';
import { logToolAudit } from '../../middleware/auditLogger.js';
import { ToolContext } from './searchProperties.js';

export interface AuthenticatedToolContext extends ToolContext {
  authContext: AuthContext | null;
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function requireAuthAndScope(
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
            text: `이 도구는 사라방 API 키 인증이 필요합니다. ${guideUrl} 에서 API 키를 발급받아 X-API-Key 또는 Authorization: Bearer 헤더에 설정해 주세요.`,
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

export function registerUserTools(server: McpServer, ctx: AuthenticatedToolContext): void {
  // 1. 내 위시리스트 조회
  server.registerTool(
    'get_my_wishlists',
    {
      title: '내 위시리스트(찜 목록) 조회',
      description: '로그인한 사용자가 찜한 사라방 매물 목록을 조회합니다. (필요 스코프: wishlist:read)',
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
      const gate = requireAuthAndScope(ctx, 'wishlist:read');
      if (!gate.ok) return gate.response;

      try {
        const res = await ctx.apiClient.getWishlists(gate.bearer, args.page, args.limit);
        const items = res.rows
          .filter((r) => r.propertiesV2)
          .map((r) => ({
            wishlistEntryId: r.id,
            ...mapPropertySummary(r.propertiesV2!, ctx.webBaseUrl, 'get_my_wishlists'),
          }));

        const payload = {
          totalCount: res.count,
          page: args.page,
          limit: args.limit,
          items,
        };

        logToolAudit({
          toolName: 'get_my_wishlists',
          actorType: gate.auth.isHost >= 1 ? 'host' : 'guest',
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
        const message = error instanceof Error ? error.message : '위시리스트 조회 실패';
        logToolAudit({ toolName: 'get_my_wishlists', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `위시리스트 조회 실패: ${message}` }] };
      }
    },
  );

  // 2. 위시리스트 추가
  server.registerTool(
    'add_to_wishlist',
    {
      title: '위시리스트에 매물 추가',
      description: '지정한 매물 ID를 내 위시리스트(찜 목록)에 추가합니다. (필요 스코프: wishlist:write)',
      inputSchema: {
        propertyId: z.number().int().positive().describe('찜할 매물 ID'),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async (args) => {
      const start = Date.now();
      const gate = requireAuthAndScope(ctx, 'wishlist:write');
      if (!gate.ok) return gate.response;

      try {
        await ctx.apiClient.addWishlistItem(gate.bearer, args.propertyId);
        const payload = {
          added: true,
          propertyId: args.propertyId,
          webUrl: buildPropertyWebUrl(ctx.webBaseUrl, args.propertyId, 'add_to_wishlist'),
        };
        logToolAudit({
          toolName: 'add_to_wishlist',
          actorType: gate.auth.isHost >= 1 ? 'host' : 'guest',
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
        const message = error instanceof Error ? error.message : '위시리스트 추가 실패';
        logToolAudit({ toolName: 'add_to_wishlist', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `위시리스트 추가 실패: ${message}` }] };
      }
    },
  );

  // 3. 위시리스트 삭제
  server.registerTool(
    'remove_from_wishlist',
    {
      title: '위시리스트에서 매물 제거',
      description: '지정한 매물 ID를 내 위시리스트에서 제거합니다. (필요 스코프: wishlist:write)',
      inputSchema: {
        propertyId: z.number().int().positive().describe('찜 해제할 매물 ID'),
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
      const gate = requireAuthAndScope(ctx, 'wishlist:write');
      if (!gate.ok) return gate.response;

      try {
        await ctx.apiClient.removeWishlistItem(gate.bearer, args.propertyId);
        const payload = { removed: true, propertyId: args.propertyId };
        logToolAudit({
          toolName: 'remove_from_wishlist',
          actorType: gate.auth.isHost >= 1 ? 'host' : 'guest',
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
        const message = error instanceof Error ? error.message : '위시리스트 제거 실패';
        logToolAudit({ toolName: 'remove_from_wishlist', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `위시리스트 제거 실패: ${message}` }] };
      }
    },
  );

  // 4. 내 예약 내역 조회
  server.registerTool(
    'get_my_bookings',
    {
      title: '내 예약 내역 조회',
      description: '로그인한 사용자의 현재·예정·과거·취소된 예약 내역을 조회합니다. (필요 스코프: bookings:read)',
      inputSchema: {},
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async () => {
      const start = Date.now();
      const gate = requireAuthAndScope(ctx, 'bookings:read');
      if (!gate.ok) return gate.response;

      try {
        const rawBookings = await ctx.apiClient.getBookings(gate.bearer);
        const bookings = sanitizePii(rawBookings);
        const payload = {
          bookings,
          manageUrl: `${ctx.webBaseUrl.replace(/\/+$/, '')}/account?utm_source=sarabang_mcp&utm_medium=ai&utm_campaign=get_my_bookings`,
        };
        logToolAudit({
          toolName: 'get_my_bookings',
          actorType: gate.auth.isHost >= 1 ? 'host' : 'guest',
          userId: gate.auth.userId,
          durationMs: Date.now() - start,
          isError: false,
        });
        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '예약 내역 조회 실패';
        logToolAudit({ toolName: 'get_my_bookings', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `예약 내역 조회 실패: ${message}` }] };
      }
    },
  );

  // 5. 예약 가능 일정 조회
  server.registerTool(
    'check_booking_availability',
    {
      title: '매물 예약 가능 일정 확인',
      description: '특정 매물의 입주일(requestedAt)~퇴실일(endedAt) 구간 예약 가능 여부를 확인합니다. (필요 스코프: bookings:read)',
      inputSchema: {
        propertyId: z.number().int().positive().describe('매물 ID'),
        requestedAt: z.string().regex(ISO_DATE_REGEX, 'YYYY-MM-DD 형식이어야 합니다').describe('입주 희망일 (YYYY-MM-DD)'),
        endedAt: z.string().regex(ISO_DATE_REGEX, 'YYYY-MM-DD 형식이어야 합니다').describe('퇴실 희망일 (YYYY-MM-DD)'),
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
      const gate = requireAuthAndScope(ctx, 'bookings:read');
      if (!gate.ok) return gate.response;

      try {
        const result = await ctx.apiClient.checkBookingAvailability(gate.bearer, args);
        const payload = {
          propertyId: args.propertyId,
          requestedAt: args.requestedAt,
          endedAt: args.endedAt,
          available: result.available,
          message: result.message ?? (result.available ? '선택한 기간에 예약 가능합니다.' : '예약 불가'),
          webUrl: buildPropertyWebUrl(ctx.webBaseUrl, args.propertyId, 'check_booking_availability'),
        };
        logToolAudit({
          toolName: 'check_booking_availability',
          actorType: gate.auth.isHost >= 1 ? 'host' : 'guest',
          userId: gate.auth.userId,
          durationMs: Date.now() - start,
          isError: false,
        });
        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '예약 가능 여부 조회 실패';
        logToolAudit({ toolName: 'check_booking_availability', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `예약 가능 여부 조회 실패: ${message}` }] };
      }
    },
  );

  // 6. 장바구니 담기 (결제는 반드시 웹에서 Human-in-the-loop)
  server.registerTool(
    'prepare_booking_cart',
    {
      title: '예약 장바구니 담기 (결제 준비)',
      description:
        '선택한 매물과 입주·퇴실 일정을 장바구니에 담고, 사용자가 직접 결제를 완료할 사라방 웹 링크를 반환합니다. 결제는 AI가 직접 실행하지 않습니다. (필요 스코프: cart:write)',
      inputSchema: {
        propertyId: z.number().int().positive().describe('매물 ID'),
        requestedAt: z.string().regex(ISO_DATE_REGEX, 'YYYY-MM-DD 형식이어야 합니다').describe('입주 희망일 (YYYY-MM-DD)'),
        endedAt: z.string().regex(ISO_DATE_REGEX, 'YYYY-MM-DD 형식이어야 합니다').describe('퇴실 희망일 (YYYY-MM-DD)'),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async (args) => {
      const start = Date.now();
      const gate = requireAuthAndScope(ctx, 'cart:write');
      if (!gate.ok) return gate.response;

      try {
        await ctx.apiClient.addToCart(gate.bearer, args);
        const checkoutUrl = buildPropertyWebUrl(ctx.webBaseUrl, args.propertyId, 'prepare_booking_cart');
        const payload = {
          addedToCart: true,
          propertyId: args.propertyId,
          requestedAt: args.requestedAt,
          endedAt: args.endedAt,
          checkoutUrl,
          humanInTheLoopNotice:
            '장바구니에 담겼습니다. 최종 금액 확인 및 결제는 보안을 위해 사라방 웹/앱 링크에서 직접 완료해 주세요.',
        };
        logToolAudit({
          toolName: 'prepare_booking_cart',
          actorType: gate.auth.isHost >= 1 ? 'host' : 'guest',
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
        const message = error instanceof Error ? error.message : '장바구니 담기 실패';
        logToolAudit({ toolName: 'prepare_booking_cart', durationMs: Date.now() - start, isError: true, errorMessage: message });
        return { isError: true, content: [{ type: 'text', text: `장바구니 담기 실패: ${message}` }] };
      }
    },
  );
}
