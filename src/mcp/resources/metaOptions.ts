import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SarabangApiClient } from '../../client/sarabangApiClient.js';
import {
  ID_TO_BUILDING_TYPE,
  ID_TO_CONTRACT_TERM,
  ID_TO_DIRECTION,
  ID_TO_FACILITY_OPTION,
  ID_TO_FURNISHING,
  ID_TO_ROOM_TYPE,
} from '../../mappers/enums.js';
import { CacheStore } from '../../middleware/cache.js';

export function registerMetaResources(
  server: McpServer,
  deps: { apiClient: SarabangApiClient; cache: CacheStore },
): void {
  server.registerResource(
    'sarabang_meta_options',
    'sarabang://meta/options',
    {
      title: '사라방 매물 코드 및 옵션 사전',
      description: '건물유형, 방구조, 계약형태, 시설옵션, 가구, 방향 코드 및 MCP 문자열 매핑 사전',
      mimeType: 'application/json',
    },
    async (uri) => {
      const cacheKey = 'SARA:mcp:cache:meta_options';
      let backendOptions = await deps.cache.get<unknown>(cacheKey);
      if (!backendOptions) {
        try {
          backendOptions = await deps.apiClient.getCommonOptions();
          await deps.cache.set(cacheKey, backendOptions, 3600);
        } catch {
          backendOptions = null;
        }
      }

      const payload = {
        mcpEnums: {
          buildingType: ID_TO_BUILDING_TYPE,
          roomType: ID_TO_ROOM_TYPE,
          contractTerms: ID_TO_CONTRACT_TERM,
          direction: ID_TO_DIRECTION,
          facilityOptions: ID_TO_FACILITY_OPTION,
          furnishings: ID_TO_FURNISHING,
          parkingRule: { availableCode: 0, unavailableCode: 1 },
        },
        backendOptions,
      };

      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'application/json',
            text: JSON.stringify(payload, null, 2),
          },
        ],
      };
    },
  );
}
