import {
  isParkingAvailable,
  mapBuildingType,
  mapContractTerm,
  mapDirection,
  mapFacilityOptions,
  mapFurnishings,
  mapRoomType,
} from './enums.js';

export const CLEAN_ROOM_VERIFIED_STATUSES = new Set(['AUTO_VERIFIED', 'ADMIN_APPROVED']);

export const CLEAN_ROOM_BADGE_LABELS = {
  tier1Full: '클린룸 · 건축물대장 확인',
  tier1Short: '건축물대장 확인',
  tier2Full: '클린룸 · 건축 적법성 확인',
  tier2Short: '건축 적법성 확인',
} as const;

export const CLEAN_ROOM_DISCLAIMER =
  '본 배지는 국토교통부 건축물대장 기준 건축물의 물리적·행정적 정보(용도·면적·층수 등) 일치 여부를 자동 대조한 결과이며, 등기부등본상 소유권·근저당·압류 등 권리관계나 보증금 안전성을 보증하지 않습니다. 계약 전 반드시 최신 등기부등본과 건축물대장을 직접 확인하시기 바랍니다.';

const FORBIDDEN_BADGE_PHRASES = ['안전 매물', '전세사기 안심', '보증금 안전', '클린룸 보증', '위반건축물 없음'];

const INACTIVE_PROPERTY_STATUSES = new Set([0, 3, 9]);
const CLEAN_ROOM_RISK_STATUSES = new Set(['BLOCKED_USE', 'VIOLATION_SUSPECTED']);

export interface RawCleanRoomDto {
  verified?: boolean | null;
  status?: string | null;
  tier?: number | null;
  badgeLabel?: string | null;
  shortBadgeLabel?: string | null;
  verifiedAt?: string | null;
  expiresAt?: string | null;
  officialMainUse?: string | null;
  approvalYear?: number | string | null;
  isResidentialUse?: boolean | null;
  isViolationChecked?: boolean | null;
  isViolationBuilding?: boolean | null;
  officetelNotice?: boolean | null;
  riskWarningRequired?: boolean | null;
  disclaimer?: string | null;
  // PII 방어용 타입 선언 (절대 출력 DTO로 복사 금지)
  dongNm?: string | null;
  hoNm?: string | null;
  detail?: string | null;
  pnu?: string | null;
}

export interface CleanRoomDto {
  verified: boolean;
  status: string;
  tier: 0 | 1 | 2;
  badgeLabel: string | null;
  shortBadgeLabel: string | null;
  verifiedAt: string | null;
  expiresAt: string | null;
  officialMainUse: string | null;
  approvalYear: number | null;
  isViolationChecked: boolean;
  isViolationBuilding: boolean | null;
  officetelNotice: boolean;
  riskWarningRequired: boolean;
  disclaimer: string;
}

export interface RawPropertyV2Row {
  id: number;
  userId?: number;
  status?: number | null;
  address?: string | null;
  detail?: string | null; // PII - 공개 응답에서 반드시 제거
  dongNm?: string | null; // PII - 공개 응답에서 반드시 제거
  hoNm?: string | null; // PII - 공개 응답에서 반드시 제거
  contact?: string | null; // PII - 공개 응답에서 반드시 제거
  point?: { type?: string; coordinates?: [number, number] } | null;
  buildingType?: number | null;
  roomType?: number | null;
  contractTerms?: number | null;
  deposit?: number | null;
  amount?: number | null;
  maintenanceFeeYn?: number | null;
  maintenanceFee?: number | null;
  moveInDate?: string | null;
  trialStayYn?: number | null;
  readCount?: number | null;
  cleanRoomStatus?: string | null;
  cleanRoomTier?: number | null;
  cleanRoomVerifiedAt?: string | null;
  cleanRoom?: RawCleanRoomDto | null;
  user?: {
    id?: number;
    name?: string | null;
    email?: string | null; // PII - 공개 응답에서 반드시 제거
    profileImage?: string | null;
  } | null;
  propertyV2Detail?: {
    title?: string | null;
    description?: string | null;
    exclusiveArea?: number | string | null;
    supplyArea?: number | string | null;
    floorLevel?: number | null;
    totalFloors?: number | null;
    semiBasement?: number | null;
    rooftop?: number | null;
    direction?: number | null;
    parking?: number | null;
    facilityOptions?: number[] | null;
    furnishings?: number[] | null;
  } | null;
  propertyV2Images?: Array<{ imageUrl?: string; image_url?: string; order?: number }> | null;
  propertyV2TrialStay?: {
    dailyRate?: number | null;
    durationMin?: number | null;
    durationMax?: number | null;
    availableDatesStart?: string | null;
    availableDatesEnd?: string | null;
  } | null;
  propertyV2Local?: {
    localInfo?: Array<{
      place_name?: string;
      category_name?: string;
      distance?: string;
      address_name?: string;
    }> | null;
  } | null;
}

