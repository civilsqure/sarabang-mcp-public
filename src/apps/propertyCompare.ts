import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

interface ComparedProperty {
  propertyId: number;
  title: string;
  address: string;
  webUrl: string;
  buildingTypeLabel: string;
  roomTypeLabel: string;
  pricing: {
    depositManwon: number;
    monthlyRentManwon: number;
    maintenanceFeeKrw: number;
  };
  estimatedMonthlyTotalKrw: number;
  trialStay: {
    available: boolean;
    dailyRateKrw: number | null;
  };
  specs: {
    exclusiveAreaSqm: number | null;
    exclusiveAreaPyeong: number | null;
    floor: string | null;
    directionLabel: string | null;
    parkingAvailable: boolean | null;
  };
  facilityOptions: string[];
  furnishings: string[];
  moveInDate: string | null;
  cleanRoom?: {
    verified: boolean;
    status: string;
    tier: number;
    badgeLabel: string | null;
    verifiedAt: string | null;
    officialMainUse: string | null;
    approvalYear: number | null;
    isViolationChecked?: boolean;
    officetelNotice?: boolean;
    disclaimer?: string;
  };
}

interface ComparePayload {
  comparedCount?: number;
  highlights?: {
    lowestMonthlyPropertyId: number | null;
    largestAreaPropertyId: number | null;
    cleanRoomVerifiedIds?: number[];
  };
  properties?: ComparedProperty[];
}

const CLEAN_ROOM_DISCLAIMER =
  '본 배지는 국토교통부 건축물대장 기준 건축물의 물리적·행정적 정보(용도·면적·층수 등) 일치 여부를 자동 대조한 결과이며, 등기부등본상 소유권·근저당·압류 등 권리관계나 보증금 안전성을 보증하지 않습니다. 계약 전 반드시 최신 등기부등본과 건축물대장을 직접 확인하시기 바랍니다.';

