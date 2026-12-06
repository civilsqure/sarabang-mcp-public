import { describe, expect, it } from 'vitest';
import {
  CLEAN_ROOM_DISCLAIMER,
  mapPropertyDetail,
  mapPropertySummary,
  RawPropertyV2Row,
} from '../../src/mappers/propertyMapper.js';

const sampleRow: RawPropertyV2Row = {
  id: 1042,
  address: '서울특별시 강남구 역삼동',
  detail: '101동 802호',
  contact: '010-1234-5678',
  point: { type: 'Point', coordinates: [127.0276, 37.4979] },
  buildingType: 1,
  roomType: 1,
  contractTerms: 2,
  deposit: 500,
  amount: 140,
  maintenanceFeeYn: 1,
  maintenanceFee: 120000,
  moveInDate: '2026-12-01T00:00:00.000Z',
  trialStayYn: 1,
  readCount: 42,
  user: {
    id: 7,
    name: '김호스트',
    email: 'secret-host@example.com',
  },
  propertyV2Detail: {
    title: '강남역 도보 5분 채광 좋은 오피스텔',
    description: '풀옵션이며 조용한 공간입니다.',
    exclusiveArea: 26,
    supplyArea: 33,
    floorLevel: 8,
    totalFloors: 15,
    semiBasement: 0,
    rooftop: 0,
    direction: 1,
    parking: 0,
    facilityOptions: [1, 2, 3],
    furnishings: [1, 2, 3, 4],
  },
  propertyV2Images: [
    { imageUrl: 'https://cdn.example.com/2.jpg', order: 2 },
    { imageUrl: 'https://cdn.example.com/1.jpg', order: 0 },
  ],
  propertyV2TrialStay: {
    dailyRate: 65000,
    durationMin: 1,
    durationMax: 7,
  },
  propertyV2Local: {
    localInfo: [
      { place_name: '강남역', category_name: '교통 > 지하철', distance: '320' },
    ],
  },
};

