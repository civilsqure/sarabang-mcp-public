import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

interface PropertySummary {
  propertyId: number;
  title: string;
  address: string;
  webUrl: string;
  buildingTypeLabel: string;
  roomTypeLabel: string;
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
  thumbnailUrl: string | null;
  cleanRoom?: {
    verified: boolean;
    status: string;
    tier: number;
    badgeLabel: string | null;
    shortBadgeLabel?: string | null;
    verifiedAt: string | null;
    officialMainUse: string | null;
    approvalYear: number | null;
    disclaimer?: string;
  };
}

interface SearchPayload {
  totalCount?: number;
  page?: number;
  limit?: number;
  lang?: string;
  items?: PropertySummary[];
}

const FACILITY_LABELS: Record<string, string> = {
  full_option: '풀옵션',
  pet_friendly: '반려동물',
  elevator: '엘리베이터',
  jeonse_loan: '전세대출',
  immediate_move_in: '즉시입주',
  residence_registration: '전입신고',
  balcony_terrace: '테라스',
};

const rootEl = document.getElementById('app')!;
const app = new App({ name: 'sarabang-property-cards', version: '0.3.0' }, {});

let currentPayload: SearchPayload | null = null;
let selectedCompareIds = new Set<number>();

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

function formatKrwManwon(krw: number): string {
  if (!krw) return '없음';
  if (krw >= 10000) return `${Math.round(krw / 10000)}만원`;
  return `${krw.toLocaleString()}원`;
}

function renderLoading(message = '사라방 매물을 불러오는 중입니다...'): void {
  rootEl.innerHTML = `<div class="empty">${esc(message)}</div>`;
}

