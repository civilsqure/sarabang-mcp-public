export const MCP_SCOPES = [
  'profile:read',
  'wishlist:read',
  'wishlist:write',
  'bookings:read',
  'cart:write',
  'host:read',
  'host:write',
] as const;

export type McpScope = (typeof MCP_SCOPES)[number];

export const HOST_ONLY_SCOPES: readonly McpScope[] = ['host:read', 'host:write'];

export const DEFAULT_MCP_SCOPES: McpScope[] = [
  'profile:read',
  'wishlist:read',
  'wishlist:write',
  'bookings:read',
  'cart:write',
];

export const SCOPE_DESCRIPTIONS_KO: Record<McpScope, string> = {
  'profile:read': '내 사라방 회원 기본 정보 조회',
  'wishlist:read': '찜한 숙소(위시리스트) 목록 조회',
  'wishlist:write': '찜한 숙소 추가 및 삭제',
  'bookings:read': '내 예약 내역 및 예약 가능 일정 조회',
  'cart:write': '장바구니에 숙소 담기 (최종 결제는 웹에서 직접 진행)',
  'host:read': '호스트 내 매물 · 예약 · 리뷰 현황 조회',
  'host:write': '호스트 내 매물 상태(활성/비활성) 변경',
};

export function parseAndFilterScopes(rawScope?: string, isHost = 0): McpScope[] {
  const canUseHostScopes = Number(isHost) >= 1;
  const rawList =
    !rawScope || rawScope.trim().length === 0
      ? [...DEFAULT_MCP_SCOPES]
      : rawScope
          .trim()
          .split(/\s+/)
          .filter((s): s is McpScope => (MCP_SCOPES as readonly string[]).includes(s));

  const filtered = rawList.filter((scope) => canUseHostScopes || !HOST_ONLY_SCOPES.includes(scope));
  return filtered.length > 0 ? Array.from(new Set(filtered)) : [...DEFAULT_MCP_SCOPES];
}

export function hasScope(grantedScopes: readonly string[], required: McpScope): boolean {
  return grantedScopes.includes(required);
}
