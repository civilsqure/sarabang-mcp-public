import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SUPPORTED_LANGS } from '../../mappers/enums.js';
import { mapPropertyDetail } from '../../mappers/propertyMapper.js';
import { logToolAudit } from '../../middleware/auditLogger.js';
import { ToolContext } from './searchProperties.js';

export function registerGetPropertyDetailTool(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    'get_property_detail',
    {
      title: '사라방 매물 상세 조회',
      description:
        '특정 매물 ID의 상세 설명, 면적/층수/방향/주차, 가구·시설 옵션, 1박 살아보기 조건, 클린룸(국토부 건축물대장 확인) 정보, 주변 생활 인프라를 조회합니다. 주의: 건축물대장 확인은 물리적·행정적 정보 일치 여부이며 등기부등본 권리관계 보증이 아닙니다.',
      inputSchema: {
        propertyId: z.number().int().positive().describe('조회할 매물 ID'),
        lang: z.enum(SUPPORTED_LANGS).default('ko').describe('응답 언어 (ko/en/ja/zh)'),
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
      try {
        const row = await ctx.apiClient.getPropertyDetailV2(args.propertyId, args.lang);
        if (!row) {
          logToolAudit({
            toolName: 'get_property_detail',
            lang: args.lang,
            durationMs: Date.now() - start,
            resultCount: 0,
            isError: false,
          });
          return {
            isError: true,
            content: [{ type: 'text', text: `매물 ID ${args.propertyId}를 찾을 수 없습니다.` }],
          };
        }

        const detail = mapPropertyDetail(row, ctx.webBaseUrl, 'get_property_detail');
        const payload = { lang: args.lang, property: detail };

        logToolAudit({
          toolName: 'get_property_detail',
          lang: args.lang,
          durationMs: Date.now() - start,
          resultCount: 1,
          isError: false,
        });

        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '매물 상세 조회 중 오류가 발생했습니다.';
        logToolAudit({
          toolName: 'get_property_detail',
          lang: args.lang,
          durationMs: Date.now() - start,
          isError: true,
          errorMessage: message,
        });
        return {
          isError: true,
          content: [{ type: 'text', text: `매물 상세 조회 실패: ${message}` }],
        };
      }
    },
  );
}