function render(payload: SearchPayload | null): void {
  currentPayload = payload;
  const items = payload?.items ?? [];

  if (items.length === 0) {
    rootEl.innerHTML = `<div class="empty">조건에 맞는 매물이 없습니다. 다른 지역이나 예산으로 다시 검색해 보세요.</div>`;
    return;
  }

  const caps = app.getHostCapabilities();
  const canOpenLink = Boolean(caps?.openLinks);
  const canCallTool = Boolean(caps?.serverTools);
  const canSendMessage = Boolean(caps?.message);

  const compareBar =
    selectedCompareIds.size >= 2 && canCallTool
      ? `<button class="btn-primary" id="btn-compare">선택한 ${selectedCompareIds.size}개 매물 비교하기</button>`
      : `<span class="hint">카드 2~4개 선택 시 비교 가능</span>`;

  rootEl.innerHTML = `
    <div class="header">
      <div>
        <div class="eyebrow">SARABANG MCP · 1~12개월 맞춤 주거</div>
        <h2 class="title">검색 결과 <span>${payload?.totalCount ?? items.length}건</span></h2>
      </div>
      <div class="header-actions">${compareBar}</div>
    </div>
    <div class="grid">
      ${items
        .map((item) => {
          const isSelected = selectedCompareIds.has(item.propertyId);
          const badges: Array<{ label: string; kind?: 'ledger' }> = [];
          if (item.cleanRoom?.officialMainUse) {
            badges.push({ label: item.cleanRoom.officialMainUse, kind: 'ledger' });
          }
          if (item.cleanRoom?.approvalYear) {
            badges.push({ label: `${item.cleanRoom.approvalYear}년 준공`, kind: 'ledger' });
          }
          if (item.trialStay.available) badges.push({ label: '1박 살아보기' });
          if (item.specs.parkingAvailable) badges.push({ label: '주차 가능' });
          for (const opt of item.facilityOptions.slice(0, 3)) {
            if (FACILITY_LABELS[opt]) badges.push({ label: FACILITY_LABELS[opt] });
          }
          const cleanRoomShortLabel =
            item.cleanRoom?.shortBadgeLabel ??
            (item.cleanRoom?.tier === 2 ? '건축 적법성 확인' : '건축물대장 확인');
          const thumbHtml = item.thumbnailUrl
            ? `<img class="thumb" src="${esc(item.thumbnailUrl)}" alt="${esc(item.title)}" data-property-id="${item.propertyId}" referrerpolicy="no-referrer" loading="lazy" />`
            : `<div class="thumb placeholder">SARABANG #${item.propertyId}</div>`;

          return `
            <article class="card ${isSelected ? 'selected' : ''}" data-id="${item.propertyId}">
              <div class="thumb-wrap">
                ${thumbHtml}
                ${
                  item.trialStay.available || item.cleanRoom?.verified
                    ? `<div class="pill-row">
                        ${item.trialStay.available ? `<span class="pill-trial">살아보기</span>` : ''}
                        ${item.cleanRoom?.verified ? `<span class="pill-clean-room">${esc(cleanRoomShortLabel)}</span>` : ''}
                      </div>`
                    : ''
                }
              </div>
              <div class="body">
                <div class="meta">${esc(item.buildingTypeLabel)} · ${esc(item.roomTypeLabel)}${item.specs.floor ? ` · ${esc(item.specs.floor)}` : ''}</div>
                <h3 class="card-title">${esc(item.title)}</h3>
                <div class="address">${esc(item.address)}</div>
                <div class="price-box">
                  <div class="price-main">${esc(item.contractTypeLabel)} ${item.pricing.depositManwon} / <strong>${item.pricing.monthlyRentManwon}만원</strong></div>
                  <div class="price-sub">관리비 ${formatKrwManwon(item.pricing.maintenanceFeeKrw)}${item.specs.exclusiveAreaPyeong ? ` · 전용 ${item.specs.exclusiveAreaPyeong}평` : ''}</div>
                </div>
                <div class="badges">${badges
                  .map((b) => `<span class="badge${b.kind === 'ledger' ? ' badge-ledger' : ''}">${esc(b.label)}</span>`)
                  .join('')}</div>
                <div class="actions">
                  <button class="btn-secondary btn-select" data-id="${item.propertyId}">
                    ${isSelected ? '✓ 비교 선택됨' : '+ 비교 담기'}
                  </button>
                  ${
                    canOpenLink
                      ? `<button class="btn-primary btn-open" data-url="${esc(item.webUrl)}">웹에서 보기 ↗</button>`
                      : canSendMessage
                        ? `<button class="btn-primary btn-ask" data-id="${item.propertyId}">상세 질문</button>`
                        : ''
                  }
                </div>
              </div>
            </article>
          `;
        })
        .join('')}
    </div>
  `;

  rootEl.querySelectorAll<HTMLImageElement>('img.thumb').forEach((img) => {
    img.addEventListener('error', () => {
      const placeholder = document.createElement('div');
      placeholder.className = 'thumb placeholder';
      placeholder.textContent = `SARABANG #${img.dataset.propertyId ?? ''}`;
      img.replaceWith(placeholder);
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('.btn-select').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      if (selectedCompareIds.has(id)) {
        selectedCompareIds.delete(id);
      } else if (selectedCompareIds.size < 4) {
        selectedCompareIds.add(id);
      }
      render(currentPayload);
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('.btn-open').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.url;
      if (isSafeExternalUrl(url)) void app.openLink({ url });
    });
  });

  rootEl.querySelectorAll<HTMLButtonElement>('.btn-ask').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.id;
      if (id) {
        void app.sendMessage({
          role: 'user',
          content: [{ type: 'text', text: `매물 ID ${id}의 상세 스펙과 주변 인프라를 알려줘.` }],
        });
      }
    });
  });

  const compareBtn = document.getElementById('btn-compare');
  if (compareBtn) {
    compareBtn.addEventListener('click', async () => {
      const ids = Array.from(selectedCompareIds);
      if (canSendMessage) {
        await app.sendMessage({
          role: 'user',
          content: [{ type: 'text', text: `compare_properties 도구로 매물 ${ids.join(', ')}을 비교해줘.` }],
        });
      } else if (canCallTool) {
        await app.callServerTool({
          name: 'compare_properties',
          arguments: { propertyIds: ids, lang: currentPayload?.lang ?? 'ko' },
        });
      }
    });
  }
}

// 반드시 connect() 이전에 핸들러 등록
app.ontoolinput = () => renderLoading('사라방 실시간 매물을 검색하고 있습니다...');
app.ontoolresult = (result) => {
  const data = (result.structuredContent ?? null) as SearchPayload | null;
  render(data);
};
app.onhostcontextchanged = (ctx) => {
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function init() {
  renderLoading();
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
}

void init();
