import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SUPPORTED_LANGS } from '../../mappers/enums.js';
import { mapPropertySummary } from '../../mappers/propertyMapper.js';
import { logToolAudit } from '../../middleware/auditLogger.js';
import { ToolContext } from './searchProperties.js';

export function registerSearchNearLocationTool(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    'search_properties_near_location',
    {
      title: '위치/반경 기준 매물 검색',
      description:
        '위경도 좌표(lat, lng) 또는 장소명(placeName) 기준으로 지정 반경(미터) 내의 사라방 매물을 검색합니다.',
      inputSchema: {
        placeName: z
          .string()
          .min(1)
          .max(80)
          .optional()
          .describe('지하철역·대학·주소 등 장소명 (예: 강남역, 홍대입구역)'),
        lat: z.number().min(33).max(39).optional().describe('위도 (대한민국 범위 33~39)'),
        lng: z.number().min(124).max(132).optional().describe('경도 (대한민국 범위 124~132)'),
        radiusMeters: z.number().int().min(100).max(5000).default(1500).describe('검색 반경 (미터, 100~5000)'),
        cleanRoomOnly: z.boolean().optional().describe('국토부 건축물대장 인증(클린룸) 매물만 필터링'),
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
        let targetLat = args.lat;
        let targetLng = args.lng;
        let resolvedAddress: string | undefined;

        if ((targetLat === undefined || targetLng === undefined) && args.placeName) {
          const geocoded = await ctx.apiClient.geocodePlace(args.placeName);
          if (!geocoded) {
            return {
              isError: true,
              content: [
                {
                  type: 'text',
                  text: `장소명("${args.placeName}")의 좌표를 확인할 수 없습니다. lat/lng 좌표를 직접 전달하거나 search_properties의 region 필터를 사용해 주세요.`,
                },
              ],
            };
          }
          targetLat = geocoded.lat;
          targetLng = geocoded.lng;
          resolvedAddress = geocoded.roadAddress;
        }

        if (targetLat === undefined || targetLng === undefined) {
          return {
            isError: true,
            content: [{ type: 'text', text: 'lat과 lng 좌표 또는 placeName 중 하나를 입력해 주세요.' }],
          };
        }

        const rows = await ctx.apiClient.searchPropertiesByMap({
          lat: targetLat,
          lng: targetLng,
          radiusMeters: args.radiusMeters,
          cleanRoomOnly: args.cleanRoomOnly,
          lang: args.lang,
        });

        const items = rows.slice(0, 20).map((row) => mapPropertySummary(row, ctx.webBaseUrl, 'search_near_location'));
        const payload = {
          center: { lat: targetLat, lng: targetLng, placeName: args.placeName, resolvedAddress },
          radiusMeters: args.radiusMeters,
          totalCount: rows.length,
          items,
        };

        logToolAudit({
          toolName: 'search_properties_near_location',
          lang: args.lang,
          durationMs: Date.now() - start,
          resultCount: items.length,
          isError: false,
        });

        return {
          structuredContent: payload,
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : '반경 매물 검색 중 오류가 발생했습니다.';
        logToolAudit({
          toolName: 'search_properties_near_location',
          lang: args.lang,
          durationMs: Date.now() - start,
          isError: true,
          errorMessage: message,
        });
        return {
          isError: true,
          content: [{ type: 'text', text: `반경 매물 검색 실패: ${message}` }],
        };
      }
    },
  );
}
