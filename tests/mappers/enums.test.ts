import { describe, expect, it } from 'vitest';
import {
  BUILDING_TYPE_TO_ID,
  FACILITY_OPTION_TO_ID,
  isParkingAvailable,
  mapBuildingType,
  mapContractTerm,
  mapDirection,
  mapFacilityOptions,
  mapFurnishings,
  mapRoomType,
} from '../../src/mappers/enums.js';

describe('enums mapper (constant.json SSOT)', () => {
  it('주차 코드 0=가능, 1=불가능 반전 규칙을 정확히 처리한다', () => {
    expect(isParkingAvailable(0)).toBe(true);
    expect(isParkingAvailable(1)).toBe(false);
    expect(isParkingAvailable(null)).toBeNull();
    expect(isParkingAvailable(undefined)).toBeNull();
  });

  it('direction 코드가 constant.json 기준(1=남,2=북,3=동,4=서)과 일치한다', () => {
    expect(mapDirection(1)).toEqual({ key: 'south', labelKo: '남향' });
    expect(mapDirection(2)).toEqual({ key: 'north', labelKo: '북향' });
    expect(mapDirection(3)).toEqual({ key: 'east', labelKo: '동향' });
    expect(mapDirection(4)).toEqual({ key: 'west', labelKo: '서향' });
  });

  it('건물유형, 방구조, 계약형태, 시설옵션, 가구를 양방향 매핑한다', () => {
    expect(BUILDING_TYPE_TO_ID.officetel).toBe(1);
    expect(mapBuildingType(1)).toEqual({ key: 'officetel', labelKo: '오피스텔' });
    expect(mapRoomType(2)).toEqual({ key: 'two_room', labelKo: '투룸' });
    expect(mapContractTerm(2)).toEqual({ key: 'monthly_rent', labelKo: '월세' });
    expect(FACILITY_OPTION_TO_ID.pet_friendly).toBe(2);
    expect(mapFacilityOptions([1, 2, 999]).map((f) => f.key)).toEqual(['full_option', 'pet_friendly']);
    expect(mapFurnishings([1, 4]).map((f) => f.key)).toEqual(['bed', 'air_conditioner']);
  });
});
