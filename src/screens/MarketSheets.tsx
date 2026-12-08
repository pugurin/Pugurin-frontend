import React, { useEffect, useState } from "react";
import { Pressable, View, Platform, useWindowDimensions } from "react-native";
import type { Repository } from "../api/repository";
import type {
  Analysis,
  Auction,
  Complex,
  Filters,
  Meta,
  RegionMarker,
  Sort,
  Stats,
  Transaction,
} from "../api/types";
import { C } from "../theme/tokens";
import {
  DEAL,
  PROPERTY,
  areaLabel,
  complexPriceSummary,
  medianDeposit,
  formatArea,
  formatPrice,
  markerLabel,
  priceLabel,
  nearestArea,
  TREND_MONTHS,
} from "../state/market";
import {
  Btn,
  Chip,
  Help,
  Icon,
  Notice,
  Section,
  StateCard,
  T,
  UnitToggle,
  s,
} from "../components/ui";
import { auctionSub, dday, ddayKey, formatWon } from "../state/auction";
import {
  AVERAGE_MONTHS,
  areaAverage,
  averageLabel,
  monthsAgo,
  recentComplexTransactions,
} from "../state/areaAverage";
import { areaOf } from "./AuctionContent";
import { StarButton } from "../components/StarButton";
import { LoadingTip } from "../components/LoadingTip";
import { Chart } from "../components/Chart";
import { TrendCard } from "../components/TrendCard";
import { TransactionRow } from "../components/TransactionRow";
import type { SheetStage } from "../components/Sheet";
import { HAS_KAKAO } from "../map/kakaoRuntime";
import { RoadviewModal } from "../roadview/RoadviewModal";
import { NearbySchoolsSection } from "./NearbySchools";
import { CommuteSection } from "./Commute";
import { LoanCalculator } from "../components/LoanCalculator";
import { HomeCalc, type HomeBase, type RentBase } from "../components/HomeCalc";
import { latestSale } from "../state/loan";