export interface PropertySummaryDto {
  propertyId: number;
  title: string;
  address: string;
  webUrl: string;
  buildingType: string;
  buildingTypeLabel: string;
  roomType: string;
  roomTypeLabel: string;
  contractType: string;
  contractTypeLabel: string;
  pricing: {
    depositManwon: number;
    monthlyRentManwon: number;
    hasMaintenanceFee: boolean;
    maintenanceFeeKrw: number;
  };
  trialStay: {
    available: boolean;
    dailyRateKrw: number | null;
  };
  specs: {
    exclusiveAreaSqm: number | null;
    exclusiveAreaPyeong: number | null;
    floor: string | null;
    parkingAvailable: boolean | null;
  };
  facilityOptions: string[];
  coordinates: { lat: number; lng: number } | null;
  thumbnailUrl: string | null;
  readCount: number;
  cleanRoom: CleanRoomDto;
}

export interface PropertyDetailDto extends PropertySummaryDto {
  description: string | null;
  moveInDate: string | null;
  specs: PropertySummaryDto['specs'] & {
    supplyAreaSqm: number | null;
    direction: string | null;
    directionLabel: string | null;
    isSemiBasement: boolean;
    isRooftop: boolean;
  };
  trialStayDetail: {
    dailyRateKrw: number | null;
    durationMinDays: number | null;
    durationMaxDays: number | null;
    availableDatesStart: string | null;
    availableDatesEnd: string | null;
  } | null;
  furnishings: string[];
  images: string[];
  hostName: string | null;
  localPlaces: Array<{
    name: string;
    category: string;
    distanceMeters: string;
  }>;
}

export function buildPropertyWebUrl(webBaseUrl: string, propertyId: number, campaign: string): string {
  const base = webBaseUrl.replace(/\/+$/, '');
  const params = new URLSearchParams({
    utm_source: 'sarabang_mcp',
    utm_medium: 'ai',
    utm_campaign: campaign,
  });
  return `${base}/properties/${propertyId}?${params.toString()}`;
}

