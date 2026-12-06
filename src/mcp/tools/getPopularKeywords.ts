import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { CacheStore } from '../../middleware/cache.js';
import { logToolAudit } from '../../middleware/auditLogger.js';
import { ToolContext } from './searchProperties.js';

export function registerGetPopularKeywordsTool(
  server: McpServer,
  ctx: ToolContext & { cache: CacheStore },
): void {
  server.registerTool(
    'get_popular_keywords',
    {
      title: '사라방 인기 검색어 조회',
      description: '현재 사라방 사용자들이 많이 찾는 인기 검색어 Top 10을 조회합니다.',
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
      const cacheKey = 'SARA:mcp:cache:popular_keywords';
      try {
        let keywords = await ctx.cache.get<Array<{ keyword: string; rank?: number }>>(cacheKey);
        if (!keywords) {
          keywords = await ctx.apiClient.getPopularKeywords();
          await ctx.cache.set(cacheKey, keywords, 300); // 5분 캐시
        }

        const payload = { keywords };
        logToolAudit({
          toolName: 'get_popular_keywords',
          durationMs: Date.now() - start,
          resultCount: keywords.length,
          isError: false,
        });

        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '인기 검색어 조회 중 오류가 발생했습니다.';
        logToolAudit({
          toolName: 'get_popular_keywords',
          durationMs: Date.now() - start,
          isError: true,
          errorMessage: message,
        });
        return {
          isError: true,
          content: [{ type: 'text', text: `인기 검색어 조회 실패: ${message}` }],
        };
      }
    },
  );
}
