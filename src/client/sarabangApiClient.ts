import { SupportedLang } from '../mappers/enums.js';
import { RawPropertyV2Row } from '../mappers/propertyMapper.js';

export interface SarabangApiClientOptions {
  baseUrl: string;
  timeoutMs: number;
  ncpGeoBaseUrl?: string;
  ncpClientId?: string;
  ncpClientSecret?: string;
}

export interface SearchPropertiesV2Params {
  region?: string;
  keyword?: string;
  contractTerms?: number[];
  type?: number[];
  numRooms?: number[];
  depositMin?: number;
  depositMax?: number;
  amountMin?: number;
  amountMax?: number;
  facilityOptions?: number[];
  parking?: 0 | 1;
  sort?: 'latest' | 'popular' | 'rent_asc' | 'rent_desc';
  trialStayYn?: 0 | 1;
  cleanRoomOnly?: boolean;
  dailyRateMin?: number;
  dailyRateMax?: number;
  page?: number;
  limit?: number;
  lang?: SupportedLang;
}

export interface ApiEnvelope<T> {
  statusCode?: number;
  error?: boolean;
  message?: string;
  data?: T;
}

export class SarabangApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly endpoint: string,
  ) {
    super(message);
    this.name = 'SarabangApiError';
  }
}

export class SarabangApiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly ncpGeoBaseUrl?: string;
  private readonly ncpClientId?: string;
  private readonly ncpClientSecret?: string;

  constructor(options: SarabangApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs;
    this.ncpGeoBaseUrl = options.ncpGeoBaseUrl?.replace(/\/+$/, '');
    this.ncpClientId = options.ncpClientId;
    this.ncpClientSecret = options.ncpClientSecret;
  }

  private async requestJson<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
      query?: URLSearchParams;
      body?: Record<string, unknown>;
      lang?: SupportedLang;
      bearerToken?: string;
    } = {},
  ): Promise<T> {
    const method = options.method ?? 'GET';
    const queryStr = options.query && options.query.toString().length > 0 ? `?${options.query.toString()}` : '';
    const url = `${this.baseUrl}${path}${queryStr}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'User-Agent': 'sarabang-mcp/0.2.0',
      };
      if (options.lang) {
        headers['Accept-Language'] = options.lang;
      }
      if (options.bearerToken) {
        headers.Authorization = `Bearer ${options.bearerToken}`;
      }
      if (options.body) {
        headers['Content-Type'] = 'application/json';
      }

      const response = await fetch(url, {
        method,
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const body = (await response.json().catch(() => null)) as ApiEnvelope<T> | null;

      if (!response.ok) {
        const msg =
          response.status >= 500
            ? `사라방 API 서버 오류가 발생했습니다. (HTTP ${response.status})`
            : body?.message || `사라방 API 오류 (HTTP ${response.status})`;
        throw new SarabangApiError(msg, response.status, path);
      }

      if (body && typeof body === 'object' && 'data' in body) {
        return body.data as T;
      }
      return body as unknown as T;
    } catch (error) {
      if (error instanceof SarabangApiError) throw error;
      if (error instanceof Error && error.name === 'AbortError') {
        throw new SarabangApiError(`사라방 API 요청 시간 초과 (${this.timeoutMs}ms)`, 504, path);
      }
      throw new SarabangApiError('사라방 API 서버와 통신할 수 없습니다.', 502, path);
    } finally {
      clearTimeout(timer);
    }
  }

  async checkHealth(): Promise<boolean> {
    try {
      await this.requestJson<unknown>('/health');
      return true;
    } catch {
      return false;
    }
  }

  async searchPropertiesV2(
    params: SearchPropertiesV2Params,
  ): Promise<{ count: number; rows: RawPropertyV2Row[] }> {
    const query = new URLSearchParams();
    if (params.region) query.set('region', params.region);
    if (params.keyword) query.set('keyword', params.keyword);
    if (params.depositMin !== undefined) query.set('depositMin', String(params.depositMin));
    if (params.depositMax !== undefined) query.set('depositMax', String(params.depositMax));
    if (params.amountMin !== undefined) query.set('amountMin', String(params.amountMin));
    if (params.amountMax !== undefined) query.set('amountMax', String(params.amountMax));
    if (params.trialStayYn !== undefined) query.set('trialStayYn', String(params.trialStayYn));
    if (params.cleanRoomOnly) query.set('cleanRoomOnly', 'true');
    if (params.parking !== undefined) query.set('parking', String(params.parking));
    if (params.sort) query.set('sort', params.sort);
    if (params.dailyRateMin !== undefined) query.set('dailyRateMin', String(params.dailyRateMin));
    if (params.dailyRateMax !== undefined) query.set('dailyRateMax', String(params.dailyRateMax));
    if (params.page !== undefined) query.set('page', String(params.page));
    if (params.limit !== undefined) query.set('limit', String(params.limit));

    params.contractTerms?.forEach((v) => query.append('contractTerms', String(v)));
    params.type?.forEach((v) => query.append('type', String(v)));
    params.numRooms?.forEach((v) => query.append('numRooms', String(v)));
    params.facilityOptions?.forEach((v) => query.append('facilityOptions', String(v)));

    const data = await this.requestJson<{ count?: number; rows?: RawPropertyV2Row[] }>('/properties/v2', {
      query,
      lang: params.lang,
    });

    return {
      count: Number(data?.count ?? 0),
      rows: Array.isArray(data?.rows) ? data.rows : [],
    };
  }

  async getPropertyDetailV2(propertyId: number, lang: SupportedLang = 'ko'): Promise<RawPropertyV2Row | null> {
    try {
      return await this.requestJson<RawPropertyV2Row>(`/properties/v2/${propertyId}`, { lang });
    } catch (error) {
      if (error instanceof SarabangApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  async searchPropertiesByMap(params: {
    lng: number;
    lat: number;
    radiusMeters: number;
    cleanRoomOnly?: boolean;
    lang?: SupportedLang;
  }): Promise<RawPropertyV2Row[]> {
    const query = new URLSearchParams({
      x: String(params.lng),
      y: String(params.lat),
      radius: String(params.radiusMeters),
    });
    if (params.cleanRoomOnly) query.set('cleanRoomOnly', 'true');

    const data = await this.requestJson<RawPropertyV2Row[]>('/common/search/map', {
      query,
      lang: params.lang,
    });

    return Array.isArray(data) ? data : [];
  }

  async getHomeCurations(lang: SupportedLang = 'ko'): Promise<unknown> {
    return this.requestJson<unknown>('/home', { lang });
  }

  async getPopularKeywords(): Promise<Array<{ keyword: string; rank?: number }>> {
    const data = await this.requestJson<Array<{ keyword: string; rank?: number }>>('/common/keyword');
    return Array.isArray(data) ? data : [];
  }

  async getCommonOptions(): Promise<unknown> {
    return this.requestJson<unknown>('/common/options');
  }

  /**
   * 장소명/주소를 좌표(lat, lng)로 변환
   * 1순위: 사라방 백엔드 공용 엔드포인트(/common/geocode)
   * 2순위: NCP Geocoding 직접 호출 (환경변수 설정 시 폴백)
   */
  async geocodePlace(placeName: string): Promise<{ lat: number; lng: number; roadAddress?: string } | null> {
    try {
      const q = new URLSearchParams({ query: placeName });
      const data = await this.requestJson<{
        lat?: number;
        lng?: number;
        roadAddress?: string | null;
      }>('/common/geocode', { query: q });

      if (data && Number.isFinite(Number(data.lat)) && Number.isFinite(Number(data.lng))) {
        return {
          lat: Number(data.lat),
          lng: Number(data.lng),
          roadAddress: data.roadAddress ?? undefined,
        };
      }
    } catch {
      // 백엔드 geocode 미배포/실패 시 NCP 직접 호출 폴백 시도
    }

    if (!this.ncpGeoBaseUrl || !this.ncpClientId || !this.ncpClientSecret) {
      return null;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const q = new URLSearchParams({ query: placeName });
      const res = await fetch(`${this.ncpGeoBaseUrl}/geocode?${q.toString()}`, {
        headers: {
          Accept: 'application/json',
          'x-ncp-apigw-api-key-id': this.ncpClientId,
          'x-ncp-apigw-api-key': this.ncpClientSecret,
        },
        signal: controller.signal,
      });
      if (!res.ok) return null;

      const json = (await res.json()) as {
        addresses?: Array<{ x?: string; y?: string; roadAddress?: string }>;
      };
      const first = json.addresses?.[0];
      if (!first?.x || !first?.y) return null;

      const lng = Number(first.x);
      const lat = Number(first.y);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      return { lat, lng, roadAddress: first.roadAddress };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  // ===== Phase 2 인증 기반 사용자 API =====

  async getCurrentUser(bearerToken: string): Promise<{
    id: number;
    uid?: string;
    name?: string | null;
    email?: string | null;
    isHost?: number | null;
  }> {
    return this.requestJson('/users', { method: 'GET', bearerToken });
  }

  async getWishlists(
    bearerToken: string,
    page = 1,
    limit = 20,
  ): Promise<{ count: number; rows: Array<{ id: number; propertiesV2?: RawPropertyV2Row }> }> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    const data = await this.requestJson<{
      count?: number;
      rows?: Array<{ id: number; propertiesV2?: RawPropertyV2Row }>;
    }>('/users/wishlists', { method: 'GET', query, bearerToken });
    return {
      count: Number(data?.count ?? 0),
      rows: Array.isArray(data?.rows) ? data.rows : [],
    };
  }

  async addWishlistItem(bearerToken: string, propertyId: number): Promise<void> {
    await this.requestJson('/users/wishlists/items', {
      method: 'POST',
      body: { propertyId },
      bearerToken,
    });
  }

  async removeWishlistItem(bearerToken: string, propertyId: number): Promise<void> {
    await this.requestJson('/users/wishlists/items', {
      method: 'DELETE',
      body: { propertyId },
      bearerToken,
    });
  }

  async getBookings(bearerToken: string): Promise<unknown> {
    return this.requestJson('/bookings', { method: 'GET', bearerToken });
  }

  async checkBookingAvailability(
    bearerToken: string,
    params: { propertyId: number; requestedAt: string; endedAt: string },
  ): Promise<{ available: boolean; message?: string }> {
    const query = new URLSearchParams({
      fkPropertyId: String(params.propertyId),
      requestedAt: params.requestedAt,
      endedAt: params.endedAt,
    });
    try {
      await this.requestJson('/bookings/availability', { method: 'GET', query, bearerToken });
      return { available: true };
    } catch (error) {
      if (error instanceof SarabangApiError && error.statusCode === 400) {
        return { available: false, message: error.message };
      }
      throw error;
    }
  }

  async addToCart(
    bearerToken: string,
    params: { propertyId: number; requestedAt: string; endedAt: string },
  ): Promise<void> {
    await this.requestJson('/users/cart', {
      method: 'POST',
      body: {
        propertyId: params.propertyId,
        requestedAt: params.requestedAt,
        endedAt: params.endedAt,
      },
      bearerToken,
    });
  }

  // ===== Phase 3 호스트 전용 API =====

  async hostListPropertiesV2(
    bearerToken: string,
    page = 1,
    limit = 20,
  ): Promise<{ count: number; rows: RawPropertyV2Row[] }> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    const data = await this.requestJson<{ count?: number; rows?: RawPropertyV2Row[] }>('/host/v2', {
      method: 'GET',
      query,
      bearerToken,
    });
    return {
      count: Number(data?.count ?? 0),
      rows: Array.isArray(data?.rows) ? data.rows : [],
    };
  }

  async hostListBookings(bearerToken: string, page = 1, limit = 20): Promise<unknown> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    return this.requestJson('/host/bookings', { method: 'GET', query, bearerToken });
  }

  async hostListReviews(bearerToken: string, page = 1, limit = 20): Promise<unknown> {
    const query = new URLSearchParams({ page: String(page), limit: String(limit) });
    return this.requestJson('/host/reviews', { method: 'GET', query, bearerToken });
  }

  async hostUpdatePropertyStatus(
    bearerToken: string,
    propertyId: number,
    status: number,
  ): Promise<void> {
    await this.requestJson(`/host/v2/${propertyId}/status`, {
      method: 'PUT',
      body: { status },
      bearerToken,
    });
  }

  async getMolitRentTransactions(params: {
    address?: string;
    sigunguCd?: string;
    houseType?: 'APT' | 'OFFI' | 'RH' | 'SH';
    months?: number;
    dongName?: string;
    minArea?: number;
    maxArea?: number;
    rentType?: 'ALL' | 'MONTHLY' | 'JEONSE';
    limit?: number;
  }): Promise<Record<string, unknown>> {
    const query = new URLSearchParams();
    if (params.address) query.set('address', params.address);
    if (params.sigunguCd) query.set('sigunguCd', params.sigunguCd);
    if (params.houseType) query.set('houseType', params.houseType);
    if (params.months !== undefined) query.set('months', String(params.months));
    if (params.dongName) query.set('dongName', params.dongName);
    if (params.minArea !== undefined) query.set('minArea', String(params.minArea));
    if (params.maxArea !== undefined) query.set('maxArea', String(params.maxArea));
    if (params.rentType) query.set('rentType', params.rentType);
    if (params.limit !== undefined) query.set('limit', String(params.limit));

    return this.requestJson<Record<string, unknown>>('/common/molit/rent-transactions', {
      method: 'GET',
      query,
    });
  }

  async hostRecommendPricing(
    bearerToken: string,
    body: {
      address: string;
      buildingType: number;
      exclusiveArea: number;
      deposit?: number;
      contractTerms?: number;
      parking?: number;
      facilityOptions?: number[];
      isSemiBasement?: boolean;
      isRooftop?: boolean;
      floor?: number;
    },
  ): Promise<Record<string, unknown>> {
    return this.requestJson<Record<string, unknown>>('/host/v2/pricing/recommend', {
      method: 'POST',
      body,
      bearerToken,
    });
  }
}
