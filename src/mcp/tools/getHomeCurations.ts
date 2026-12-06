import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SUPPORTED_LANGS } from '../../mappers/enums.js';
import { sanitizePii } from '../../mappers/piiSanitizer.js';
import { CacheStore } from '../../middleware/cache.js';
import { logToolAudit } from '../../middleware/auditLogger.js';
import { ToolContext } from './searchProperties.js';

export function registerGetHomeCurationsTool(
  server: McpServer,
  ctx: ToolContext & { cache: CacheStore },
): void {
  server.registerTool(
    'get_home_curations',
    {
      title: '사라방 홈 큐레이션 조회',
      description: '사라방 홈 화면의 Hot Spot, 추천, AI 추천 큐레이션 및 배너 목록을 조회합니다.',
      inputSchema: {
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
      const cacheKey = `SARA:mcp:cache:home:${args.lang}`;
      try {
        let data = await ctx.cache.get<unknown>(cacheKey);
        if (!data) {
          data = sanitizePii(await ctx.apiClient.getHomeCurations(args.lang));
          await ctx.cache.set(cacheKey, data, 300); // 5분 캐시
        }

        const payload = { lang: args.lang, curations: data };
        logToolAudit({
          toolName: 'get_home_curations',
          lang: args.lang,
          durationMs: Date.now() - start,
          isError: false,
        });

        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '홈 큐레이션 조회 중 오류가 발생했습니다.';
        logToolAudit({
          toolName: 'get_home_curations',
          lang: args.lang,
          durationMs: Date.now() - start,
          isError: true,
          errorMessage: message,
        });
        return {
          isError: true,
          content: [{ type: 'text', text: `홈 큐레이션 조회 실패: ${message}` }],
        };
      }
    },
  );
}
