import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AuthContext } from '../auth/apiKeyAuth.js';
import { SarabangApiClient } from '../client/sarabangApiClient.js';
import { CacheStore } from '../middleware/cache.js';
import { registerComparePropertiesTool } from './tools/compareProperties.js';
import { registerGetHomeCurationsTool } from './tools/getHomeCurations.js';
import { registerGetPopularKeywordsTool } from './tools/getPopularKeywords.js';
import { registerGetPropertyDetailTool } from './tools/getPropertyDetail.js';
import { registerGetRentTransactionsTool } from './tools/getRentTransactions.js';
import { registerHostTools } from './tools/hostTools.js';
import { registerSearchNearLocationTool } from './tools/searchNearLocation.js';
import { registerSearchPropertiesTool } from './tools/searchProperties.js';
import { registerUserTools } from './tools/userTools.js';
import { registerMetaResources } from './resources/metaOptions.js';
import { registerServiceGuideResources } from './resources/serviceGuides.js';
import { registerUiAppResources } from './resources/uiResources.js';
import { registerStayPrompts } from './prompts/stayPrompts.js';

export interface McpServerDependencies {
  apiClient: SarabangApiClient;
  cache: CacheStore;
  webBaseUrl: string;
  extraImageDomains?: string[];
}

export function createSarabangMcpServer(
  deps: McpServerDependencies,
  authContext: AuthContext | null = null,
): McpServer {
  const server = new McpServer(
    {
      name: 'sarabang-mcp',
      version: '0.3.1',
    },
    {
      capabilities: {
        tools: {},
        resources: {},
        prompts: {},
      },
    },
  );

  // 공개 읽기 전용 Tools (7종)
  registerSearchPropertiesTool(server, deps);
  registerGetPropertyDetailTool(server, deps);
  registerSearchNearLocationTool(server, deps);
  registerGetHomeCurationsTool(server, deps);
  registerGetPopularKeywordsTool(server, deps);
  registerComparePropertiesTool(server, deps);
  registerGetRentTransactionsTool(server, deps);

  // API 키 인증 기반 게스트 Tools (6종)
  registerUserTools(server, {
    ...deps,
    authContext,
  });

  // API 키 인증 기반 호스트 전용 Tools (5종, isHost >= 1)
  registerHostTools(server, {
    ...deps,
    authContext,
  });

  // Resources (지식 4종 + MCP Apps UI 2종)
  registerMetaResources(server, deps);
  registerServiceGuideResources(server, deps.webBaseUrl);
  registerUiAppResources(server, deps.extraImageDomains);

  // Prompts (3종)
  registerStayPrompts(server);

  return server;
}
