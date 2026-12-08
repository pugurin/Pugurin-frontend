import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Svg, { Circle, Line, Path, Polygon, Rect, Text } from "react-native-svg";
import type { Repository } from "../api/repository";
import type { ComplexInterest, Stats } from "../api/types";
import type { Envelope } from "../api/types";
import { SwipeDeck } from "../components/SwipeDeck";
import { Header, T, s } from "../components/ui";
import {
  alignTrends,
  compareCards,
  leisureView,
  radiusLabel,
  type CardLine,
  type CompareData,
  type Load,
} from "../state/compare";
import type { Leisure } from "../api/types";
import { DEFAULT_FILTERS, formatPrice } from "../state/market";
import { C, COMPARE_COLORS } from "../theme/tokens";

// 단지마다 색과 선 모양·점 모양을 함께 다르게 한다. 색으로 한눈에 갈리고, 색이 안 보여도 모양으로 갈린다
export const tintOf = (i: number) => COMPARE_COLORS[i] ?? C.ink;
const SERIES = [
  { dash: undefined, mark: "circle" },
  { dash: "6 4", mark: "square" },
  { dash: "2 3", mark: "triangle" },
] as const;

function Mark({
  kind,
  cx,
  cy,
  r = 3,
  fill = C.ink,
}: {
  kind: (typeof SERIES)[number]["mark"];
  cx: number;
  cy: number;
  r?: number;
  fill?: string;
}) {
  if (kind === "square")
    return (
      <Rect x={cx - r} y={cy - r} width={r * 2} height={r * 2} fill={fill} />
    );
  if (kind === "triangle")
    return (
      <Polygon
        points={`${cx},${cy - r - 0.5} ${cx - r - 0.5},${cy + r} ${cx + r + 0.5},${cy + r}`}
        fill={fill}
      />
    );
  return <Circle cx={cx} cy={cy} r={r} fill={fill} />;
}

function Swatch({ i }: { i: number }) {
  const { dash, mark } = SERIES[i];
  return (
    <Svg width={30} height={12}>
      <Line
        x1={1}
        x2={29}
        y1={6}
        y2={6}
        stroke={tintOf(i)}
        strokeWidth={2}
        strokeDasharray={dash}
      />
      <Mark kind={mark} cx={15} cy={6} fill={tintOf(i)} />
    </Svg>
  );
}

