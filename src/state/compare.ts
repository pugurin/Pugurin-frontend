import type {
  AcademyKind,
  ComplexInterest,
  Leisure,
  LeisureKind,
  Nearby,
  NearbyHospitals,
  Stations,
  Stats,
  Trend,
} from "../api/types";
import { PROPERTY, formatArea, formatPrice, priceLabel } from "./market";

// 관심 단지 비교. 한 화면(휴대폰 폭)에 나란히 놓을 수 있는 만큼만 고른다
export const COMPARE_MIN = 2;
export const COMPARE_MAX = 3;

const M2_PER_PYEONG = 3.3058;

// 고른 목록에서 id를 켜고 끈다. 이미 가득 찼으면 새로 켜지 않는다
export function toggleCompare(picked: string[], id: string): string[] {
  if (picked.includes(id)) return picked.filter((x) => x !== id);
  return picked.length >= COMPARE_MAX ? picked : [...picked, id];
}

// 평형 범위. 공급 평형을 알면 "24~45평형", 모르면 전용 면적 범위
export function areaRange(c: ComplexInterest["complex"], unit: "평" | "㎡") {
  const supply = c.area_types
    .map((a) => a.supply_area_pyeong)
    .filter((v): v is number => v != null);
  const range = (vs: number[], suffix: string) => {
    const lo = Math.round(Math.min(...vs));
    const hi = Math.round(Math.max(...vs));
    return lo === hi ? `${lo}${suffix}` : `${lo}~${hi}${suffix}`;
  };
  if (supply.length)
    return unit === "평"
      ? range(supply, "평형")
      : range(
          supply.map((v) => v * M2_PER_PYEONG),
          "㎡형",
        );
  const exclusive = c.area_types.map((a) =>
    unit === "평" ? a.exclusive_area_pyeong : a.exclusive_area_m2,
  );
  if (exclusive.length) return `전용 ${range(exclusive, unit)}`;
  return null;
}

// 평당가(㎡ 단위면 ㎡당 가격). 백엔드 중위값을 단위만 바꿔 보여 준다
export function perUnitPrice(perPyeong: number, unit: "평" | "㎡") {
  return unit === "평"
    ? `평당 ${formatPrice(perPyeong)}`
    : `㎡당 ${formatPrice(perPyeong / M2_PER_PYEONG)}`;
}

// 단지 하나에 대해 불러온 값. loading: 받는 중, error: 실패, pending: 서버 API가 아직 없음
export type Load<T> =
  | { state: "loading" }
  | { state: "error" }
  | { state: "pending" }
  | { state: "ok"; data: T };
export type CompareData = {
  item: ComplexInterest;
  stats: Load<Stats>;
  nearby: Load<Nearby>;
  stations: Load<Stations>;
  leisure: Load<Leisure>;
};

// 카드 안 한 줄(단지 하나)
export type CardLine = {
  main: string;
  sub?: string;
  // 오른쪽 짧은 값(예: 버스 3곳)
  right?: string;
  // 다른 단지와 같은 값일 때 붙이는 표시(예: ②와 같음)
  badge?: string;
  // 0~1. 시세 막대
  bar?: number;
  missing?: boolean;
};
export type CompareCard = {
  key: string;
  title: string;
  note?: string;
  // 서버 API가 없어 카드 전체가 준비 중
  pending?: string;
  lines: CardLine[];
};

const ORD = ["①", "②", "③"];
// ①과 · ②와 · ③과 (일·삼은 받침이 있고 이는 없다)
const withJosa = (i: number) => `${ORD[i]}${i === 1 ? "와" : "과"}`;

export function distanceLabel(m: number) {
  return m < 1000
    ? `직선 ${Math.round(m)}m`
    : `직선 ${(m / 1000).toFixed(1).replace(/\.0$/, "")}km`;
}

const missing = (main: string): CardLine => ({ main, missing: true });

// 공통 상태 처리. ok일 때만 pick을 부른다
function line<T>(l: Load<T>, pick: (d: T) => CardLine): CardLine {
  if (l.state === "loading") return missing("불러오는 중");
  if (l.state === "error") return missing("불러오지 못했어요");
  if (l.state === "pending") return missing("준비 중");
  return pick(l.data);
}

