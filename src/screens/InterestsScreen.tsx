import React, { useContext, useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import type { Repository } from "../api/repository";
import type {
  Auction,
  AuctionInterest,
  ComplexInterest,
  InterestKind,
  Meta,
} from "../api/types";
import { StarButton } from "../components/StarButton";
import { Btn, Chip, Header, Icon, StateCard, T, s } from "../components/ui";
import { auctionSourceLine, auctionTitle } from "../state/auction";
import { COMPARE_MAX, COMPARE_MIN, toggleCompare } from "../state/compare";
import { InterestsContext } from "../state/interests";
import { PROPERTY, formatArea, priceLabel } from "../state/market";
import { C } from "../theme/tokens";
import { AuctionRow } from "./AuctionsScreen";
import { CompareScreen } from "./CompareScreen";

// 메뉴바 "관심 매물" 탭(뒤로 가기 없음)과 더보기 → 관심 단지·관심 경매 목록. 최근에 담은 것부터 보이고, ★를 끄면 그 줄을 바로 뺀다
export function InterestsScreen({
  repo,
  initialTab,
  title = "관심 목록",
  unit,
  onBack,
  onComplex,
  onAuction,
}: {
  repo: Repository;
  initialTab: InterestKind;
  title?: string;
  unit: "평" | "㎡";
  // 없으면 메뉴바 탭으로 띄운 것이라 뒤로 가기 버튼이 없다
  onBack?: () => void;
  onComplex: (id: string) => void;
  onAuction: (a: Auction) => void;
}) {
  const { has, learn, count } = useContext(InterestsContext);
  const [tab, setTab] = useState(initialTab);
  const [complexes, setComplexes] = useState<ComplexInterest[]>([]);
  const [auctions, setAuctions] = useState<AuctionInterest[]>([]);
  const [meta, setMeta] = useState<Meta>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  // 비교할 단지 고르기. null이면 고르는 중이 아니다
  const [picking, setPicking] = useState<string[] | null>(null);
  const [comparing, setComparing] = useState<ComplexInterest[] | null>(null);
  useEffect(() => {
    const a = new AbortController();
    setLoading(true);
    setError(null);
    const done = () => {
      if (!a.signal.aborted) setLoading(false);
    };
    const fail = (e: Error) => {
      if (!a.signal.aborted) setError(e.message);
    };
    if (tab === "complex")
      repo
        .complexInterests(a.signal)
        .then((r) => {
          if (a.signal.aborted) return;
          learn(
            "complex",
            r.data.map((c) => c.complex.id),
          );
          setComplexes(r.data);
        })
        .catch(fail)
        .finally(done);
    else
      repo
        .auctionInterests(a.signal)
        .then((r) => {
          if (a.signal.aborted) return;
          learn(
            "auction",
            r.data.map((x) => x.auction.id),
          );
          setAuctions(r.data);
          setMeta(r.meta);
        })
        .catch(fail)
        .finally(done);
    return () => a.abort();
  }, [repo, tab, retry]);
  // 별을 끈 줄은 바로 뺀다
  const shownComplexes = complexes.filter((c) => has("complex", c.complex.id));
  const shownAuctions = auctions.filter((x) => has("auction", x.auction.id));
  const empty =
    tab === "complex"
      ? shownComplexes.length === 0
      : shownAuctions.length === 0;
  const sourceLine =
    tab === "auction" ? auctionSourceLine(meta, repo.mode) : "";
  const canCompare =
    tab === "complex" &&
    !loading &&
    !error &&
    shownComplexes.length >= COMPARE_MIN;
  if (comparing)
    return (
      <CompareScreen
        repo={repo}
        items={comparing}
        unit={unit}
        onBack={() => setComparing(null)}
        onComplex={onComplex}
      />
    );
  const picked = picking ?? [];
  return (
    <View style={s.screen}>
      <Header
        title={picking ? "비교할 단지 고르기" : title}
        onBack={picking ? () => setPicking(null) : onBack}
        action={
          picking ? (
            <Btn small secondary onPress={() => setPicking(null)}>
              취소
            </Btn>
          ) : canCompare ? (
            <Btn small secondary onPress={() => setPicking([])}>
              비교하기
            </Btn>
          ) : undefined
        }
      />
      {picking ? (
        <T
          size={14}
          color={C.muted}
          style={{ paddingHorizontal: 16, paddingTop: 10 }}
        >
          {`${COMPARE_MIN}~${COMPARE_MAX}개를 골라 주세요 · ${picked.length}개 고름`}
        </T>
      ) : (
        <View style={[s.row, { gap: 6, paddingHorizontal: 16, paddingTop: 8 }]}>
          <Chip selected={tab === "complex"} onPress={() => setTab("complex")}>
            {`관심 단지 ${count.complex}`}
          </Chip>
          <Chip selected={tab === "auction"} onPress={() => setTab("auction")}>
            {`관심 경매 ${count.auction}`}
          </Chip>
        </View>
      )}
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
      >
        {loading || error ? (
          <StateCard
            loading={loading}
            error={error}
            onRetry={() => setRetry((x) => x + 1)}
          />
        ) : empty ? (
          <StateCard
            empty={
              tab === "complex"
                ? "단지 시트에서 ☆를 눌러 담아 보세요"
                : "경매 시트에서 ☆를 눌러 담아 보세요"
            }
          />
        ) : tab === "complex" ? (
          shownComplexes.map((c) => (
            <ComplexRow
              key={c.complex.id}
              c={c}
              unit={unit}
              onPress={() => onComplex(c.complex.id)}
              pick={
                picking
                  ? {
                      on: picked.includes(c.complex.id),
                      full: picked.length >= COMPARE_MAX,
                      toggle: () =>
                        setPicking((p) => toggleCompare(p ?? [], c.complex.id)),
                    }
                  : undefined
              }
            />
          ))
        ) : (
          shownAuctions.map((x) => (
            <AuctionRow
              key={x.auction.id}
              a={x.auction}
              unit={unit}
              onPress={() => onAuction(x.auction)}
              trailing={
                <StarButton
                  kind="auction"
                  id={x.auction.id}
                  name={auctionTitle(x.auction)}
                />
              }
            />
          ))
        )}
      </ScrollView>
      {picking ? (
        <View style={{ padding: 16, borderTopWidth: 1, borderColor: C.rule }}>
          <Btn
            disabled={picked.length < COMPARE_MIN}
            onPress={() =>
              setComparing(
                // 고른 순서대로 ①②③을 붙인다
                picked.flatMap((id) =>
                  shownComplexes.filter((c) => c.complex.id === id),
                ),
              )
            }
          >
            {picked.length < COMPARE_MIN
              ? `${COMPARE_MIN - picked.length}개 더 골라 주세요`
              : `${picked.length}개 단지 비교하기`}
          </Btn>
        </View>
      ) : (
        <View
          style={{
            padding: 16,
            gap: 6,
            borderTopWidth: 1,
            borderColor: C.rule,
          }}
        >
          {sourceLine !== "" && (
            <T size={13} color={C.muted} style={{ textAlign: "center" }}>
              {sourceLine}
            </T>
          )}
          <T size={13} color={C.light} style={{ textAlign: "center" }}>
            관심 목록은 내 계정에 저장돼요
          </T>
        </View>
      )}
    </View>
  );
}

function ComplexRow({
  c,
  unit,
  onPress,
  pick,
}: {
  c: ComplexInterest;
  unit: "평" | "㎡";
  onPress: () => void;
  // 비교할 단지를 고르는 중이면 줄을 눌러 켜고 끈다
  pick?: { on: boolean; full: boolean; toggle: () => void };
}) {
  const { complex, latest_sale: tx } = c;
  const blocked = pick ? !pick.on && pick.full : false;
  return (
    <View
      style={[s.row, { gap: 10, borderBottomWidth: 1, borderColor: C.rule }]}
    >
      <Pressable
        accessibilityRole={pick ? "checkbox" : "button"}
        accessibilityLabel={
          pick ? `${complex.name} 비교에 넣기` : `${complex.name} 지도에서 보기`
        }
        accessibilityState={
          pick ? { checked: pick.on, disabled: blocked } : undefined
        }
        disabled={blocked}
        onPress={pick ? pick.toggle : onPress}
        style={{
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 14,
          opacity: blocked ? 0.45 : 1,
        }}
      >
        {pick && (
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: 6,
              borderWidth: 1.5,
              borderColor: C.ink,
              backgroundColor: pick.on ? C.ink : C.surface,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {pick.on && <Icon name="check" size={18} color={C.bg} />}
          </View>
        )}
        <View style={{ flex: 1, gap: 4 }}>
          <T bold size={17}>
            {complex.name}
          </T>
          <T size={14} color={C.muted}>
            {PROPERTY[complex.property_type]} ·{" "}
            {complex.address.replace("부산광역시 ", "")}
          </T>
          {tx ? (
            <T size={15}>
              <T bold size={15}>
                최근 매매 {priceLabel(tx)}
              </T>
              {` · ${formatArea(tx, unit)} · ${tx.contract_date.replaceAll("-", ".")}`}
            </T>
          ) : (
            <T size={15} color={C.light}>
              최근 매매 정보 없음
            </T>
          )}
        </View>
      </Pressable>
      {!pick && (
        <StarButton kind="complex" id={complex.id} name={complex.name} />
      )}
    </View>
  );
}
