import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SUPPORTED_LANGS } from '../../mappers/enums.js';
import { mapPropertyDetail, PropertyDetailDto } from '../../mappers/propertyMapper.js';
import { logToolAudit } from '../../middleware/auditLogger.js';
import { ToolContext } from './searchProperties.js';

export const PROPERTY_COMPARE_UI_URI = 'ui://sarabang/property-compare.html';

export function registerComparePropertiesTool(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    'compare_properties',
    {
      title: '사라방 매물 비교표',
      description:
        '선택한 2~4개의 매물 ID를 동시에 조회하여 보증금, 월세, 관리비 포함 예상 월 실부담액, 전용면적, 옵션, 살아보기 조건, 클린룸(국토부 건축물대장 확인) 및 공식 용도·준공연도를 나란히 비교합니다. 지원 클라이언트에서는 인터랙티브 비교표 UI로 렌더링됩니다. 주의: 건축물대장 확인은 물리적·행정적 정보 일치 여부이며 등기부등본 권리관계 보증이 아닙니다.',
      inputSchema: {
        propertyIds: z
          .array(z.number().int().positive())
          .min(2)
          .max(4)
          .describe('비교할 매물 ID 2~4개'),
        lang: z.enum(SUPPORTED_LANGS).default('ko').describe('응답 언어 (ko/en/ja/zh)'),
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: {
        ui: {
          resourceUri: PROPERTY_COMPARE_UI_URI,
        },
      },
    },
    async (args) => {
      const start = Date.now();
      try {
        const uniqueIds = Array.from(new Set(args.propertyIds));
        const rows = await Promise.all(
          uniqueIds.map((id) => ctx.apiClient.getPropertyDetailV2(id, args.lang)),
        );

        const properties: Array<
          PropertyDetailDto & { estimatedMonthlyTotalKrw: number }
        > = [];
        const notFoundIds: number[] = [];

        rows.forEach((row, idx) => {
          const id = uniqueIds[idx]!;
          if (!row) {
            notFoundIds.push(id);
            return;
          }
          const dto = mapPropertyDetail(row, ctx.webBaseUrl, 'compare_properties');
          const estimatedMonthlyTotalKrw =
            dto.pricing.monthlyRentManwon * 10000 + dto.pricing.maintenanceFeeKrw;
          properties.push({ ...dto, estimatedMonthlyTotalKrw });
        });

        if (properties.length === 0) {
          return {
            isError: true,
            content: [{ type: 'text', text: `요청한 매물(${uniqueIds.join(', ')})을 찾을 수 없습니다.` }],
          };
        }

        const cheapestMonthly = [...properties].sort(
          (a, b) => a.estimatedMonthlyTotalKrw - b.estimatedMonthlyTotalKrw,
        )[0];
        const largestArea = [...properties]
          .filter((p) => p.specs.exclusiveAreaSqm !== null && p.specs.exclusiveAreaSqm > 0)
          .sort((a, b) => (b.specs.exclusiveAreaSqm ?? 0) - (a.specs.exclusiveAreaSqm ?? 0))[0];
        const cleanRoomVerifiedIds = properties
          .filter((p) => Boolean(p.cleanRoom?.verified))
          .map((p) => p.propertyId);

        const payload = {
          lang: args.lang,
          comparedCount: properties.length,
          notFoundIds,
          highlights: {
            lowestMonthlyPropertyId: cheapestMonthly?.propertyId ?? null,
            largestAreaPropertyId: largestArea?.propertyId ?? null,
            cleanRoomVerifiedIds,
          },
          properties,
        };

        logToolAudit({
          toolName: 'compare_properties',
          lang: args.lang,
          durationMs: Date.now() - start,
          resultCount: properties.length,
          isError: false,
        });

        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '매물 비교 중 오류가 발생했습니다.';
        logToolAudit({
          toolName: 'compare_properties',
          lang: args.lang,
          durationMs: Date.now() - start,
          isError: true,
          errorMessage: message,
        });
        return { isError: true, content: [{ type: 'text', text: `매물 비교 실패: ${message}` }] };
      }
    },
  );
}