const allPending = (ls: Load<unknown>[]) =>
  ls.length > 0 && ls.every((l) => l.state === "pending");

const HOSPITAL_COUNT_LABEL: [keyof NearbyHospitals["counts"], string][] = [
  ["hospital", "병원"],
  ["clinic", "의원"],
  ["dental", "치과"],
  ["oriental", "한의원"],
];
const ACADEMY_LABEL: [AcademyKind, string][] = [
  ["tutoring", "보습"],
  ["arts", "예체능"],
  ["language", "어학"],
  ["reading_room", "독서실"],
];
export const LEISURE_LABEL: [LeisureKind, string][] = [
  ["pc_room", "PC방"],
  ["karaoke", "노래방"],
  ["board_game", "보드게임카페"],
  ["escape_room", "방탈출카페"],
  ["billiards", "당구장"],
  ["bowling", "볼링장"],
];
export const radiusLabel = (m: number) =>
  m < 1000 ? `${m}m` : `${(m / 1000).toFixed(1).replace(/\.0$/, "")}km`;

export type LeisureView = {
  radius_m: number;
  // "28곳" 또는 "90곳 이상"(45개를 넘었거나 못 센 업종이 있을 때)
  totalLabel: string;
  // 업종별. value는 "9", "45+"(더 있을 수 있음), "?"(못 셈)
  kinds: { kind: LeisureKind; label: string; count: number | null; value: string }[];
};

// 볼거리 응답을 화면에 보일 모양으로 바꾼다. 아예 못 받았으면 null
export function leisureView(l: Leisure): LeisureView | null {
  if (l.unavailable_reason) return null;
  const capped = new Set(l.capped);
  const kinds = LEISURE_LABEL.map(([kind, label]) => {
    const count = l.counts[kind] ?? null;
    const value =
      count == null ? "?" : `${count}${capped.has(kind) ? "+" : ""}`;
    return { kind, label, count, value };
  });
  const total = kinds.reduce((sum, k) => sum + (k.count ?? 0), 0);
  const more = capped.size > 0 || kinds.some((k) => k.count == null);
  return {
    radius_m: l.radius_m,
    totalLabel: `${total}곳${more ? " 이상" : ""}`,
    kinds,
  };
}

