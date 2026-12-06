import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SarabangApiClient } from '../../client/sarabangApiClient.js';
import {
  BUILDING_TYPE_TO_ID,
  BUILDING_TYPE_VALUES,
  CONTRACT_TERM_TO_ID,
  CONTRACT_TERM_VALUES,
  FACILITY_OPTION_TO_ID,
  FACILITY_OPTION_VALUES,
  ROOM_TYPE_TO_ID,
  ROOM_TYPE_VALUES,
  SUPPORTED_LANGS,
} from '../../mappers/enums.js';
import { mapPropertySummary } from '../../mappers/propertyMapper.js';
import { logToolAudit } from '../../middleware/auditLogger.js';
import { PROPERTY_CARDS_UI_URI } from '../resources/uiResources.js';

export interface ToolContext {
  apiClient: SarabangApiClient;
  webBaseUrl: string;
}

const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export function registerSearchPropertiesTool(server: McpServer, ctx: ToolContext): void {
  server.registerTool(
    'search_properties',
    {
      title: '사라방 매물 검색',
      description:
        '지역, 보증금, 월세, 건물유형, 방구조, 시설옵션, 1박 살아보기 여부, 클린룸(국토부 건축물대장 확인) 여부로 사라방의 활성 V2 매물을 검색합니다. 다국어(ko/en/ja/zh)를 지원합니다. 주의: 클린룸(건축물대장 확인)은 물리적·행정적 정보 일치 여부이며 등기부등본상 권리관계나 보증금 안전성 보증이 아닙니다.',
      inputSchema: {
        region: z.string().min(1).max(50).optional().describe('지역명 (예: 강남구, 마포구, 홍대, 제주)'),
        keyword: z.string().min(1).max(50).optional().describe('제목/주소 키워드'),
        contractTerms: z.array(z.enum(CONTRACT_TERM_VALUES)).optional().describe('계약 형태 목록'),
        buildingTypes: z.array(z.enum(BUILDING_TYPE_VALUES)).optional().describe('건물 유형 목록'),
        roomTypes: z.array(z.enum(ROOM_TYPE_VALUES)).optional().describe('방 구조 목록'),
        depositMin: z.number().int().min(0).optional().describe('최소 보증금 (단위: 만원)'),
        depositMax: z.number().int().min(0).optional().describe('최대 보증금 (단위: 만원)'),
        monthlyRentMin: z.number().int().min(0).optional().describe('최소 월세 (단위: 만원)'),
        monthlyRentMax: z.number().int().min(0).optional().describe('최대 월세 (단위: 만원)'),
        facilityOptions: z.array(z.enum(FACILITY_OPTION_VALUES)).optional().describe('시설 옵션 필터'),
        parkingOnly: z.boolean().optional().describe('주차 가능 매물만 필터링 (true 시 parking=0 전달)'),
        trialStayOnly: z.boolean().optional().describe('1박 살아보기 지원 매물만 필터링'),
        cleanRoomOnly: z.boolean().optional().describe('국토부 건축물대장 인증(클린룸) 매물만 필터링'),
        dailyRateMax: z.number().int().min(0).optional().describe('살아보기 최대 1박 요금 (단위: 원)'),
        sort: z.enum(['latest', 'popular', 'rent_asc', 'rent_desc']).default('latest').describe('정렬 기준'),
        lang: z.enum(SUPPORTED_LANGS).default('ko').describe('응답 언어 (ko/en/ja/zh)'),
        page: z.number().int().min(1).default(1).describe('페이지 번호'),
        limit: z.number().int().min(1).max(15).default(10).describe('페이지당 개수 (최대 15)'),
      },
      annotations: READ_ONLY_ANNOTATIONS,
      _meta: {
        ui: {
          resourceUri: PROPERTY_CARDS_UI_URI,
        },
        'com.google.antigravity/ui': {
          entrypoints: [{ type: 'aux_pane', title: '사라방 매물 탐색' }],
        },
      },
    },
    async (args) => {
      const start = Date.now();
      try {
        const result = await ctx.apiClient.searchPropertiesV2({
          region: args.region,
          keyword: args.keyword,
          contractTerms: args.contractTerms?.map((k) => CONTRACT_TERM_TO_ID[k]),
          type: args.buildingTypes?.map((k) => BUILDING_TYPE_TO_ID[k]),
          numRooms: args.roomTypes?.map((k) => ROOM_TYPE_TO_ID[k]),
          depositMin: args.depositMin,
          depositMax: args.depositMax,
          amountMin: args.monthlyRentMin,
          amountMax: args.monthlyRentMax,
          facilityOptions: args.facilityOptions?.map((k) => FACILITY_OPTION_TO_ID[k]),
          parking: args.parkingOnly ? 0 : undefined,
          sort: args.sort,
          trialStayYn: args.trialStayOnly ? 1 : undefined,
          cleanRoomOnly: args.cleanRoomOnly,
          dailyRateMax: args.dailyRateMax,
          page: args.page,
          limit: args.limit,
          lang: args.lang,
        });

        let items = result.rows.map((row) => mapPropertySummary(row, ctx.webBaseUrl, 'search_properties'));

        // 백엔드 정렬 보강 전에도 일관된 정렬 제공 (현재 페이지 내 보조 정렬)
        if (args.sort === 'rent_asc') {
          items = [...items].sort((a, b) => a.pricing.monthlyRentManwon - b.pricing.monthlyRentManwon);
        } else if (args.sort === 'rent_desc') {
          items = [...items].sort((a, b) => b.pricing.monthlyRentManwon - a.pricing.monthlyRentManwon);
        } else if (args.sort === 'popular') {
          items = [...items].sort((a, b) => b.readCount - a.readCount);
        }

        const payload = {
          totalCount: result.count,
          page: args.page,
          limit: args.limit,
          hasMore: args.page * args.limit < result.count,
          lang: args.lang,
          items,
        };

        logToolAudit({
          toolName: 'search_properties',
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
        const message = error instanceof Error ? error.message : '매물 검색 중 오류가 발생했습니다.';
        logToolAudit({
          toolName: 'search_properties',
          lang: args.lang,
          durationMs: Date.now() - start,
          isError: true,
          errorMessage: message,
        });
        return {
          isError: true,
          content: [{ type: 'text', text: `매물 검색 실패: ${message}` }],
        };
      }
    },
  );
}