describe('propertyMapper', () => {
  it('목록 DTO에서 UTM 링크와 대표 썸네일(order 정렬)을 생성한다', () => {
    const dto = mapPropertySummary(sampleRow, 'https://sarabang.kr', 'search_properties');
    expect(dto.propertyId).toBe(1042);
    expect(dto.webUrl).toBe('https://sarabang.kr/properties/1042?utm_source=sarabang_mcp&utm_medium=ai&utm_campaign=search_properties');
    expect(dto.thumbnailUrl).toBe('https://cdn.example.com/1.jpg');
    expect(dto.specs.parkingAvailable).toBe(true);
    expect(dto.specs.floor).toBe('8/15층');
    expect(dto.coordinates).toEqual({ lat: 37.4979, lng: 127.0276 });
  });

  it('상세 DTO에서 호스트 이메일, 연락처, 상세 호수 등 PII를 완전히 제거한다', () => {
    const dto = mapPropertyDetail(sampleRow, 'https://sarabang.kr');
    const serialized = JSON.stringify(dto);
    expect(serialized).not.toContain('secret-host@example.com');
    expect(serialized).not.toContain('010-1234-5678');
    expect(serialized).not.toContain('101동 802호');
    expect(dto.hostName).toBe('김호스트');
    expect(dto.specs.direction).toBe('south');
    expect(dto.localPlaces).toHaveLength(1);
  });

  it('DECIMAL(10,2) 문자열 전용면적을 Number()로 정밀 변환하고 유효하지 않은 값은 null 처리한다', () => {
    const decimalRow: RawPropertyV2Row = {
      ...sampleRow,
      propertyV2Detail: {
        ...sampleRow.propertyV2Detail,
        exclusiveArea: '29.85',
        supplyArea: '38.42',
      },
    };
    const dto = mapPropertyDetail(decimalRow, 'https://sarabang.kr');
    expect(dto.specs.exclusiveAreaSqm).toBe(29.85);
    expect(dto.specs.exclusiveAreaPyeong).toBe(9);
    expect(dto.specs.supplyAreaSqm).toBe(38.42);

    const invalidAreaRow: RawPropertyV2Row = {
      ...sampleRow,
      propertyV2Detail: {
        ...sampleRow.propertyV2Detail,
        exclusiveArea: 'not-a-number',
        supplyArea: '',
      },
    };
    const invalidDto = mapPropertyDetail(invalidAreaRow, 'https://sarabang.kr');
    expect(invalidDto.specs.exclusiveAreaSqm).toBeNull();
    expect(invalidDto.specs.exclusiveAreaPyeong).toBeNull();
    expect(invalidDto.specs.supplyAreaSqm).toBeNull();
  });

  it('cleanRoom 인증 정보를 매핑하고 금지 문구 치환 및 동·호수 PII 미노출을 보장한다', () => {
    const verifiedRow: RawPropertyV2Row = {
      ...sampleRow,
      dongNm: '101동',
      hoNm: '802호',
      cleanRoomStatus: 'AUTO_VERIFIED',
      cleanRoomTier: 1,
      cleanRoomVerifiedAt: '2026-12-02T09:30:00.000Z',
      cleanRoom: {
        verified: true,
        status: 'AUTO_VERIFIED',
        tier: 1,
        badgeLabel: '안전 매물', // 금지 표현이 들어와도 공식 라벨로 치환되어야 함
        shortBadgeLabel: '전세사기 안심',
        verifiedAt: '2026-12-02T09:30:00.000Z',
        expiresAt: '2027-01-01T09:30:00.000Z',
        officialMainUse: '업무시설(오피스텔)',
        approvalYear: 2019,
        isViolationChecked: false,
        officetelNotice: true,
        dongNm: '101동',
        hoNm: '802호',
        detail: '101동 802호 비밀',
        pnu: '1168010100108230001',
      },
    };

    const summary = mapPropertySummary(verifiedRow, 'https://sarabang.kr');
    expect(summary.cleanRoom).toEqual({
      verified: true,
      status: 'AUTO_VERIFIED',
      tier: 1,
      badgeLabel: '클린룸 · 건축물대장 확인',
      shortBadgeLabel: '건축물대장 확인',
      verifiedAt: '2026-12-02',
      expiresAt: '2027-01-01',
      officialMainUse: '업무시설(오피스텔)',
      approvalYear: 2019,
      isViolationChecked: false,
      isViolationBuilding: null,
      officetelNotice: true,
      riskWarningRequired: false,
      disclaimer: CLEAN_ROOM_DISCLAIMER,
    });

    const serialized = JSON.stringify(summary);
    expect(serialized).not.toContain('안전 매물');
    expect(serialized).not.toContain('전세사기 안심');
    expect(serialized).not.toContain('101동');
    expect(serialized).not.toContain('802호');
    expect(serialized).not.toContain('1168010100108230001');
    expect(serialized).not.toContain('010-1234-5678');
    expect(serialized).not.toContain('secret-host@example.com');

    // 계약완료(status=3) 매물은 배지 즉시 해제
    const closedSummary = mapPropertySummary({ ...verifiedRow, status: 3 }, 'https://sarabang.kr');
    expect(closedSummary.cleanRoom.verified).toBe(false);
    expect(closedSummary.cleanRoom.tier).toBe(0);
    expect(closedSummary.cleanRoom.badgeLabel).toBeNull();
    expect(closedSummary.cleanRoom.shortBadgeLabel).toBeNull();

    const unverifiedSummary = mapPropertySummary(sampleRow, 'https://sarabang.kr');
    expect(unverifiedSummary.cleanRoom.verified).toBe(false);
    expect(unverifiedSummary.cleanRoom.status).toBe('UNVERIFIED');
    expect(unverifiedSummary.cleanRoom.tier).toBe(0);
    expect(unverifiedSummary.cleanRoom.badgeLabel).toBeNull();
    expect(unverifiedSummary.cleanRoom.shortBadgeLabel).toBeNull();
    expect(unverifiedSummary.cleanRoom.disclaimer).toBe(CLEAN_ROOM_DISCLAIMER);
  });
});