// 비교 화면의 카드들. 값은 서버가 준 그대로 옮기고 순위를 매기지 않는다
export function compareCards(
  data: CompareData[],
  unit: "평" | "㎡",
): CompareCard[] {
  const perPyeong = data.map((d) =>
    d.stats.state === "ok"
      ? (d.stats.data.median_price_per_pyeong ?? null)
      : null,
  );
  const maxPrice = Math.max(
    0,
    ...perPyeong.filter((v): v is number => v != null),
  );

  // 배정 초등학교: 같은 학교면 서로 표시한다
  const assigned = data.map((d) =>
    d.nearby.state === "ok"
      ? d.nearby.data.schools?.assigned_elementary
      : undefined,
  );
  const sameAs = (i: number) => {
    const s = assigned[i];
    if (!s) return undefined;
    const others = assigned
      .map((o, j) => (j !== i && o && o.id === s.id ? j : -1))
      .filter((j) => j >= 0);
    return others.length
      ? `${others
          .slice(0, -1)
          .map((j) => `${ORD[j]}·`)
          .join("")}${withJosa(others.at(-1)!)} 같음`
      : undefined;
  };

  return [
    {
      key: "price",
      title: "매매 시세",
      note: "평당 · 최근 3년 중위값",
      lines: data.map((d, i) =>
        line(d.stats, (st) =>
          st.median_price_per_pyeong == null
            ? missing("거래가 적어 시세 없음")
            : {
                main: perUnitPrice(st.median_price_per_pyeong, unit),
                sub: `매매 ${st.transaction_count.toLocaleString("ko-KR")}건`,
                bar: maxPrice ? perPyeong[i]! / maxPrice : undefined,
              },
        ),
      ),
    },
    {
      key: "basic",
      title: "단지 정보",
      lines: data.map(({ item: { complex: c, latest_sale: tx } }) => {
        const parts = [
          PROPERTY[c.property_type],
          c.build_year == null ? null : `${c.build_year}년`,
          c.household_count == null
            ? null
            : `${c.household_count.toLocaleString("ko-KR")}세대`,
          areaRange(c, unit),
        ].filter(Boolean);
        return {
          main: parts.join(" · "),
          sub: tx
            ? `최근 매매 ${priceLabel(tx)} · ${formatArea(tx, unit)} · ${tx.contract_date.replaceAll("-", ".")}`
            : "최근 매매 없음",
        };
      }),
    },
    {
      key: "school",
      title: "배정 초등학교",
      note: "학구도 기준",
      lines: data.map((d, i) =>
        line(d.nearby, (n) => {
          const s = n.schools?.assigned_elementary;
          if (s === undefined) return missing("학구도 정보가 아직 없어요");
          if (s === null) return missing("통학구역 정보 없음");
          return {
            main: s.name,
            sub: s.distance_m == null ? undefined : distanceLabel(s.distance_m),
            badge: sameAs(i),
          };
        }),
      ),
    },
    {
      key: "transit",
      title: "대중교통",
      note: "지하철 1km · 버스 500m 안",
      pending: allPending(data.map((d) => d.stations))
        ? "가까운 역·정류장 정보는 준비 중이에요"
        : undefined,
      lines: data.map((d) =>
        line(d.stations, (st) => {
          const right =
            st.bus == null ? undefined : `버스 ${st.bus.stops.length}곳`;
          if (st.subway == null)
            return { ...missing("역 정보를 불러오지 못했어요"), right };
          const s = st.subway.stations[0];
          if (!s) return { ...missing("1km 안 지하철역 없음"), right };
          return {
            main: s.name,
            sub: [s.line, distanceLabel(s.distance_m)]
              .filter(Boolean)
              .join(" · "),
            right,
          };
        }),
      ),
    },
    {
      key: "hospital",
      title: "인근 병원",
      lines: data.map((d) =>
        line(d.nearby, (n) => {
          const h = n.hospitals;
          if (!h) return missing("병원 정보가 아직 없어요");
          const counts = HOSPITAL_COUNT_LABEL.map(
            ([k, label]) => `${label} ${h.counts[k] ?? 0}`,
          ).join(" · ");
          const g = h.nearest_general;
          return {
            main: g ? `${g.name}` : "가까운 종합병원 없음",
            missing: !g,
            sub: [
              g && g.distance_m != null
                ? `${g.class_name ?? "종합병원"} · ${distanceLabel(g.distance_m)}`
                : null,
              `${radiusLabel(h.radius_m)} 안 ${counts}`,
            ]
              .filter(Boolean)
              .join("\n"),
          };
        }),
      ),
    },
    {
      key: "academy",
      title: "학원",
      lines: data.map((d) =>
        line(d.nearby, (n) => {
          const a = n.academies;
          if (!a) return missing("학원 정보가 아직 없어요");
          return {
            main: `${radiusLabel(a.radius_m)} 안 ${a.total.toLocaleString("ko-KR")}곳`,
            sub: ACADEMY_LABEL.map(([k, l]) => `${l} ${a.counts[k] ?? 0}`).join(
              " · ",
            ),
          };
        }),
      ),
    },
    {
      key: "leisure",
      title: "인근 볼거리",
      note: "1km 안 개수 · 카카오",
      pending: allPending(data.map((d) => d.leisure))
        ? "놀거리 정보는 준비 중이에요"
        : undefined,
      lines: data.map((d) =>
        line(d.leisure, (l) => {
          const v = leisureView(l);
          if (!v) return missing("불러오지 못했어요");
          return {
            main: `${radiusLabel(v.radius_m)} 안 ${v.totalLabel}`,
            sub: v.kinds.map((k) => `${k.label} ${k.value}`).join(" · "),
          };
        }),
      ),
    },
  ];
}

// 여러 단지의 추이를 같은 달 축에 맞춘다. 달은 오래된 것부터
export function alignTrends(trends: (Trend[] | undefined)[]) {
  const months = [
    ...new Set(trends.flatMap((t) => (t ?? []).map((p) => p.month))),
  ].sort();
  return {
    months,
    series: trends.map((t) =>
      months.map(
        (m) => t?.find((p) => p.month === m)?.median_price_per_pyeong ?? null,
      ),
    ),
  };
}
