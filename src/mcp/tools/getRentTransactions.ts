import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { CacheStore } from '../../middleware/cache.js';
import { logToolAudit } from '../../middleware/auditLogger.js';
import { ToolContext } from './searchProperties.js';

export function registerGetRentTransactionsTool(
  server: McpServer,
  ctx: ToolContext & { cache: CacheStore },
): void {
  server.registerTool(
    'get_rent_transactions',
    {
      title: '국토부 전월세 실거래가 조회',
      description:
        '국토교통부 실거래가 공개시스템(아파트·오피스텔·연립다세대·단독/다가구)의 최근 전월세 실거래 내역과 요약 통계(보증금·월세 중앙값/최소/최대, 만원 단위)를 조회합니다.',
      inputSchema: {
        address: z
          .string()
          .trim()
          .optional()
          .describe('조회할 지역/주소 (예: "서울 강남구 역삼동", "마포구 연남동"). sigunguCd와 둘 중 하나 필수'),
        sigunguCd: z
          .string()
          .regex(/^\d{5}$/, '5자리 숫자 시군구코드여야 합니다.')
          .optional()
          .describe('5자리 시군구 행정코드 (예: "11680" = 서울 강남구)'),
        houseType: z
          .enum(['APT', 'OFFI', 'RH', 'SH'])
          .default('OFFI')
          .describe('주택 유형 (APT: 아파트, OFFI: 오피스텔, RH: 연립다세대, SH: 단독/다가구)'),
        months: z
          .number()
          .int()
          .min(1)
          .max(12)
          .default(6)
          .describe('최근 조회 개월 수 (1~12개월, 기본 6)'),
        dongName: z
          .string()
          .trim()
          .optional()
          .describe('법정동명 필터 (예: "역삼동")'),
        minArea: z.number().positive().optional().describe('최소 전용면적 (㎡)'),
        maxArea: z.number().positive().optional().describe('최대 전용면적 (㎡)'),
        rentType: z
          .enum(['ALL', 'MONTHLY', 'JEONSE'])
          .default('ALL')
          .describe('거래 유형 필터 (ALL: 전체, MONTHLY: 월세, JEONSE: 전세)'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .default(20)
          .describe('반환할 실거래 내역 최대 건수 (1~50, 기본 20)'),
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
      if (!args.address && !args.sigunguCd) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: '조회할 주소(address) 또는 5자리 시군구코드(sigunguCd) 중 하나를 입력해 주세요.',
            },
          ],
        };
      }

      const cacheKey = `SARA:mcp:cache:molit_rent:${JSON.stringify({
        a: args.address || '',
        s: args.sigunguCd || '',
        h: args.houseType,
        m: args.months,
        d: args.dongName || '',
        min: args.minArea ?? '',
        max: args.maxArea ?? '',
        r: args.rentType,
        l: args.limit,
      })}`;

      try {
        let payload = await ctx.cache.get<Record<string, unknown>>(cacheKey);
        if (!payload) {
          payload = await ctx.apiClient.getMolitRentTransactions({
            address: args.address,
            sigunguCd: args.sigunguCd,
            houseType: args.houseType,
            months: args.months,
            dongName: args.dongName,
            minArea: args.minArea,
            maxArea: args.maxArea,
            rentType: args.rentType,
            limit: args.limit,
          });
          await ctx.cache.set(cacheKey, payload, 600); // 10분 캐시
        }

        const items = Array.isArray(payload.items) ? payload.items : [];
        logToolAudit({
          toolName: 'get_rent_transactions',
          durationMs: Date.now() - start,
          resultCount: items.length,
          isError: false,
        });

        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message =
          error instanceof Error ? error.message : '국토부 실거래가 조회 중 오류가 발생했습니다.';
        logToolAudit({
          toolName: 'get_rent_transactions',
          durationMs: Date.now() - start,
          isError: true,
          errorMessage: message,
        });
        return {
          isError: true,
          content: [{ type: 'text', text: `국토부 실거래가 조회 실패: ${message}` }],
        };
      }
    },
  );
}
