/**
 * 사라방 백엔드 상수 정의 기준
 * 단일 진실 공급원(SSOT) Enum 양방향 매퍼
 */

export const SUPPORTED_LANGS = ['ko', 'en', 'ja', 'zh'] as const;
export type SupportedLang = (typeof SUPPORTED_LANGS)[number];

export const BUILDING_TYPE_VALUES = [
  'officetel',
  'apartment',
  'villa',
  'house',
  'gosiwon',
  'commercial',
  'sharehouse',
] as const;
export type BuildingTypeKey = (typeof BUILDING_TYPE_VALUES)[number];

export const ROOM_TYPE_VALUES = ['one_room', 'two_room', 'three_or_more'] as const;
export type RoomTypeKey = (typeof ROOM_TYPE_VALUES)[number];

export const CONTRACT_TERM_VALUES = ['jeonse', 'monthly_rent', 'annual_rent'] as const;
export type ContractTermKey = (typeof CONTRACT_TERM_VALUES)[number];

export const DIRECTION_VALUES = ['south', 'north', 'east', 'west'] as const;
export type DirectionKey = (typeof DIRECTION_VALUES)[number];

export const FACILITY_OPTION_VALUES = [
  'full_option',
  'pet_friendly',
  'elevator',
  'jeonse_loan',
  'immediate_move_in',
  'residence_registration',
  'balcony_terrace',
] as const;
export type FacilityOptionKey = (typeof FACILITY_OPTION_VALUES)[number];

export const FURNISHING_VALUES = [
  'bed',
  'refrigerator',
  'washer',
  'air_conditioner',
  'desk',
  'wardrobe',
] as const;
export type FurnishingKey = (typeof FURNISHING_VALUES)[number];

export const BUILDING_TYPE_TO_ID: Record<BuildingTypeKey, number> = {
  officetel: 1,
  apartment: 2,
  villa: 3,
  house: 4,
  gosiwon: 5,
  commercial: 6,
  sharehouse: 7,
};

export const ID_TO_BUILDING_TYPE: Record<number, { key: BuildingTypeKey; labelKo: string }> = {
  1: { key: 'officetel', labelKo: '오피스텔' },
  2: { key: 'apartment', labelKo: '아파트' },
  3: { key: 'villa', labelKo: '빌라' },
  4: { key: 'house', labelKo: '주택' },
  5: { key: 'gosiwon', labelKo: '고시원' },
  6: { key: 'commercial', labelKo: '상가/사무실' },
  7: { key: 'sharehouse', labelKo: '쉐어하우스' },
};

export const ROOM_TYPE_TO_ID: Record<RoomTypeKey, number> = {
  one_room: 1,
  two_room: 2,
  three_or_more: 3,
};

export const ID_TO_ROOM_TYPE: Record<number, { key: RoomTypeKey; labelKo: string }> = {
  1: { key: 'one_room', labelKo: '원룸' },
  2: { key: 'two_room', labelKo: '투룸' },
  3: { key: 'three_or_more', labelKo: '3개 이상' },
};

export const CONTRACT_TERM_TO_ID: Record<ContractTermKey, number> = {
  jeonse: 1,
  monthly_rent: 2,
  annual_rent: 3,
};

export const ID_TO_CONTRACT_TERM: Record<number, { key: ContractTermKey; labelKo: string }> = {
  1: { key: 'jeonse', labelKo: '전세' },
  2: { key: 'monthly_rent', labelKo: '월세' },
  3: { key: 'annual_rent', labelKo: '년세' },
};

// constant.json 기준: 1=남향, 2=북향, 3=동향, 4=서향
export const ID_TO_DIRECTION: Record<number, { key: DirectionKey; labelKo: string }> = {
  1: { key: 'south', labelKo: '남향' },
  2: { key: 'north', labelKo: '북향' },
  3: { key: 'east', labelKo: '동향' },
  4: { key: 'west', labelKo: '서향' },
};

export const FACILITY_OPTION_TO_ID: Record<FacilityOptionKey, number> = {
  full_option: 1,
  pet_friendly: 2,
  elevator: 3,
  jeonse_loan: 4,
  immediate_move_in: 5,
  residence_registration: 6,
  balcony_terrace: 7,
};

export const ID_TO_FACILITY_OPTION: Record<number, { key: FacilityOptionKey; labelKo: string }> = {
  1: { key: 'full_option', labelKo: '풀옵션' },
  2: { key: 'pet_friendly', labelKo: '반려동물 가능' },
  3: { key: 'elevator', labelKo: '엘리베이터' },
  4: { key: 'jeonse_loan', labelKo: '전세자금대출' },
  5: { key: 'immediate_move_in', labelKo: '즉시입주' },
  6: { key: 'residence_registration', labelKo: '전입신고 가능' },
  7: { key: 'balcony_terrace', labelKo: '베란다 테라스' },
};

export const ID_TO_FURNISHING: Record<number, { key: FurnishingKey; labelKo: string }> = {
  1: { key: 'bed', labelKo: '침대' },
  2: { key: 'refrigerator', labelKo: '냉장고' },
  3: { key: 'washer', labelKo: '세탁기' },
  4: { key: 'air_conditioner', labelKo: '에어컨' },
  5: { key: 'desk', labelKo: '책상' },
  6: { key: 'wardrobe', labelKo: '옷장' },
};

/**
 * constant.json 기준 주차 코드 변환 (주의: 0 = 주차 가능, 1 = 불가능)
 */
export function isParkingAvailable(parkingCode: unknown): boolean | null {
  if (parkingCode === null || parkingCode === undefined) return null;
  const num = Number(parkingCode);
  if (!Number.isFinite(num)) return null;
  return num === 0;
}

export function mapBuildingType(id: unknown): { key: BuildingTypeKey | 'unknown'; labelKo: string } {
  const entry = ID_TO_BUILDING_TYPE[Number(id)];
  return entry ?? { key: 'unknown', labelKo: '기타' };
}

export function mapRoomType(id: unknown): { key: RoomTypeKey | 'unknown'; labelKo: string } {
  const entry = ID_TO_ROOM_TYPE[Number(id)];
  return entry ?? { key: 'unknown', labelKo: '기타' };
}

export function mapContractTerm(id: unknown): { key: ContractTermKey | 'unknown'; labelKo: string } {
  const entry = ID_TO_CONTRACT_TERM[Number(id)];
  return entry ?? { key: 'unknown', labelKo: '기타' };
}

export function mapDirection(id: unknown): { key: DirectionKey | 'unknown'; labelKo: string } | null {
  if (id === null || id === undefined) return null;
  const entry = ID_TO_DIRECTION[Number(id)];
  return entry ?? { key: 'unknown', labelKo: '미지정' };
}

export function mapFacilityOptions(ids: unknown): Array<{ key: FacilityOptionKey; labelKo: string }> {
  if (!Array.isArray(ids)) return [];
  const results: Array<{ key: FacilityOptionKey; labelKo: string }> = [];
  for (const rawId of ids) {
    const entry = ID_TO_FACILITY_OPTION[Number(rawId)];
    if (entry) results.push(entry);
  }
  return results;
}

export function mapFurnishings(ids: unknown): Array<{ key: FurnishingKey; labelKo: string }> {
  if (!Array.isArray(ids)) return [];
  const results: Array<{ key: FurnishingKey; labelKo: string }> = [];
  for (const rawId of ids) {
    const entry = ID_TO_FURNISHING[Number(rawId)];
    if (entry) results.push(entry);
  }
  return results;
}
