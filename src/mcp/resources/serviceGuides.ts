import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

export function registerServiceGuideResources(server: McpServer, webBaseUrl: string): void {
  const base = webBaseUrl.replace(/\/+$/, '');

  server.registerResource(
    'sarabang_service_guide',
    'sarabang://guide/service',
    {
      title: '사라방 1~12개월 거주 및 살아보기 가이드',
      description: '사라방 서비스 특징, 한국 임대 용어(보증금·월세·관리비), 1박 살아보기(Trial Stay) 안내',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: `# 사라방(Sarabang) 이용 가이드

- **서비스 소개**: 1~12개월 중단기 맞춤 주거 공간 큐레이션 플랫폼 (${base})
- **핵심 특징**:
  - 1~12개월 유연한 거주 기간 및 풀옵션 공간 탐색
  - **1박 살아보기 (Trial Stay)**: 계약 전 실제 공간에 단기 체류해 보며 채광·소음·동네 환경을 직접 확인 가능
  - 4개 국어(한국어/영어/일본어/중국어) 매물 정보 지원
- **한국 주거 비용 용어**:
  - **보증금 (Deposit)**: 계약 종료 시 반환되는 예치금 (단위: 만원)
  - **월세 (Monthly Rent)**: 매월 지불하는 임대료 (단위: 만원)
  - **관리비 (Maintenance Fee)**: 공용 관리·인터넷·수도 등 월별 관리 비용 (단위: 원)
- **예약 및 결제 안내**: 매물 상세 확인 후 각 매물의 \`webUrl\`을 통해 사라방 웹/앱에서 안전하게 결제 및 계약을 진행합니다.
`,
        },
      ],
    }),
  );

  server.registerResource(
    'sarabang_terms_policy',
    'sarabang://policies/terms',
    {
      title: '사라방 서비스 이용약관 안내',
      description: '사라방 공식 서비스 이용약관 웹 페이지 링크',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: `# 사라방 서비스 이용약관\n\n최신 전문은 공식 페이지에서 확인할 수 있습니다: ${base}/terms\n`,
        },
      ],
    }),
  );

  server.registerResource(
    'sarabang_privacy_policy',
    'sarabang://policies/privacy',
    {
      title: '사라방 개인정보 처리방침 안내',
      description: '사라방 공식 개인정보 처리방침 웹 페이지 링크',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: 'text/markdown',
          text: `# 사라방 개인정보 처리방침\n\n최신 전문은 공식 페이지에서 확인할 수 있습니다: ${base}/privacy\n`,
        },
      ],
    }),
  );
}
