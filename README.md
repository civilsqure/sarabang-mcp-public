# sarabang-mcp

사라방(Sarabang) 1~12개월 중단기 주거 큐레이션 플랫폼을 위한 **원격 MCP(Model Context Protocol) 서버**입니다.

## 주요 기능

- **Transport**: Streamable HTTP (`POST /`, Stateless 모드)
- **공개 읽기 전용 Tools (7종, 비인증 허용)**:
  - `search_properties`: 지역, 보증금, 월세, 건물유형, 방구조, 옵션, 1박 살아보기, 클린룸(국토부 건축물대장 확인) 기반 매물 검색
  - `get_property_detail`: 매물 상세 스펙, 옵션, 가구, 1박 살아보기 조건, 주변 생활정보 조회 (PII 제거)
  - `search_properties_near_location`: 좌표 또는 장소명 기준 반경 매물 검색
  - `get_home_curations`: 홈 추천 큐레이션 및 배너 조회
  - `get_popular_keywords`: 인기 검색어 Top 10 조회
  - `compare_properties`: 선택한 2~4개 매물 스펙·실부담액·클린룸 정보 비교
  - `get_rent_transactions`: 국토교통부 전월세 실거래가 4종(아파트·오피스텔·연립다세대·단독/다가구) 내역 및 요약 통계 조회
- **게스트 인증 Tools (6종, `sbmcp_` API 키 필요)**:
  - `get_my_wishlists`, `add_to_wishlist`, `remove_from_wishlist`
  - `get_my_bookings`, `check_booking_availability`, `prepare_booking_cart` (결제는 웹에서 직접 진행)
- **호스트 인증 Tools (5종, 호스트 계정 API 키 필요)**:
  - `host_list_properties`, `host_list_bookings`, `host_list_reviews`, `host_update_property_status`, `host_recommend_pricing`
- **Resources (6종)**:
  - 지식 리소스 4종: `sarabang://meta/options`, `sarabang://guide/service`, `sarabang://policies/terms`, `sarabang://policies/privacy`
  - MCP Apps UI 위젯 2종: `ui://sarabang/property-cards.html`, `ui://sarabang/property-compare.html`
- **Prompts (3종)**:
  - `find_monthly_stay`, `compare_properties`, `korea_short_term_stay_guide`

## 인증 방식

- 공개 매물 탐색 도구는 인증 없이 사용할 수 있습니다.
- 개인화/호스트 도구는 사라방 웹(`https://sarabang.life/mcp`)에서 발급한 `sbmcp_` API 키를 아래 헤더 중 하나로 전달합니다:
  - `X-API-Key: sbmcp_...`
  - `Authorization: Bearer sbmcp_...`

## 실행 방법

### 로컬 실행

```bash
cp .env.example .env
# .env 파일의 SARABANG_API_BASE_URL 등 환경변수 설정
npm ci
npm run build
npm run dev
```

### Docker 실행

```bash
docker build -t sarabang-mcp .
docker run --rm -p 3000:3000 --env-file .env sarabang-mcp
```

## 검증

```bash
npm run typecheck
npm run build
npm test
```

## 보안 및 라이선스

- 보안 취약점 제보 및 보안 정책은 [SECURITY.md](./SECURITY.md)를 참고해 주세요.
- 본 프로젝트는 [Apache License 2.0](./LICENSE)에 따라 배포됩니다.
