import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SUPPORTED_LANGS } from '../../mappers/enums.js';

export function registerStayPrompts(server: McpServer): void {
  server.registerPrompt(
    'find_monthly_stay',
    {
      title: '맞춤 중단기 매물 찾기',
      description: '지역, 예산, 거주 기간, 필수 옵션을 바탕으로 사라방 매물을 검색하고 비교표를 생성합니다.',
      argsSchema: {
        region: z.string().describe('선호 지역 또는 역명 (예: 강남구, 홍대)'),
        budgetMonthlyManwon: z.string().optional().describe('월세 예산 상한 (만원 단위, 예: 150)'),
        durationMonths: z.string().optional().describe('희망 거주 기간 (1~12개월)'),
        preferences: z.string().optional().describe('선호 옵션 (예: 반려동물, 풀옵션, 살아보기 가능)'),
        lang: z.enum(SUPPORTED_LANGS).optional().describe('응답 언어 (ko/en/ja/zh)'),
      },
    },
    (args) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `사라방에서 아래 조건에 맞는 1~12개월 중단기 매물을 찾아 추천해줘.`,
              `- 지역: ${args.region}`,
              args.budgetMonthlyManwon ? `- 월세 상한: ${args.budgetMonthlyManwon}만원` : null,
              args.durationMonths ? `- 희망 거주 기간: ${args.durationMonths}개월` : null,
              args.preferences ? `- 선호 옵션: ${args.preferences}` : null,
              `- 응답 언어: ${args.lang ?? 'ko'}`,
              ``,
              `진행 방법:`,
              `1. search_properties 도구로 조건에 맞는 매물을 검색해줘.`,
              `2. 상위 3~5개 매물에 대해 get_property_detail을 호출해 상세 스펙과 주변 환경을 확인해줘.`,
              `3. 보증금, 월세, 관리비, 전용면적, 살아보기 가능 여부, 웹 링크(webUrl)를 포함한 비교표를 작성해줘.`,
            ]
              .filter(Boolean)
              .join('\n'),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    'compare_properties',
    {
      title: '매물 스펙 및 비용 비교',
      description: '선택한 매물 ID 목록(2~4개)의 보증금, 월세, 관리비, 면적, 주변 인프라를 표로 비교합니다.',
      argsSchema: {
        propertyIds: z.string().describe('비교할 매물 ID 쉼표 구분 (예: 101,102,103)'),
        lang: z.enum(SUPPORTED_LANGS).optional().describe('응답 언어 (ko/en/ja/zh)'),
      },
    },
    (args) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `다음 사라방 매물들을 상세 비교해줘: ${args.propertyIds}`,
              `- 응답 언어: ${args.lang ?? 'ko'}`,
              ``,
              `각 ID마다 get_property_detail을 호출한 뒤:`,
              `1. 보증금, 월세, 관리비, 예상 월 총비용 비교표`,
              `2. 전용면적(㎡/평), 층수, 방향, 주차, 시설옵션, 제공 가구 비교`,
              `3. 1박 살아보기 가능 여부 및 주변 편의시설 요약`,
              `4. 상황별 추천(가성비/위치/옵션 기준) 및 각 매물 webUrl 링크 제공`,
            ].join('\n'),
          },
        },
      ],
    }),
  );

  server.registerPrompt(
    'korea_short_term_stay_guide',
    {
      title: 'Korea Short-Term Stay Guide (Global)',
      description: '외국인 사용자를 위해 한국 월세/보증금 개념 설명과 함께 맞춤 매물을 추천합니다.',
      argsSchema: {
        city: z.string().describe('Target city or district in Korea (e.g., Gangnam, Hongdae, Jeju)'),
        stayMonths: z.string().optional().describe('Planned stay duration in months (1-12)'),
        lang: z.enum(SUPPORTED_LANGS).optional().describe('Output language (en/ja/zh/ko)'),
      },
    },
    (args) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: [
              `Help me find a furnished short-to-mid-term stay in ${args.city}, Korea${args.stayMonths ? ` for ${args.stayMonths} months` : ''}.`,
              `Respond in language: ${args.lang ?? 'en'}.`,
              ``,
              `Please:`,
              `1. Read sarabang://guide/service to briefly explain Korean rental terms (Deposit, Monthly Rent, Maintenance Fee, and Trial Stay).`,
              `2. Call search_properties with lang="${args.lang ?? 'en'}" to find suitable listings.`,
              `3. Present top options with clear cost breakdown and direct Sarabang links.`,
            ].join('\n'),
          },
        },
      ],
    }),
  );
}