function extractCoordinates(point: RawPropertyV2Row['point']): { lat: number; lng: number } | null {
  const coords = point?.coordinates;
  if (!Array.isArray(coords) || coords.length < 2) return null;
  const lng = Number(coords[0]);
  const lat = Number(coords[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function extractImages(images: RawPropertyV2Row['propertyV2Images'], maxCount: number): string[] {
  if (!Array.isArray(images)) return [];
  const sorted = [...images].sort((a, b) => Number(a?.order ?? 999) - Number(b?.order ?? 999));
  const urls: string[] = [];
  for (const img of sorted) {
    const url = img?.imageUrl ?? img?.image_url;
    if (typeof url === 'string' && url.startsWith('https://')) {
      urls.push(url);
      if (urls.length >= maxCount) break;
    }
  }
  return urls;
}

function formatFloor(floorLevel?: number | null, totalFloors?: number | null): string | null {
  if (floorLevel === null || floorLevel === undefined) return null;
  if (totalFloors !== null && totalFloors !== undefined && totalFloors > 0) {
    return `${floorLevel}/${totalFloors}층`;
  }
  return `${floorLevel}층`;
}

function parseDecimalNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function parseApprovalYear(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1900 || num > 2100) return null;
  return num;
}

function formatDateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  const str = String(value).trim();
  if (!str) return null;
  return str.split('T')[0] ?? null;
}

function sanitizeBadgeLabel(
  rawLabel: string | null | undefined,
  tier: 0 | 1 | 2,
  variant: 'full' | 'short' = 'full',
): string | null {
  if (tier === 0) return null;
  const defaultLabel =
    variant === 'short'
      ? tier === 2
        ? CLEAN_ROOM_BADGE_LABELS.tier2Short
        : CLEAN_ROOM_BADGE_LABELS.tier1Short
      : tier === 2
        ? CLEAN_ROOM_BADGE_LABELS.tier2Full
        : CLEAN_ROOM_BADGE_LABELS.tier1Full;
  if (typeof rawLabel !== 'string' || !rawLabel.trim()) {
    return defaultLabel;
  }
  const trimmed = rawLabel.trim();
  const hasForbidden = FORBIDDEN_BADGE_PHRASES.some((phrase) => trimmed.includes(phrase));
  return hasForbidden ? defaultLabel : trimmed;
}

/**
 * 클린룸(건축물대장 확인) 공개 DTO 매핑
 * - 상세 동/호수(dongNm, hoNm, detail), PNU, 연락처 등 PII는 절대 포함하지 않음
 * - 표시광고법 준수: 금지 마케팅 문구 차단 및 고정 면책 문구 강제
 * - 거래완료(3)/비공개(0)/관리자 숨김(9) 매물은 배지 미노출 처리
 */
export function mapCleanRoom(row: RawPropertyV2Row): CleanRoomDto {
  const raw = row.cleanRoom;
  const status = String(raw?.status ?? row.cleanRoomStatus ?? 'UNVERIFIED');
  const isInactiveProperty =
    row.status !== undefined && row.status !== null && INACTIVE_PROPERTY_STATUSES.has(Number(row.status));
  const rawVerified =
    typeof raw?.verified === 'boolean' ? raw.verified : CLEAN_ROOM_VERIFIED_STATUSES.has(status);
  const verified = !isInactiveProperty && rawVerified;
  const rawTier = Number(raw?.tier ?? row.cleanRoomTier ?? 0);
  const tier: 0 | 1 | 2 = verified ? (rawTier === 2 ? 2 : 1) : 0;
  const badgeLabel = sanitizeBadgeLabel(raw?.badgeLabel, tier, 'full');
  const shortBadgeLabel = sanitizeBadgeLabel(raw?.shortBadgeLabel, tier, 'short');
  const verifiedAt = formatDateOnly(raw?.verifiedAt ?? row.cleanRoomVerifiedAt);
  const expiresAt = formatDateOnly(raw?.expiresAt);
  const officialMainUse =
    typeof raw?.officialMainUse === 'string' && raw.officialMainUse.trim().length > 0
      ? raw.officialMainUse.trim()
      : null;
  const approvalYear = parseApprovalYear(raw?.approvalYear);
  const isViolationChecked =
    typeof raw?.isViolationChecked === 'boolean' ? raw.isViolationChecked : tier >= 2;
  const isViolationBuilding =
    typeof raw?.isViolationBuilding === 'boolean' ? raw.isViolationBuilding : null;
  const officetelNotice = Boolean(raw?.officetelNotice);
  const riskWarningRequired =
    typeof raw?.riskWarningRequired === 'boolean'
      ? raw.riskWarningRequired
      : CLEAN_ROOM_RISK_STATUSES.has(status);

  return {
    verified,
    status,
    tier,
    badgeLabel,
    shortBadgeLabel,
    verifiedAt,
    expiresAt,
    officialMainUse,
    approvalYear,
    isViolationChecked,
    isViolationBuilding,
    officetelNotice,
    riskWarningRequired,
    disclaimer: CLEAN_ROOM_DISCLAIMER,
  };
}

function toPyeong(sqm: number | null): number | null {
  if (sqm === null || !Number.isFinite(sqm) || sqm <= 0) return null;
  return Math.round((sqm / 3.3058) * 10) / 10;
}

/**
 * 매물 목록용 경량 DTO 변환 (PII 제외, LLM 토큰 최적화)
 */
export function mapPropertySummary(
  row: RawPropertyV2Row,
  webBaseUrl: string,
  campaign = 'search_properties',
): PropertySummaryDto {
  const detail = row.propertyV2Detail;
  const building = mapBuildingType(row.buildingType);
  const room = mapRoomType(row.roomType);
  const contract = mapContractTerm(row.contractTerms);
  const facilities = mapFacilityOptions(detail?.facilityOptions);
  const images = extractImages(row.propertyV2Images, 1);
  const exclusiveAreaSqm = parseDecimalNumber(detail?.exclusiveArea);

  return {
    propertyId: Number(row.id),
    title: String(detail?.title || row.address || `사라방 매물 #${row.id}`),
    address: String(row.address || ''),
    webUrl: buildPropertyWebUrl(webBaseUrl, Number(row.id), campaign),
    buildingType: building.key,
    buildingTypeLabel: building.labelKo,
    roomType: room.key,
    roomTypeLabel: room.labelKo,
    contractType: contract.key,
    contractTypeLabel: contract.labelKo,
    pricing: {
      depositManwon: Number(row.deposit ?? 0),
      monthlyRentManwon: Number(row.amount ?? 0),
      hasMaintenanceFee: Boolean(row.maintenanceFeeYn),
      maintenanceFeeKrw: Number(row.maintenanceFee ?? 0),
    },
    trialStay: {
      available: Boolean(row.trialStayYn),
      dailyRateKrw: row.propertyV2TrialStay?.dailyRate != null ? Number(row.propertyV2TrialStay.dailyRate) : null,
    },
    specs: {
      exclusiveAreaSqm,
      exclusiveAreaPyeong: toPyeong(exclusiveAreaSqm),
      floor: formatFloor(detail?.floorLevel, detail?.totalFloors),
      parkingAvailable: isParkingAvailable(detail?.parking),
    },
    facilityOptions: facilities.map((f) => f.key),
    coordinates: extractCoordinates(row.point),
    thumbnailUrl: images[0] ?? null,
    readCount: Number(row.readCount ?? 0),
    cleanRoom: mapCleanRoom(row),
  };
}

/**
 * 매물 상세용 DTO 변환 (host.email, contact, detail 호수 등 PII 철저 제외)
 */
export function mapPropertyDetail(
  row: RawPropertyV2Row,
  webBaseUrl: string,
  campaign = 'get_property_detail',
): PropertyDetailDto {
  const summary = mapPropertySummary(row, webBaseUrl, campaign);
  const detail = row.propertyV2Detail;
  const direction = mapDirection(detail?.direction);
  const furnishings = mapFurnishings(detail?.furnishings);
  const images = extractImages(row.propertyV2Images, 5);

  const localPlaces = Array.isArray(row.propertyV2Local?.localInfo)
    ? row.propertyV2Local.localInfo.slice(0, 10).map((place) => ({
        name: String(place.place_name ?? ''),
        category: String(place.category_name ?? ''),
        distanceMeters: String(place.distance ?? ''),
      }))
    : [];

  return {
    ...summary,
    description: detail?.description ? String(detail.description) : null,
    moveInDate: row.moveInDate ? String(row.moveInDate).split('T')[0] ?? null : null,
    specs: {
      ...summary.specs,
      supplyAreaSqm: parseDecimalNumber(detail?.supplyArea),
      direction: direction?.key ?? null,
      directionLabel: direction?.labelKo ?? null,
      isSemiBasement: Boolean(detail?.semiBasement),
      isRooftop: Boolean(detail?.rooftop),
    },
    trialStayDetail: row.propertyV2TrialStay
      ? {
          dailyRateKrw: row.propertyV2TrialStay.dailyRate != null ? Number(row.propertyV2TrialStay.dailyRate) : null,
          durationMinDays:
            row.propertyV2TrialStay.durationMin != null ? Number(row.propertyV2TrialStay.durationMin) : null,
          durationMaxDays:
            row.propertyV2TrialStay.durationMax != null ? Number(row.propertyV2TrialStay.durationMax) : null,
          availableDatesStart: row.propertyV2TrialStay.availableDatesStart ?? null,
          availableDatesEnd: row.propertyV2TrialStay.availableDatesEnd ?? null,
        }
      : null,
    furnishings: furnishings.map((f) => f.key),
    images,
    hostName: row.user?.name ? String(row.user.name) : null,
    localPlaces,
  };
}