// 단지들의 월별 평당가 중위값을 한 그래프에 겹친다. 거래 3건 미만인 달은 백엔드가 비워 주므로 선이 끊긴다
function CompareChart({
  names,
  stats,
}: {
  names: string[];
  stats: (Stats | null | undefined)[];
}) {
  const { months, series } = alignTrends(stats.map((st) => st?.trend));
  const values = series.flat().filter((v): v is number => v != null);
  if (!values.length)
    return <T color={C.muted}>그래프로 볼 거래가 아직 없어요</T>;
  const min = Math.min(...values) * 0.93;
  const max = Math.max(...values) * 1.04;
  const x = (i: number) => 12 + (i * 296) / Math.max(1, months.length - 1);
  const y = (v: number) => 118 - ((v - min) / Math.max(1, max - min)) * 95;
  const valueAt = (py: number) =>
    min + ((118 - py) / 95) * Math.max(1, max - min);
  const path = (vs: (number | null)[]) => {
    let d = "",
      pen = false;
    vs.forEach((v, i) => {
      if (v == null) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${x(i)},${y(v)} `;
      pen = true;
    });
    return d;
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 14, flexWrap: "wrap" }}>
        {names.map((n, i) => (
          <View key={i} style={s.row}>
            <Swatch i={i} />
            <T size={13} bold color={tintOf(i)} numberOfLines={1}>
              {n}
            </T>
          </View>
        ))}
      </View>
      <T size={12} color={C.muted}>
        ↑ 평당가 (중위값)
      </T>
      <Svg
        viewBox="-40 0 360 140"
        width="100%"
        height={140}
        accessibilityLabel="단지별 월별 평당가 중위값 추이"
      >
        {[25, 65, 105, 125].map((i) => (
          <Line
            key={i}
            x1={8}
            x2={312}
            y1={i}
            y2={i}
            stroke={C.rule}
            strokeWidth={1}
          />
        ))}
        {[25, 65, 105].map((i) => (
          <Text
            key={i}
            x={2}
            y={i + 3.5}
            fontSize={10}
            fill={C.light}
            textAnchor="end"
          >
            {formatPrice(valueAt(i))}
          </Text>
        ))}
        {series.map((vs, si) => (
          <React.Fragment key={si}>
            <Path
              d={path(vs)}
              stroke={tintOf(si)}
              strokeWidth={2}
              strokeDasharray={SERIES[si].dash}
              fill="none"
            />
            {vs.map(
              (v, i) =>
                v != null && (
                  <Mark
                    key={months[i]}
                    kind={SERIES[si].mark}
                    cx={x(i)}
                    cy={y(v)}
                    r={2.5}
                    fill={tintOf(si)}
                  />
                ),
            )}
          </React.Fragment>
        ))}
      </Svg>
      <View style={s.between}>
        <T size={12} color={C.light}>
          {months[0]?.replace("-", ".")}
        </T>
        <T size={12} color={C.muted}>
          거래 월 →
        </T>
        <T size={12} color={C.light}>
          {months.at(-1)?.replace("-", ".")}
        </T>
      </View>
      <T size={12} color={C.muted}>
        매매 평당가 중위값 · 전용 기준 · 거래 3건 미만인 달은 비움
      </T>
    </View>
  );
}

// 단지 번호 표시. ① 원 · ② 네모 · ③ 세모(그래프의 점 모양과 같다). 단지 색으로 채우고 흰 숫자를 얹는다
export function Ord({ i, size = 22 }: { i: number; size?: number }) {
  if (i === 2)
    return (
      <Svg width={size} height={size} viewBox="0 0 22 22">
        <Polygon points="11,1 21,20 1,20" fill={tintOf(i)} />
        <Text
          x={11}
          y={17.5}
          fontSize={10}
          fontWeight="700"
          fill={C.bg}
          textAnchor="middle"
        >
          3
        </Text>
      </Svg>
    );
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: i === 0 ? size / 2 : 5,
        backgroundColor: tintOf(i),
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <T size={12} bold color={C.bg}>
        {i + 1}
      </T>
    </View>
  );
}

function LineRow({ i, l, first }: { i: number; l: CardLine; first: boolean }) {
  return (
    <View
      style={{
        flexDirection: "row",
        gap: 10,
        alignItems: "flex-start",
        paddingVertical: 10,
        borderTopWidth: first ? 0 : 1,
        borderColor: C.rule,
      }}
    >
      <Ord i={i} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <View style={[s.row, { gap: 6, flexWrap: "wrap" }]}>
          <T size={15} bold={!l.missing} color={l.missing ? C.light : C.ink}>
            {l.main}
          </T>
          {l.badge ? (
            <View
              style={{
                backgroundColor: C.bg2,
                borderRadius: 6,
                paddingHorizontal: 6,
                paddingVertical: 1,
              }}
            >
              <T size={12} bold>
                {l.badge}
              </T>
            </View>
          ) : null}
        </View>
        {l.sub ? (
          <T size={13} color={C.muted}>
            {l.sub}
          </T>
        ) : null}
        {l.bar != null ? (
          <View
            style={{
              height: 8,
              borderRadius: 4,
              backgroundColor: C.bg2,
              overflow: "hidden",
              marginTop: 3,
            }}
          >
            <View
              style={{
                width: `${Math.round(l.bar * 100)}%`,
                height: "100%",
                borderRadius: 4,
                backgroundColor: tintOf(i),
              }}
            />
          </View>
        ) : null}
      </View>
      {l.right ? (
        <T size={14} bold>
          {l.right}
        </T>
      ) : null}
    </View>
  );
}

// 볼거리: 단지마다 큰 카드 한 장. 옆으로 넘기거나 아래 버튼으로 바꾼다(비교 시안 C)
function LeisureDeck({
  names,
  loads,
}: {
  names: string[];
  loads: Load<Leisure>[];
}) {
  const views = loads.map((l) => (l.state === "ok" ? leisureView(l.data) : null));
  // 업종별 막대는 비교하는 단지들 중 가장 많은 곳을 꽉 찬 길이로 둔다
  const max = (k: number) =>
    Math.max(1, ...views.map((v) => v?.kinds[k].count ?? 0));
  return (
    <SwipeDeck
      count={names.length}
      label={(i) => names[i]}
      tint={tintOf}
      renderTab={(i, active) => (
        <>
          {/* 선택된 버튼은 바탕이 단지 색이라, 번호 표시가 묻히지 않게 흰 바탕을 깐다 */}
          <View
            style={{
              backgroundColor: active ? C.bg : "transparent",
              borderRadius: 6,
              padding: active ? 2 : 0,
            }}
          >
            <Ord i={i} size={active ? 16 : 18} />
          </View>
          <T size={13} bold color={active ? C.bg : tintOf(i)} numberOfLines={1}>
            {names[i]}
          </T>
        </>
      )}
      renderCard={(i) => {
        const l = loads[i];
        const v = views[i];
        const msg =
          l.state === "loading"
            ? "불러오는 중"
            : l.state === "pending"
              ? "준비 중"
              : !v
                ? "불러오지 못했어요"
                : null;
        return (
          <View
            style={{
              borderWidth: 1.5,
              borderColor: tintOf(i),
              borderRadius: 14,
              backgroundColor: C.surface,
              padding: 14,
              gap: 10,
            }}
          >
            <View style={[s.row, { gap: 8 }]}>
              <Ord i={i} />
              <T
                size={16}
                bold
                color={tintOf(i)}
                numberOfLines={1}
                style={{ flex: 1 }}
              >
                {names[i]}
              </T>
            </View>
            {msg || !v ? (
              <T size={14} color={C.light} style={{ paddingVertical: 16 }}>
                {msg}
              </T>
            ) : (
              <>
                <View>
                  <T size={12} color={C.muted}>
                    {radiusLabel(v.radius_m)} 안 볼거리
                  </T>
                  <T size={24} bold>
                    {v.totalLabel}
                  </T>
                </View>
                <View style={{ gap: 8 }}>
                  {v.kinds.map((k, j) => (
                    <View key={k.kind} style={[s.row, { gap: 10 }]}>
                      <T size={14} style={{ width: 92 }}>
                        {k.label}
                      </T>
                      <View
                        style={{
                          flex: 1,
                          height: 8,
                          borderRadius: 4,
                          backgroundColor: C.bg2,
                          overflow: "hidden",
                        }}
                      >
                        <View
                          style={{
                            width: `${Math.round(((k.count ?? 0) / max(j)) * 100)}%`,
                            height: "100%",
                            borderRadius: 4,
                            backgroundColor: tintOf(i),
                          }}
                        />
                      </View>
                      <T
                        size={15}
                        bold={k.count != null && k.count > 0}
                        color={k.count ? C.ink : C.light}
                        style={{ width: 36, textAlign: "right" }}
                      >
                        {k.value}
                      </T>
                    </View>
                  ))}
                </View>
              </>
            )}
          </View>
        );
      }}
    />
  );
}

const loaded = <T,>(p: Promise<Envelope<T> | null>): Promise<Load<T>> =>
  p.then(
    (r): Load<T> => (r ? { state: "ok", data: r.data } : { state: "pending" }),
    (): Load<T> => ({ state: "error" }),
  );

const LOADING = { state: "loading" } as const;

// 관심 단지 2~3개를 항목별 카드로 나란히 놓는다. 값은 백엔드가 준 그대로 옮기고, 앱이 순위나 추천을 매기지 않는다
export function CompareScreen({
  repo,
  items,
  unit,
  onBack,
  onComplex,
}: {
  repo: Repository;
  items: ComplexInterest[];
  unit: "평" | "㎡";
  onBack: () => void;
  onComplex: (id: string) => void;
}) {
  const fresh = () =>
    items.map((item): CompareData => ({
      item,
      stats: LOADING,
      nearby: LOADING,
      stations: LOADING,
      leisure: LOADING,
    }));
  const [data, setData] = useState<CompareData[]>(fresh);
  const key = items.map((x) => x.complex.id).join(",");
  useEffect(() => {
    const a = new AbortController();
    setData(fresh());
    const put = <K extends keyof Omit<CompareData, "item">>(
      i: number,
      k: K,
      v: CompareData[K],
    ) => {
      if (a.signal.aborted) return;
      setData((prev) => prev.map((d, j) => (j === i ? { ...d, [k]: v } : d)));
    };
    items.forEach(({ complex: c }, i) => {
      loaded(
        repo.stats(
          {
            ...DEFAULT_FILTERS,
            property_type: c.property_type,
            deal_type: "sale",
          },
          c.id,
          "complex",
          a.signal,
        ),
      ).then((v) => put(i, "stats", v));
      loaded(repo.nearby(c.id, a.signal)).then((v) => put(i, "nearby", v));
      loaded(repo.stations(c.id, a.signal)).then((v) => put(i, "stations", v));
      loaded(repo.leisure(c.id, a.signal)).then((v) => put(i, "leisure", v));
    });
    return () => a.abort();
  }, [repo, key]);
  const cards = compareCards(data, unit);
  const names = items.map((x) => x.complex.name);
  const stats = data.map((d) => (d.stats.state === "ok" ? d.stats.data : null));
  return (
    <View style={s.screen}>
      <Header title="단지 비교" onBack={onBack} />
      <ScrollView
        stickyHeaderIndices={[0]}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        {/* 단지 이름표. 스크롤해도 위에 붙어 있고, 누르면 지도에서 그 단지를 연다 */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{
            backgroundColor: C.bg,
            borderBottomWidth: 1,
            borderColor: C.rule,
          }}
          contentContainerStyle={{ gap: 6, padding: 10 }}
        >
          {items.map(({ complex: c }, i) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityLabel={`${c.name} 지도에서 보기`}
              onPress={() => onComplex(c.id)}
              style={({ pressed }) => [
                s.row,
                {
                  gap: 6,
                  paddingLeft: 5,
                  paddingRight: 11,
                  height: 34,
                  borderRadius: 20,
                  borderWidth: 1.5,
                  borderColor: tintOf(i),
                  backgroundColor: pressed ? C.bg2 : C.surface,
                },
              ]}
            >
              <Ord i={i} size={20} />
              <T size={14} bold color={tintOf(i)}>
                {c.name}
              </T>
            </Pressable>
          ))}
        </ScrollView>
        <View style={{ padding: 12, gap: 12 }}>
          {cards.map((card) => (
            <View
              key={card.key}
              accessibilityLabel={`${card.title} 비교`}
              style={[s.card, { padding: 14, borderRadius: 14 }]}
            >
              <View style={[s.row, { gap: 6, marginBottom: 2 }]}>
                <T size={17} bold accessibilityRole="header">
                  {card.title}
                </T>
                {card.note ? (
                  <T size={12} color={C.light}>
                    {card.note}
                  </T>
                ) : null}
              </View>
              {card.pending ? (
                <T size={14} color={C.light} style={{ paddingVertical: 10 }}>
                  {card.pending}
                </T>
              ) : card.key === "leisure" ? (
                <View style={{ marginTop: 8 }}>
                  <LeisureDeck
                    names={names}
                    loads={data.map((d) => d.leisure)}
                  />
                </View>
              ) : (
                card.lines.map((l, i) => (
                  <LineRow key={i} i={i} l={l} first={i === 0} />
                ))
              )}
              {card.key === "price" && stats.some((st) => st?.trend.length) && (
                <View style={{ marginTop: 8 }}>
                  <CompareChart names={names} stats={stats} />
                </View>
              )}
            </View>
          ))}
          <T size={12} color={C.light} style={{ paddingHorizontal: 4 }}>
            실거래·학교·병원 정보를 그대로 옮긴 값이에요. 앱이 순위를 매기거나
            추천하지 않아요.
          </T>
        </View>
      </ScrollView>
    </View>
  );
}
