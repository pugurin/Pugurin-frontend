import type {
  BBox,
  Deal,
  Filters,
  Latest,
  Marker,
  Metrics,
  Property,
} from "../api/types";
export const PROPERTY: Record<Property, string> = {
  apartment: "아파트",
  officetel: "오피스텔",
  villa: "빌라",
  land: "토지",
};
export const DEAL: Record<Deal, string> = {
  sale: "매매",
  jeonse: "전세",
  monthly: "월세",
};
export const DEFAULT_FILTERS: Filters = {
  property_type: "apartment",
  deal_type: "sale",
  period_months: 12,
  exclude_direct: false,
};
export const HOME = {
  lat: 36,
  lng: 128,
  zoom: 6.3,
  bbox: [124, 32, 132, 40] as BBox,
};
export function kakaoZoom(level: number) {
  return Math.max(0, Math.min(22, 18 - level));
}
export function changeProperty(f: Filters, p: Property): Filters {
  const deal_type = p === "land" ? "sale" : f.deal_type;
  return {
    property_type: p,
    deal_type,
    period_months: f.period_months,
    exclude_direct: f.exclude_direct,
    // 갱신 계약 포함은 전세·월세에서만 의미가 있다
    ...(deal_type !== "sale" && f.include_renewals
      ? { include_renewals: true }
      : {}),
  };
}
export function changeDeal(f: Filters, d: Deal): Filters {
  return changeProperty({ ...f, deal_type: d }, f.property_type);
}
export function queryForFilters(f: Filters, bbox?: BBox, zoom?: number) {
  const q = new URLSearchParams();
  Object.entries(f).forEach(([k, v]) => {
    if (v !== undefined) q.set(k, String(v));
  });
  if (bbox) q.set("bbox", bbox.join(","));
  if (zoom !== undefined) q.set("zoom", String(Math.round(zoom)));
  return q;
}
export function formatPrice(v: number | null | undefined) {
  if (v == null) return "정보 없음";
  return v >= 1e8
    ? `${(v / 1e8).toFixed(1).replace(/\.0$/, "")}억`
    : `${Math.round(v / 1e4).toLocaleString("ko-KR")}만`;
}
export const formatMan = (v: number | null | undefined) =>
  v == null ? "—" : Math.round(v / 1e4).toLocaleString("ko-KR");