const rootEl = document.getElementById('app')!;
const app = new App({ name: 'sarabang-property-compare', version: '0.3.0' }, {});

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeExternalUrl(raw: string | undefined): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function render(payload: ComparePayload | null): void {
  const properties = payload?.properties ?? [];
  if (properties.length === 0) {
    rootEl.innerHTML = `<div class="empty">비교할 매물 데이터가 없습니다.</div>`;
    return;
  }

  const caps = app.getHostCapabilities();
  const canOpenLink = Boolean(caps?.openLinks);
  const lowestId = payload?.highlights?.lowestMonthlyPropertyId;
  const largestId = payload?.highlights?.largestAreaPropertyId;

  const rows: Array<{ label: string; cells: string[] }> = [
    {
      label: '보증금',
      cells: properties.map((p) => `${p.pricing.depositManwon.toLocaleString()}만원`),
    },
    {
      label: '월세',
      cells: properties.map((p) => `<strong>${p.pricing.monthlyRentManwon.toLocaleString()}만원</strong>`),
    },
    {
      label: '관리비',
      cells: properties.map((p) =>
        p.pricing.maintenanceFeeKrw > 0 ? `${p.pricing.maintenanceFeeKrw.toLocaleString()}원` : '없음',
      ),
    },
    {
      label: '예상 월 총비용',
      cells: properties.map((p) => {
        const badge = p.propertyId === lowestId ? ' <span class="tag-best">최저가</span>' : '';
        return `<strong>${Math.round(p.estimatedMonthlyTotalKrw / 10000).toLocaleString()}만원</strong>${badge}`;
      }),
    },
    {
      label: '전용면적',
      cells: properties.map((p) => {
        const badge = p.propertyId === largestId ? ' <span class="tag-best">최대 면적</span>' : '';
        return p.specs.exclusiveAreaSqm
          ? `${p.specs.exclusiveAreaSqm}㎡ (${p.specs.exclusiveAreaPyeong ?? '-'}평)${badge}`
          : '-';
      }),
    },
    {
      label: '건물 / 구조 / 층수',
      cells: properties.map(
        (p) => `${esc(p.buildingTypeLabel)} · ${esc(p.roomTypeLabel)} · ${esc(p.specs.floor ?? '-')}`,
      ),
    },
    {
      label: '방향 / 주차',
      cells: properties.map(
        (p) =>
          `${esc(p.specs.directionLabel ?? '-')} / ${
            p.specs.parkingAvailable === true ? '주차 가능' : p.specs.parkingAvailable === false ? '주차 불가' : '-'
          }`,
      ),
    },
    {
      label: '1박 살아보기',
      cells: properties.map((p) =>
        p.trialStay.available
          ? `가능${p.trialStay.dailyRateKrw ? ` (${p.trialStay.dailyRateKrw.toLocaleString()}원/박)` : ''}`
          : '미지원',
      ),
    },
    {
      label: '입주 가능일',
      cells: properties.map((p) => esc(p.moveInDate ?? '협의')),
    },
    {
      label: '건축물대장 확인(클린룸)',
      cells: properties.map((p) => {
        const cr = p.cleanRoom;
        if (cr?.verified) {
          const label = cr.badgeLabel ?? (cr.tier === 2 ? '클린룸 · 건축 적법성 확인' : '클린룸 · 건축물대장 확인');
          const dateNote = cr.verifiedAt ? `<div class="cell-note">조회 기준: ${esc(cr.verifiedAt)}</div>` : '';
          return `<span class="tag-clean-room">${esc(label)}</span>${dateNote}`;
        }
        if (cr?.status === 'BLOCKED_USE') {
          return `<span class="tag-warn">용도 제한 (근생 등)</span>`;
        }
        if (cr?.status === 'VIOLATION_SUSPECTED') {
          return `<span class="tag-warn">위반 의심</span>`;
        }
        if (cr?.status === 'MISMATCH_REVIEW') {
          return `<span class="tag-muted">검토 필요</span>`;
        }
        if (cr?.status === 'PENDING') {
          return `<span class="tag-muted">확인 중</span>`;
        }
        if (cr?.status === 'EXPIRED') {
          return `<span class="tag-muted">기간 만료</span>`;
        }
        return `<span class="tag-muted">미확인</span>`;
      }),
    },
    {
      label: '공식 용도 · 준공연도',
      cells: properties.map((p) => {
        const cr = p.cleanRoom;
        const parts: string[] = [];
        if (cr?.officialMainUse) parts.push(cr.officialMainUse);
        if (cr?.approvalYear) parts.push(`${cr.approvalYear}년 준공`);
        const base = parts.length > 0 ? esc(parts.join(' · ')) : '-';
        const notice = cr?.officetelNotice
          ? `<div class="cell-note">업무시설(오피스텔) · 주거용/전입신고 별도 확인</div>`
          : '';
        return `${base}${notice}`;
      }),
    },
  ];

  const disclaimerText =
    properties.find((p) => p.cleanRoom?.disclaimer)?.cleanRoom?.disclaimer ?? CLEAN_ROOM_DISCLAIMER;

  rootEl.innerHTML = `
    <div class="header">
      <div class="eyebrow">SARABANG MCP · 매물 스펙 비교표</div>
      <h2 class="title">선택 매물 <span>${properties.length}건</span> 정밀 비교</h2>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>항목</th>
            ${properties
              .map(
                (p) => `
                  <th>
                    <div class="col-title">${esc(p.title)}</div>
                    <div class="col-addr">${esc(p.address)}</div>
                    ${
                      canOpenLink
                        ? `<button class="btn-link" data-url="${esc(p.webUrl)}">웹에서 보기 ↗</button>`
                        : ''
                    }
                  </th>
                `,
              )
              .join('')}
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) => `
                <tr>
                  <td class="row-label">${esc(r.label)}</td>
                  ${r.cells.map((c) => `<td>${c}</td>`).join('')}
                </tr>
              `,
            )
            .join('')}
        </tbody>
      </table>
    </div>
    <div class="disclaimer-banner" role="note">
      <strong>안내 및 면책 고지:</strong> ${esc(disclaimerText)}
    </div>
  `;

  rootEl.querySelectorAll<HTMLButtonElement>('.btn-link').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.url;
      if (isSafeExternalUrl(url)) void app.openLink({ url });
    });
  });
}

app.ontoolinput = () => {
  rootEl.innerHTML = `<div class="empty">선택한 매물 정보를 비교하고 있습니다...</div>`;
};
app.ontoolresult = (result) => {
  render((result.structuredContent ?? null) as ComparePayload | null);
};
app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function init() {
  rootEl.innerHTML = `<div class="empty">비교표를 초기화하고 있습니다...</div>`;
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

void init();
