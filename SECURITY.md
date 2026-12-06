# Security Policy

## Reporting a Vulnerability

`sarabang-mcp`에서 보안 취약점을 발견하셨다면 공개 이슈(Public Issue)로 등록하지 마시고 아래 이메일로 비공개 제보해 주세요.

- **Security Contact**: `master@civilsquare.net`

제보 시 아래 정보를 함께 보내주시면 신속하게 확인하고 조치할 수 있습니다:
- 취약점 유형 및 영향 범위
- 재현 단계 또는 개념 증명(PoC)
- 가능한 경우 권장 완화 방안

영업일 기준 가능한 한 빠르게 접수 회신을 드리며, 수정 및 패치 배포 완료 후 조율된 공개(Coordinated Disclosure)를 진행합니다.

## Security & Privacy Principles

- **PII 보호**: 공개 매물 응답 및 인증 도구 응답에서 이메일, 전화번호, 상세 동/호수, 인증 토큰 등 민감한 개인정보(PII)를 제거합니다.
- **API 키 인증**: 개인화·호스트 도구는 `sbmcp_` 접두사의 전용 API 키(`X-API-Key` 또는 `Authorization: Bearer`)로 인증하며, 원문 API 키는 로그에 기록하지 않습니다.
- **Human-in-the-loop 결제**: 금전적 결제는 MCP 도구에서 직접 실행하지 않고 공식 웹 링크 안내를 통해 사용자가 직접 완료하도록 설계되어 있습니다.
- **운영 배포 권장 사항**:
  - 프로덕션 환경에서는 `REDIS_HOST`를 설정해 멀티 인스턴스 간 Rate Limit과 캐시를 공유하세요.
  - 리버스 프록시(ALB/Nginx 등) 뒤에서 운영할 때는 `TRUST_PROXY`에 신뢰 가능한 홉 수(예: `1`) 또는 CIDR만 명시하고, 애플리케이션 포트의 직접 외부 노출을 차단하세요.
  - 브라우저 기반 클라이언트를 지원하는 경우 `CORS_ALLOWED_ORIGINS`에 허용 출처만 명시하세요.