export const M2_PER_PYEONG = 3.3058;
// 단지 한 평형의 대표 거래가. 백엔드 평당가는 전용면적 기준 중위값이라
// 한 평형 안에서는 중위 평당가 × 전용평수가 곧 거래가 중위값이다. 월세는 중위값을 그대로 쓴다
export function complexPriceSummary(
  m: Metrics | null | undefined,
  deal: Deal,
  exclusiveM2: number | null | undefined,
): string | null {
  if (!m) return null;
  if (deal === "monthly")
    return m.median_deposit == null || m.median_monthly_rent == null
      ? null
      : `${formatPrice(m.median_deposit)} / ${formatPrice(m.median_monthly_rent)}`;
  const perPyeong =
    deal === "sale" ? m.median_price_per_pyeong : m.median_deposit_per_pyeong;
  if (perPyeong == null || !exclusiveM2) return null;
  return formatPrice((perPyeong * exclusiveM2) / M2_PER_PYEONG);
}
// 평형 보증금 중위값(원). 월세는 median_deposit을 그대로 쓰고, 전세는 서버가 평당 값만 주면
// 머리의 "보증금 중위값"과 같은 방식(평당 × 전용평)으로 구해 만 원 단위로 맞춘다
export function medianDeposit(
  m: Metrics | null | undefined,
  exclusiveM2: number | null | undefined,
): number | null {
  if (!m) return null;
  if (m.median_deposit) return m.median_deposit;
  if (!m.median_deposit_per_pyeong || !exclusiveM2) return null;
  const won = (m.median_deposit_per_pyeong * exclusiveM2) / M2_PER_PYEONG;
  return Math.round(won / 10000) * 10000;
}
const one = (v: number) => +v.toFixed(1);
// 면적 표기의 기준. 공급 평형을 알면 "31평형(전용 25.7평)", 모르면 "전용 25.7평".
// ㎡ 단위면 "102㎡형(전용 84.9㎡)". 전용을 모르면 "31평형"만, 둘 다 모르면 null
export function areaLabel(
  a: {
    supplyPyeong?: number | null;
    exclusivePyeong?: number | null;
    exclusiveM2?: number | null;
  },
  unit: "평" | "㎡" = "평",
): string | null {
  const { supplyPyeong: supply, exclusivePyeong: py, exclusiveM2: m2 } = a;
  const type =
    supply == null
      ? null
      : unit === "평"
        ? pyeongType(supply)
        : `${Math.round(supply * M2_PER_PYEONG)}㎡형`;
  const exclusive =
    unit === "평"
      ? (py ?? (m2 == null ? null : one(m2 / M2_PER_PYEONG)))
      : (m2 ?? (py == null ? null : py * M2_PER_PYEONG));
  const ex = exclusive == null ? null : `전용 ${one(exclusive)}${unit}`;
  if (type && ex) return `${type}(${ex})`;
  return type ?? ex;
}
// 거래 한 건의 면적. 토지는 토지 면적, 나머지는 areaLabel
export function formatArea(
  a: Pick<
    Latest,
    "exclusive_area_pyeong" | "supply_area_pyeong" | "land_area_pyeong"
  > & { exclusive_area_m2?: number | null },
  unit: "평" | "㎡" = "평",
) {
  if (a.land_area_pyeong != null)
    return `${unit === "평" ? a.land_area_pyeong : (a.land_area_pyeong * M2_PER_PYEONG).toFixed(1)}${unit}`;
  return (
    areaLabel(
      {
        supplyPyeong: a.supply_area_pyeong,
        exclusivePyeong: a.exclusive_area_pyeong,
        exclusiveM2: a.exclusive_area_m2,
      },
      unit,
    ) ?? "면적 정보 없음"
  );
}
// 공급 평형 표기. 34.0 → "34평형"
export const pyeongType = (supply: number) => `${Math.round(supply)}평형`;
export const priceLabel = (l: Latest) =>
  l.deal_type === "sale"
    ? formatPrice(l.price)
    : l.deal_type === "jeonse"
      ? `전세 ${formatPrice(l.deposit)}`
      : `${formatMan(l.deposit)}/${formatMan(l.monthly_rent)}`;
export const markerId = (m: Marker) =>
  m.kind === "region"
    ? m.region_code
    : m.kind === "complex"
      ? m.complex_id
      : m.transaction_id;
export function markerLabel(m: Marker) {
  if (m.kind !== "region") return priceLabel(m.latest);
  const s = m.summary;
  if (s.median_price_per_pyeong != null)
    return `평당 ${formatPrice(s.median_price_per_pyeong)}`;
  if (s.median_deposit_per_pyeong != null)
    return `평당 보증금 ${formatPrice(s.median_deposit_per_pyeong)}`;
  return `보증금 ${formatMan(s.median_deposit)} · 월 ${formatMan(s.median_monthly_rent)}`;
}
export const inBusan = (lat: number, lng: number) =>
  lat >= 34.85 && lat <= 35.4 && lng >= 128.75 && lng <= 129.35;
export type Draft = {
  period: string;
  priceMin: string;
  priceMax: string;
  depositMin: string;
  depositMax: string;
  rentMin: string;
  rentMax: string;
  areaMin: string;
  areaMax: string;
  exclude: boolean;
  renewals: boolean;
};
export function draftFor(f: Filters): Draft {
  return {
    period: String(f.period_months),
    priceMin: f.price_min == null ? "" : String(f.price_min / 1e8),
    priceMax: f.price_max == null ? "" : String(f.price_max / 1e8),
    depositMin: f.deposit_min == null ? "" : String(f.deposit_min / 1e8),
    depositMax: f.deposit_max == null ? "" : String(f.deposit_max / 1e8),
    rentMin: f.rent_min == null ? "" : String(f.rent_min / 1e4),
    rentMax: f.rent_max == null ? "" : String(f.rent_max / 1e4),
    areaMin: String(
      (f.property_type === "land"
        ? f.land_area_pyeong_min
        : f.exclusive_area_pyeong_min) ?? "",
    ),
    areaMax: String(
      (f.property_type === "land"
        ? f.land_area_pyeong_max
        : f.exclusive_area_pyeong_max) ?? "",
    ),
    exclude: f.exclude_direct,
    renewals: f.include_renewals === true,
  };
}
// 조회 기간: 최근 1~60개월 (API period_months 범위)
export const MAX_PERIOD_MONTHS = 60;
export const PERIOD_OPTIONS = [3, 6, 12, 24, 36, 60];
export const FILTER_PERIOD_OPTIONS = [1, ...PERIOD_OPTIONS];
// 거래 없음 카드의 [기간 늘리기]: 12개월 미만이면 12, 이상이면 두 배(최대 60)
export const nextPeriod = (n: number) =>
  n < 12 ? 12 : Math.min(MAX_PERIOD_MONTHS, n * 2);