// 대출 계산기 기본 매매가를 찾는 기간. 지도 기간 필터와 따로 둔다
const SALE_PERIOD_MONTHS = 60;
// 단지 상세에서 거래 이력을 처음 펼쳐 두는 건수. 나머지는 더보기로 연다
export const TX_PREVIEW = 4;
// 서버가 평형 필터를 받지 않아 고른 평형 거래가 모자라면 다음 쪽을 이어 불러온다. 그 한도(쪽)
const AREA_AUTOLOAD_PAGES = 5;
// 단지 거래 이력 한 쪽 크기(서버 최대). 20건씩 받으면 가격순에서 큰 평형이 뒤로 밀려
// 자동 불러오기 한도 안에 한 건도 안 잡혔다(422건 단지의 41평형)
const COMPLEX_TX_PAGE_SIZE = 100;
export function RegionContent({
  marker,
  filters,
  repo,
  onList,
  onComplex,
  onHelp,
  date,
  unit,
  onUnit,
}: {
  marker: RegionMarker;
  filters: Filters;
  repo: Repository;
  onList: () => void;
  onComplex: (id: string) => void;
  onHelp: (name: string) => void;
  date?: string;
  unit: "평" | "㎡";
  onUnit?: (u: "평" | "㎡") => void;
}) {
  const { width } = useWindowDimensions();
  const twoColumns = Platform.OS === "web" && width >= 768 && width < 1024;
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsMessage, setStatsMessage] = useState<string | null>(null);
  const [items, setItems] = useState<Transaction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const a = new AbortController();
    setLoading(true);
    setStats(null);
    setItems([]);
    setError(null);
    setStatsMessage(null);
    Promise.allSettled([
      repo.stats(filters, marker.region_code, "region", a.signal),
      repo.transactions(filters, { region: marker.region_code }, a.signal),
    ]).then(([st, tx]) => {
      if (a.signal.aborted) return;
      if (st.status === "fulfilled") setStats(st.value.data);
      if (tx.status === "fulfilled") setItems(tx.value.data.slice(0, 4));
      if (st.status === "rejected") setStatsMessage(st.reason.message);
      if (tx.status === "rejected") setError(tx.reason.message);
      setLoading(false);
    });
    return () => a.abort();
  }, [repo, filters, marker.region_code, retry]);
  return (
    <>
      <View style={s.between}>
        <T size={22} bold style={{ flex: 1 }}>
          {marker.name}
        </T>
        {onUnit && <UnitToggle unit={unit} onUnit={onUnit} />}
      </View>
      <T size={14} color={C.muted}>
        {PROPERTY[filters.property_type]} · {DEAL[filters.deal_type]} · 최근{" "}
        {filters.period_months}개월
      </T>
      <View style={[s.row, { marginTop: 16 }]}>
        <View style={[s.card, { flex: 1, gap: 6 }]}>
          <View style={s.row}>
            <T size={14} color={C.muted}>
              {filters.deal_type === "monthly"
                ? "보증금 · 월세"
                : "평당가 중위값"}
            </T>
            <Help onPress={() => onHelp("중위값")} />
          </View>
          <T bold size={21}>
            {markerLabel(
              stats ? { ...marker, summary: stats } : marker,
            ).replace("평당 ", "")}
          </T>
          <T size={12} color={C.light}>
            {filters.property_type === "land"
              ? "토지면적 기준"
              : "전용면적 기준"}
          </T>
        </View>
        <View style={[s.card, { flex: 0.7, gap: 6 }]}>
          <T size={14} color={C.muted}>
            거래 건수
          </T>
          <T size={24} bold>
            {(
              stats?.transaction_count ?? marker.transaction_count
            ).toLocaleString()}
            건
          </T>
        </View>
      </View>
      <View
        style={{
          flexDirection: twoColumns ? "row" : "column",
          gap: twoColumns ? 20 : 0,
        }}
      >
        <View style={{ flex: twoColumns ? 1 : undefined, minWidth: 0 }}>
          <Section
            title={
              filters.deal_type === "monthly"
                ? "월별 월세 (중위값)"
                : "월별 평당가 (중위값)"
            }
          >
            {stats ? (
              <Chart
                trend={stats.trend}
                bar
                metric={
                  filters.deal_type === "sale"
                    ? "median_price_per_pyeong"
                    : filters.deal_type === "jeonse"
                      ? "median_deposit_per_pyeong"
                      : "median_monthly_rent"
                }
              />
            ) : loading ? (
              <StateCard loading />
            ) : (
              <T size={14} color={C.light}>
                {statsMessage ?? "표시할 지역 통계가 없어요"}
              </T>
            )}
          </Section>
        </View>
        <View style={{ flex: twoColumns ? 1 : undefined, minWidth: 0 }}>
          <Section title="최근 거래">
            {items.map((tx) => (
              <TransactionRow
                tx={tx}
                key={tx.id}
                unit={unit}
                name={tx.complex_name ?? tx.address}
                onPress={
                  tx.complex_id ? () => onComplex(tx.complex_id!) : undefined
                }
              />
            ))}
            {error && (
              <StateCard error={error} onRetry={() => setRetry((x) => x + 1)} />
            )}
            <Btn secondary onPress={onList}>
              목록 전체 보기
            </Btn>
          </Section>
        </View>
      </View>
      <View style={[s.card, s.dashed]}>
        <T color={C.light} size={14}>
          ⏸ 주변 중개사 연결은 보류 중이에요
        </T>
      </View>
      <Notice date={date} mode={repo.mode} />
    </>
  );
}
// 기일이 가장 가까운 물건. 날짜가 없는 물건은 뒤로 밀고, 같으면 서버 순서를 지킨다
function nearestAuction(list: Auction[]): Auction {
  // 한국 날짜 기준으로 견준다. 같은 날이면 앞선(서버 순서) 물건을 둔다
  const time = (a: Auction) => ddayKey(a) ?? Infinity;
  return list.reduce((best, a) => (time(a) < time(best) ? a : best));
}
// 단지 시트의 경매 카드. 1건이면 그 물건, 여러 건이면 이 단지로 거른 목록으로 보낸다
function ComplexAuctionCard({
  list,
  unit,
  onPress,
}: {
  list: Auction[];
  unit: "평" | "㎡";
  onPress: () => void;
}) {
  const a = nearestAuction(list);
  const today = new Date();
  const d = dday(a, today);
  const price = `최저가 ${a.min_price == null ? "미정" : formatWon(a.min_price)}`;
  // auctionSub가 D-day를 돌려주면 헤더 "입찰 D-N"과 겹치므로 뺀다
  const sub = auctionSub(a, today);
  const detail = [
    sub === d?.label ? null : sub,
    areaOf(a, unit),
    a.fail_count == null ? null : `유찰 ${a.fail_count}회`,
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        marginTop: 10,
        padding: 12,
        borderWidth: 1,
        borderColor: C.brown,
        borderRadius: 12,
        backgroundColor: C.brownWash,
        gap: 2,
      }}
    >
      <View style={s.between}>
        <T size={15} bold color={C.brownInk}>
          ⚖ 이 단지 경매 {list.length}건
        </T>
        {d && (
          <T size={14} bold color={d.soon ? C.brown : C.muted}>
            입찰 {d.label}
          </T>
        )}
      </View>
      <T size={14} color={C.ink2}>
        {[price, ...detail].join(" · ")}
      </T>
    </Pressable>
  );
}
export function ComplexContent({
  id,
  repo,
  filters,
  stage,
  onStage,
  onHelp,
  notify,
  unit,
  onUnit,
  onAuction,
  onAuctionList,
}: {
  id: string;
  repo: Repository;
  filters: Filters;
  stage: SheetStage;
  onStage: (s: SheetStage) => void;
  onHelp: (name: string) => void;
  notify: (s: string) => void;
  unit: "평" | "㎡";
  onUnit?: (u: "평" | "㎡") => void;
  onAuction?: (id: string) => void;
  onAuctionList?: (complexId: string, name: string) => void;
}) {
  const { width } = useWindowDimensions();
  const twoColumns = Platform.OS === "web" && width >= 768 && width < 1024;
  const [auctions, setAuctions] = useState<Auction[]>([]);
  const [complex, setComplex] = useState<Complex | null>(null);
  const [items, setItems] = useState<Transaction[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [comparison, setComparison] = useState<Stats | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisRetry, setAnalysisRetry] = useState(0);
  const [meta, setMeta] = useState<Meta>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statsError, setStatsError] = useState(false);
  const [sort, setSort] = useState<Sort>("contract_date_desc");
  // 해제(이상) 거래는 숨기지 않고 처음부터 함께 보여준다. 줄에는 가운데 줄과 "해제" 표시가 붙는다
  const [cancelled, setCancelled] = useState(true);
  const [area, setArea] = useState<number | undefined>();
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [roadview, setRoadview] = useState(false);
  const [allTx, setAllTx] = useState(false);
  // 지금 items가 어떤 요청(단지·필터·정렬·해제·쪽)으로 받은 것인지. 조건을 바꾼 직후 옛 거래를 보고
  // 다음 쪽을 불러와 옛 목록 뒤에 붙이지 않도록 자동 불러오기에서 견준다
  const [loadedFor, setLoadedFor] = useState<unknown[]>([]);
  // 단지·정렬·해제 포함·평형을 바꾸면 다시 4건만 보여준다
  useEffect(() => setAllTx(false), [id, sort, cancelled, filters, area]);
  useEffect(() => {
    const a = new AbortController();
    setLoading(true);
    setError(null);
    Promise.all([
      repo.complex(id, a.signal),
      repo.transactions(
        filters,
        {
          complexId: id,
          sort,
          cancelled,
          page,
          pageSize: COMPLEX_TX_PAGE_SIZE,
        },
        a.signal,
      ),
    ])
      .then(([c, t]) => {
        if (a.signal.aborted) return;
        setComplex(c.data);
        setItems((v) => (page === 1 ? t.data : [...v, ...t.data]));
        setMeta(t.meta);
        setLoadedFor([id, filters, sort, cancelled, page]);
      })
      .catch((e) => {
        if (!a.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!a.signal.aborted) setLoading(false);
      });
    return () => a.abort();
  }, [id, repo, filters, sort, cancelled, page, retry]);
  // 거래 이력은 고른 평형만 보여준다. 단지 거래이력 API에 면적 조건이 없어 받은 거래를 여기서 거르고,
  // 서버가 정한 정렬 순서는 그대로 둔다
  const areaM2 =
    complex?.area_types.find((v) => v.exclusive_area_m2 === area)
      ?.exclusive_area_m2 ?? complex?.area_types[0]?.exclusive_area_m2;
  const areaItems =
    areaM2 == null
      ? items
      : items.filter(
          (t) =>
            nearestArea(t.exclusive_area_m2, complex?.area_types ?? [])
              ?.exclusive_area_m2 === areaM2,
        );
  const totalPages = meta?.total_pages ?? 1;
  useEffect(() => {
    if (
      !loading &&
      [id, filters, sort, cancelled, page].every(
        (v, i) => v === loadedFor[i],
      ) &&
      !error &&
      areaItems.length < TX_PREVIEW &&
      page < totalPages &&
      page < AREA_AUTOLOAD_PAGES
    )
      setPage((v) => v + 1);
  }, [
    loading,
    error,
    areaItems.length,
    page,
    totalPages,
    loadedFor,
    id,
    filters,
    sort,
    cancelled,
  ]);
  useEffect(() => {
    const a = new AbortController();
    setStats(null);
    setAnalysis(null);
    setAnalysisError(null);
    setStatsError(false);
    if (complex?.id === id)
      repo
        .stats(
          { ...filters, property_type: complex.property_type },
          id,
          "complex",
          a.signal,
        )
        .then((r) => {
          if (!a.signal.aborted) setStats(r.data);
        })
        .catch(() => {
          if (!a.signal.aborted) setStatsError(true);
        });
    repo
      .analysis(id, a.signal, filters)
      .then((r) => {
        if (!a.signal.aborted) setAnalysis(r.data);
      })
      .catch((e) => {
        if (!a.signal.aborted) setAnalysisError(e.message);
      });
    return () => a.abort();
  }, [
    id,
    complex?.id,
    complex?.property_type,
    repo,
    filters,
    retry,
    analysisRetry,
  ]);
  // 고른 평형의 최근 1년 평균가용 거래. 지도 필터의 거래 유형을 따른다. 실패하면 줄을 숨긴다
  const [recent, setRecent] = useState<Transaction[] | null>(null);
  const [since] = useState(() => monthsAgo(AVERAGE_MONTHS));
  useEffect(() => {
    setRecent(null);
    const abort = new AbortController();
    recentComplexTransactions(repo, filters, id, since, abort.signal)
      .then((list) => {
        if (!abort.signal.aborted) setRecent(list);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [id, repo, filters, since]);
  // 대출 계산기 기본 매매가용 매매 거래. 지도 필터(전세·월세, 해제 포함 등)와 상관없이
  // 이 단지의 최근 매매를 따로 불러온다. 실패하면 사용자가 매매가를 직접 넣는다
  const [sales, setSales] = useState<Transaction[]>([]);
  useEffect(() => {
    setSales([]);
    // 월세로 볼 때는 대출 계산기가 없어 매매 거래가 필요 없다
    if (stage !== "full" || filters.deal_type === "monthly") return;
    const abort = new AbortController();
    repo
      .transactions(
        {
          property_type: filters.property_type,
          deal_type: "sale",
          period_months: SALE_PERIOD_MONTHS,
          exclude_direct: false,
        },
        { complexId: id, sort: "contract_date_desc", cancelled: false },
        abort.signal,
      )
      .then((r) => {
        if (!abort.signal.aborted) setSales(r.data);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [id, repo, filters.property_type, filters.deal_type, stage]);
  // 이 단지의 진행 중 경매. 오류는 카드만 숨기고 단지 시트는 막지 않는다
  useEffect(() => {
    setAuctions([]);
    const abort = new AbortController();
    repo
      .auctions({ complexId: id }, abort.signal)
      .then((r) => {
        if (!abort.signal.aborted) setAuctions(r.data);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [id, repo]);
  useEffect(() => {
    setComparison(null);
    if (!complex) return;
    const abort = new AbortController();
    repo
      .stats(
        {
          ...filters,
          property_type: complex.property_type,
          period_months: TREND_MONTHS,
        },
        complex.region_code,
        "region",
        abort.signal,
      )
      .then((r) => {
        if (!abort.signal.aborted) setComparison(r.data);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [complex?.region_code, complex?.property_type, repo, filters, retry]);
  if (!complex || error)
    return (
      <>
        <StateCard
          loading={loading}
          error={error}
          onRetry={() => setRetry((x) => x + 1)}
        />
        <LoadingTip loading={loading} error={!!error} context="complex" />
      </>
    );
  // 머리의 "최근 거래"는 해제되지 않은 거래만 쓴다. 해제 거래는 목록에서만 해제 표시와 함께 보여준다
  const tx = items.find((t) => !t.is_cancelled);
  // 면적 칩은 전용면적이 작은 평형부터 놓는다. 서버 순서가 바뀌어도 칩 순서가 흔들리지 않게 한다
  const areaTypes = [...complex.area_types].sort(
    (x, y) => x.exclusive_area_m2 - y.exclusive_area_m2,
  );
  const a = areaTypes.find((a) => a.exclusive_area_m2 === area) ?? areaTypes[0];
  const areaStats = stats?.area_types?.find(
    (v) => v.exclusive_area_m2 === a?.exclusive_area_m2,
  );
  const selectedStats = stats?.area_types?.length ? areaStats : stats;
  // 평형별 통계가 있을 때만 그 평형 전용면적으로 거래가를 환산할 수 있다
  const priceSummary = areaStats
    ? complexPriceSummary(areaStats, filters.deal_type, a?.exclusive_area_m2)
    : null;
  // 월세 부담의 기본 월세. 평형 월세 중위값이 없으면 최근 1년 평균 월세를 쓴다
  const rentBase = (): RentBase => {
    const median = selectedStats?.median_monthly_rent;
    if (median)
      return {
        rent: median,
        label: `이 평형 최근 ${TREND_MONTHS / 12}년 월세 중위값`,
      };
    const avg =
      a && recent
        ? areaAverage(recent, a.exclusive_area_m2, since)?.monthly_rent
        : null;
    return avg ? { rent: avg, label: "이 평형 최근 1년 평균 월세" } : null;
  };
  // "내 집 계산"에 미리 넣을 이 단지 값. 월세 부담은 월세로 볼 때만, 보증금은 지금 보는 거래의 중위값
  const yearsLabel = `이 평형 최근 ${TREND_MONTHS / 12}년`;
  const homeBase = (): HomeBase => {
    const deal = filters.deal_type;
    const median = medianDeposit(selectedStats, a?.exclusive_area_m2);
    const pick = (st: typeof stats) =>
      (st?.area_types?.length
        ? st.area_types.find(
            (v) => v.exclusive_area_m2 === a?.exclusive_area_m2,
          )
        : st) ?? null;
    // 월세 매물은 월세 부담 · 보증금 모으기 두 칸만. 전세와 비교하는 칸은 전세 매물에서만
    if (deal === "monthly")
      return {
        rent: rentBase(),
        deposit: median
          ? { amount: median, label: `${yearsLabel} 월세 보증금 중위값` }
          : null,
        tabs: ["rent", "save"],
      };
    return {
      rent: null,
      jeonse: median
        ? { deposit: median, label: `${yearsLabel} 전세 보증금 중위값` }
        : null,
      tabs: ["jeonse", "compare", "save"],
      deposit: median
        ? {
            amount: median,
            label: `${yearsLabel} 전세 보증금 중위값`,
          }
        : null,
      // 통계가 늦게 오면 다시 부르도록 키에 넣는다
      compareKey: `${id}|${a?.exclusive_area_m2}|${deal}|${selectedStats ? 1 : 0}`,
      // 전세 vs 월세에는 반대 거래 통계도 필요해서 펼칠 때 한 번 더 부른다
      loadCompare: async () => {
        const other = deal === "jeonse" ? "monthly" : "jeonse";
        const r = await repo.stats(
          {
            ...filters,
            deal_type: other,
            property_type: complex.property_type,
          },
          id,
          "complex",
        );
        const o = pick(r.data);
        const j = deal === "jeonse" ? selectedStats : o;
        const m = deal === "jeonse" ? o : selectedStats;
        const v = {
          jeonse: medianDeposit(j, a?.exclusive_area_m2),
          deposit: medianDeposit(m, a?.exclusive_area_m2),
          rent: m?.median_monthly_rent ?? null,
        };
        return v.jeonse || v.rent
          ? { ...v, label: `${yearsLabel} 전세·월세 중위값` }
          : null;
      },
    };
  };
  const metric =
    filters.deal_type === "sale"
      ? "median_price_per_pyeong"
      : filters.deal_type === "jeonse"
        ? "median_deposit_per_pyeong"
        : "median_monthly_rent";
  const auctionCard = auctions.length > 0 && (
    <ComplexAuctionCard
      list={auctions}
      unit={unit}
      onPress={() =>
        auctions.length === 1
          ? onAuction?.(auctions[0].id)
          : onAuctionList?.(complex.id, complex.name)
      }
    />
  );
  return (
    <>
      <View style={s.between}>
        <T size={stage === "full" ? 24 : 21} bold style={{ flex: 1 }}>
          {complex.name}
        </T>
        {onUnit && <UnitToggle unit={unit} onUnit={onUnit} />}
        <StarButton kind="complex" id={complex.id} name={complex.name} />
      </View>
      <View style={[s.row, { gap: 8 }]}>
        <T size={14} color={C.muted} style={{ flex: 1 }}>
          {PROPERTY[complex.property_type]} ·{" "}
          {complex.address.replace("부산광역시 ", "")}
        </T>
        {HAS_KAKAO && (
          <Btn small secondary icon="pin" onPress={() => setRoadview(true)}>
            로드뷰
          </Btn>
        )}
      </View>
      <RoadviewModal
        visible={roadview}
        title={complex.name}
        lat={complex.lat}
        lng={complex.lng}
        onClose={() => setRoadview(false)}
      />
      {stage === "peek" ? (
        <>
          <T size={28} bold style={{ marginTop: 12 }}>
            {tx ? priceLabel(tx) : "최근 거래 정보 없음"}
          </T>
          {tx && (
            <T>
              {formatArea(
                {
                  ...tx,
                  supply_area_pyeong: nearestArea(
                    tx.exclusive_area_m2,
                    complex.area_types,
                  )?.supply_area_pyeong,
                },
                unit,
              )}{" "}
              · {tx.floor ?? "—"}층 · {tx.contract_date.replaceAll("-", ".")}{" "}
              계약
            </T>
          )}
          {auctionCard}
          <Pressable
            accessibilityRole="button"
            onPress={() => onStage("half")}
            style={{ paddingVertical: 12 }}
          >
            <T size={14} color={C.light}>
              위로 올리면 단지 정보를 더 볼 수 있어요 ⌃
            </T>
          </Pressable>
        </>
      ) : (
        <>
          {auctionCard}
          {/* 세대수는 공공데이터에 없어 실데이터에서 항상 null, 준공연도도 비어 올 수 있다 → 있는 것만 */}
          {(complex.build_year || complex.household_count) && (
            <T size={14} color={C.muted} style={{ marginVertical: 8 }}>
              {[
                complex.build_year && `${complex.build_year}년 준공`,
                complex.household_count &&
                  `${complex.household_count.toLocaleString()}세대`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </T>
          )}
          <View style={[s.box, { gap: 8 }]}>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {areaTypes.map((ar) => (
                <Chip
                  key={ar.exclusive_area_m2}
                  selected={a?.exclusive_area_m2 === ar.exclusive_area_m2}
                  onPress={() => {
                    setArea(ar.exclusive_area_m2);
                    setPage(1);
                  }}
                >
                  {areaLabel(
                    {
                      supplyPyeong: ar.supply_area_pyeong,
                      exclusivePyeong: ar.exclusive_area_pyeong,
                      exclusiveM2: ar.exclusive_area_m2,
                    },
                    unit,
                  )}
                </Chip>
              ))}
            </View>
            <T size={13} color={C.muted}>
              {a
                ? `${areaLabel(
                    {
                      supplyPyeong: a.supply_area_pyeong,
                      exclusivePyeong: a.exclusive_area_pyeong,
                      exclusiveM2: a.exclusive_area_m2,
                    },
                    unit,
                  )} 기준`
                : "평형 정보 없음"}
            </T>
            {a && recent && (
              <T size={15} bold>
                {(() => {
                  const avg = areaAverage(recent, a.exclusive_area_m2, since);
                  return avg
                    ? `최근 1년 ${averageLabel(filters.deal_type, avg)}`
                    : "최근 1년 이 평형 거래 없음";
                })()}
              </T>
            )}
          </View>
          <Section
            boxed
            title={
              filters.deal_type === "monthly" ? "월세 추이" : "평당가 추이"
            }
            right={<Help onPress={() => onHelp("평당가")} />}
          >
            {priceSummary && (
              <View style={{ gap: 2 }}>
                <View style={s.row}>
                  <T size={14} color={C.muted}>
                    {filters.deal_type === "monthly"
                      ? "보증금 · 월세 중위값"
                      : filters.deal_type === "jeonse"
                        ? "보증금 중위값"
                        : "거래가 중위값"}
                  </T>
                  <Help onPress={() => onHelp("중위값")} />
                </View>
                <T bold size={24}>
                  {priceSummary}
                </T>
                <T size={12} color={C.muted}>
                  선택한 평형 · 최근 {TREND_MONTHS / 12}년 · 거래{" "}
                  {(selectedStats?.transaction_count ?? 0).toLocaleString()}건
                </T>
              </View>
            )}
            {stats ? (
              <TrendCard
                trend={selectedStats?.trend ?? []}
                comparison={comparison?.trend}
                metric={metric}
              />
            ) : (
              <T size={14} color={C.muted}>
                {statsError
                  ? "시세 통계를 불러오지 못했어요"
                  : "시세 추이를 불러오는 중…"}
              </T>
            )}
          </Section>
          {filters.deal_type !== "sale" && (
            // 월세·전세로 볼 때는 시세 추이 밑에 "내 집 계산"을 접어 둔다
            <HomeCalc base={homeBase()} />
          )}
          {analysis?.comparison?.summary && (
            <T size={14} color={C.muted}>
              전체 평형 기준 · {analysis.comparison.summary}
            </T>
          )}
          {stage === "half" ? (
            <Btn onPress={() => onStage("full")}>자세히 보기</Btn>
          ) : (
            <View
              style={{
                flexDirection: twoColumns ? "row" : "column",
                gap: twoColumns ? 20 : 0,
              }}
            >
              <View style={{ flex: twoColumns ? 1 : undefined, minWidth: 0 }}>
                <Section boxed title="거래 이력">
                  <View style={[s.row, { flexWrap: "wrap" }]}>
                    {(
                      [
                        ["contract_date_desc", "최신순"],
                        ["price_asc", "가격 낮은순"],
                        ["price_desc", "가격 높은순"],
                      ] as const
                    ).map(([k, n]) => (
                      <Chip
                        key={k}
                        selected={sort === k}
                        onPress={() => {
                          setSort(k);
                          setPage(1);
                        }}
                      >
                        {n}
                      </Chip>
                    ))}
                  </View>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: cancelled }}
                    // react-native-web은 accessibilityState만으로 aria-checked를 내보내지 않는다
                    aria-checked={cancelled}
                    onPress={() => {
                      setCancelled((v) => !v);
                      setPage(1);
                    }}
                    style={[s.row, { paddingVertical: 6 }]}
                  >
                    <Icon name={cancelled ? "check" : "plus"} size={18} />
                    <T size={14}>해제 거래 포함</T>
                  </Pressable>
                  {(allTx ? areaItems : areaItems.slice(0, TX_PREVIEW)).map(
                    (t) => (
                      <TransactionRow
                        key={t.id}
                        tx={{
                          ...t,
                          supply_area_pyeong: nearestArea(
                            t.exclusive_area_m2,
                            complex.area_types,
                          )?.supply_area_pyeong,
                        }}
                        unit={unit}
                      />
                    ),
                  )}
                  {loading && <StateCard loading />}
                  {!loading && !areaItems.length && page >= totalPages && (
                    <StateCard empty="이 평형의 거래가 없어요" />
                  )}
                  {!allTx && areaItems.length > TX_PREVIEW ? (
                    <Btn secondary onPress={() => setAllTx(true)}>
                      더보기
                    </Btn>
                  ) : (
                    page < (meta?.total_pages ?? 1) && (
                      <Btn
                        secondary
                        disabled={loading}
                        onPress={() => {
                          setLoading(true);
                          setPage((v) => v + 1);
                        }}
                      >
                        거래 더 보기
                      </Btn>
                    )
                  )}
                </Section>
                <CommuteSection
                  repo={repo}
                  complexId={complex.id}
                  home={{
                    name: complex.name,
                    address: complex.address,
                    lat: complex.lat,
                    lng: complex.lng,
                  }}
                />
                <NearbySchoolsSection complexId={complex.id} repo={repo} />
              </View>
              <View style={{ flex: twoColumns ? 1 : undefined, minWidth: 0 }}>
                <Section
                  boxed
                  title="용도지역 요약"
                  right={<Help onPress={() => onHelp("용도지역")} />}
                >
                  {analysisError ? (
                    <StateCard
                      error={analysisError}
                      onRetry={() => setAnalysisRetry((x) => x + 1)}
                    />
                  ) : analysis?.zonings?.length ? (
                    analysis.zonings.map((zone, i) => (
                      <View
                        key={`${zone.zone_type}-${i}`}
                        style={[
                          s.card,
                          {
                            backgroundColor: C.landWash,
                            borderWidth: 1,
                            borderColor: C.land,
                            gap: 8,
                          },
                        ]}
                      >
                        <T bold color={C.land}>
                          {zone.zone_type}
                        </T>
                        <T size={14}>
                          {zone.inclusion}
                          {zone.area_ratio != null
                            ? ` · ${(zone.area_ratio * 100).toFixed(0)}%`
                            : ""}
                        </T>
                        <T>
                          건폐율{" "}
                          {zone.max_building_coverage_ratio == null
                            ? "정보 없음"
                            : `${zone.max_building_coverage_ratio}%`}{" "}
                          · 용적률{" "}
                          {zone.max_floor_area_ratio == null
                            ? "정보 없음"
                            : `${zone.max_floor_area_ratio}%`}
                        </T>
                      </View>
                    ))
                  ) : (
                    <T size={14} color={C.muted}>
                      필지 정보를 확보한 뒤 용도지역을 보여드릴 수 있어요.
                    </T>
                  )}
                  {analysis?.disclaimer && (
                    <T size={12} color={C.muted}>
                      {analysis.disclaimer}
                    </T>
                  )}
                </Section>
              </View>
            </View>
          )}
          {stage === "full" && filters.deal_type !== "monthly" && (
            <LoanCalculator sale={latestSale(sales, a?.exclusive_area_m2)} />
          )}
          <Pressable
            onPress={() => notify("중개사 연결은 보류 중이에요")}
            accessibilityRole="button"
            style={[s.card, s.dashed, { marginTop: 16 }]}
          >
            <T size={15} color={C.light}>
              ⏸ 주변 중개사 연결 · 보류
            </T>
          </Pressable>
          <Notice date={meta?.data_as_of} mode={meta?.data_mode ?? repo.mode} />
        </>
      )}
    </>
  );
}
