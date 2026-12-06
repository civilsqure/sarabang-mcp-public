import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { html as propertyCardsHtml } from '../../apps/generated/propertyCards.html.js';
import { html as propertyCompareHtml } from '../../apps/generated/propertyCompare.html.js';
import { PROPERTY_COMPARE_UI_URI } from '../tools/compareProperties.js';

export const PROPERTY_CARDS_UI_URI = 'ui://sarabang/property-cards.html';
export const MCP_APP_MIME_TYPE = 'text/html;profile=mcp-app';

const DEFAULT_IMAGE_RESOURCE_DOMAINS = [
  'https://sarabang.life',
  'https://*.sarabang.life',
  'https://images.unsplash.com',
];

const PROPERTY_COMPARE_UI_META = {
  ui: {
    prefersBorder: false,
  },
};

export function registerUiAppResources(server: McpServer, extraImageDomains: string[] = []): void {
  const resourceDomains = Array.from(
    new Set([
      ...DEFAULT_IMAGE_RESOURCE_DOMAINS,
      ...extraImageDomains.filter((domain) => domain.startsWith('https://')),
    ]),
  );

  const propertyCardsUiMeta = {
    ui: {
      prefersBorder: false,
      csp: {
        resourceDomains,
      },
    },
  };

  server.registerResource(
    'sarabang_property_cards_app',
    PROPERTY_CARDS_UI_URI,
    {
      title: '사라방 매물 카드 위젯',
      description: '검색된 사라방 매물을 썸네일·가격·옵션 카드와 비교 선택 UI로 렌더링하는 MCP App',
      mimeType: MCP_APP_MIME_TYPE,
      _meta: propertyCardsUiMeta,
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: MCP_APP_MIME_TYPE,
          text: propertyCardsHtml,
          _meta: propertyCardsUiMeta,
        },
      ],
    }),
  );

  server.registerResource(
    'sarabang_property_compare_app',
    PROPERTY_COMPARE_UI_URI,
    {
      title: '사라방 매물 비교표 위젯',
      description: '선택한 2~4개 사라방 매물의 비용·면적·옵션을 나란히 비교하는 MCP App',
      mimeType: MCP_APP_MIME_TYPE,
      _meta: PROPERTY_COMPARE_UI_META,
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: MCP_APP_MIME_TYPE,
          text: propertyCompareHtml,
          _meta: PROPERTY_COMPARE_UI_META,
        },
      ],
    }),
  );
}