// 단지·지역 비교 추이 그래프 기간 (API 명세 기본값 3년)
export const TREND_MONTHS = 36;
export function validateDraft(
  f: Filters,
  d: Draft,
): { filters?: Filters; error?: string } {
  const n = Number(d.period);
  if (!Number.isInteger(n) || n < 1 || n > MAX_PERIOD_MONTHS)
    return { error: `기간은 1~${MAX_PERIOD_MONTHS}개월로 입력해 주세요` };
  const result = changeProperty(f, f.property_type);
  result.period_months = n;
  result.exclude_direct = d.exclude;
  delete result.include_renewals;
  if (result.deal_type !== "sale" && d.renewals) result.include_renewals = true;
  const pairs: [string, string, string, number][] = [];
  if (f.deal_type === "sale")
    pairs.push(["price", d.priceMin, d.priceMax, 1e8]);
  else pairs.push(["deposit", d.depositMin, d.depositMax, 1e8]);
  if (f.deal_type === "monthly")
    pairs.push(["rent", d.rentMin, d.rentMax, 1e4]);
  pairs.push([
    f.property_type === "land" ? "land_area_pyeong" : "exclusive_area_pyeong",
    d.areaMin,
    d.areaMax,
    1,
  ]);
  for (const [key, lo, hi, mul] of pairs) {
    const min = lo.trim() === "" ? undefined : Number(lo);
    const max = hi.trim() === "" ? undefined : Number(hi);
    if (
      [min, max].some((x) => x !== undefined && (!Number.isFinite(x) || x < 0))
    )
      return { error: "0 이상의 숫자를 입력해 주세요" };
    if (min !== undefined && max !== undefined && min > max)
      return { error: "최소값은 최대값보다 작거나 같아야 해요" };
    if (min !== undefined)
      Object.assign(result, {
        [`${key}_min`]: Math.round(min * mul * 10) / 10,
      });
    if (max !== undefined)
      Object.assign(result, {
        [`${key}_max`]: Math.round(max * mul * 10) / 10,
      });
  }
  return { filters: result };
}

// 전국 지도 중 부산 거래 데이터가 있는 부분만 서버에 요청한다.
export function busanQueryBBox(bbox: BBox): BBox | undefined {
  const box: BBox = [
    Math.max(128.75, bbox[0]),
    Math.max(34.85, bbox[1]),
    Math.min(129.35, bbox[2]),
    Math.min(35.4, bbox[3]),
  ];
  return box[0] < box[2] && box[1] < box[3] ? box : undefined;
}

// 거래가 속한 단지 평형. 실거래 신고 면적은 평형 목록과 소수점이 조금씩 달라(110.12 vs 110.45)
// 가장 가까운 평형 하나에 넣는다. 98.48·98.55처럼 붙은 평형도 한 거래가 두 곳에 잡히지 않는다.
// 1㎡ 넘게 떨어지거나 면적을 모르면 어느 평형에도 넣지 않는다
export function nearestArea<A extends { exclusive_area_m2: number }>(
  txM2: number | null | undefined,
  areas: A[],
): A | undefined {
  if (txM2 == null) return undefined;
  let best: A | undefined;
  for (const a of areas) {
    const d = Math.abs(a.exclusive_area_m2 - txM2);
    if (d <= 1 && (!best || d < Math.abs(best.exclusive_area_m2 - txM2)))
      best = a;
  }
  return best;
}
