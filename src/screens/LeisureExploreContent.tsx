import React, { useEffect, useRef, useState } from "react";
import { Image, Linking, Platform, Pressable, ScrollView, View } from "react-native";
import type { Repository } from "../api/repository";
import type { BBox, LeisureKind, LeisurePlace, Meta } from "../api/types";
import { Btn, Chip, Icon, StateCard, T, s } from "../components/ui";
import { LEISURE_LABEL } from "../state/compare";
import {
  LEISURE_PAGE,
  josa,
  LEISURE_WASH,
  bboxCenter,
  distanceLabel,
  leisureLabel,
  movedAway,
  shortAddress,
  totalLabel,
} from "../state/leisureExplore";
import { C } from "../theme/tokens";

type Found = {
  items: LeisurePlace[];
  total: number;
  capped: boolean;
  missing: LeisureKind[];
  meta?: Meta;
};

// 앱이 여는 링크는 웹(http·https)과 전화(tel)만. 서버가 걸러 주지만 한 번 더 본다
const open = (url: string | null | undefined) => {
  if (url && /^(https?:|tel:)/i.test(url)) void Linking.openURL(url).catch(() => {});
};

// 놀거리 탐색: 지도에 보이는 범위 안 놀거리를 사진 카드로, 화면 가운데에서 가까운 순으로 보여 준다.
// 불러온 목록은 지도 핀으로도 그린다(onItems). 카드를 누르면 카카오맵으로 나가지 않고 우리 지도에서 그 핀을 고른다
export function LeisureExploreContent({
  repo,
  bbox,
  mapBBox,
  onSearchHere,
  selectedId,
  onSelect,
  onItems,
}: {
  repo: Repository;
  // 찾은 범위(열었을 때의 지도 화면)
  bbox: BBox;
  // 지금 지도 화면. 많이 옮겼으면 "이 지역에서 다시 찾기"를 보인다
  mapBBox: BBox;
  onSearchHere: () => void;
  // 지도에서 고른 놀거리. 그 카드를 고른 상태로 보이고 보이는 자리로 옮긴다
  selectedId?: string | null;
  // 카드를 누르면 부른다. 지도를 그 놀거리로 옮기고 핀을 고른다
  onSelect?: (p: LeisurePlace) => void;
  // 지금 보이는 목록(더 보기까지). 지도에 핀으로 올린다
  onItems?: (items: LeisurePlace[]) => void;
}) {
  const [kind, setKind] = useState<LeisureKind | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  // "더 보기"가 실패했을 때 버튼 위에 보이는 안내. 버튼을 다시 누르면 다시 부른다
  const [moreError, setMoreError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // 서버에 아직 API가 없으면(404) 준비 중으로 보인다
  const [notReady, setNotReady] = useState(false);
  const [retry, setRetry] = useState(0);
  const pending = useRef<AbortController | null>(null);
  const center = bboxCenter(bbox);
  const itemsCallback = useRef(onItems);
  itemsCallback.current = onItems;
  const items = found?.items;
  useEffect(() => {
    itemsCallback.current?.(items ?? []);
  }, [items]);
  // 지도에서 핀을 고르면 그 카드가 보이게 옮긴다(웹). 앱은 고른 표시만 한다
  useEffect(() => {
    if (!selectedId || Platform.OS !== "web" || typeof document === "undefined") return;
    const card = document.getElementById(cardId(selectedId));
    if (card && typeof card.scrollIntoView === "function")
      card.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  // 새 요청을 시작하면 이전 요청을 취소한다. 응답·로딩 끄기는 지금 요청일 때만 반영한다
  const fetchPage = (offset: number) => {
    pending.current?.abort();
    const ctrl = new AbortController();
    pending.current = ctrl;
    const current = () => pending.current === ctrl && !ctrl.signal.aborted;
    const request = repo.leisurePlaces(
      bbox,
      kind ? [kind] : [],
      offset,
      LEISURE_PAGE,
      ctrl.signal,
    );
    return { request, current };
  };

  useEffect(() => {
    setLoading(true);
    setError(null);
    // 진행 중이던 "더 보기"는 아래 fetchPage(0)이 취소하고, 취소된 요청은 more를 되돌리지 않으므로 여기서 푼다
    setMore(false);
    setMoreError(null);
    setNotReady(false);
    setFound(null);
    const { request, current } = fetchPage(0);
    request
      .then((r) => {
        if (!current()) return;
        if (r === null) return setNotReady(true);
        if (r.data.unavailable_reason)
          return setError("놀거리를 불러오지 못했어요");
        setFound({
          items: r.data.items,
          total: r.data.total,
          capped: r.data.capped.length > 0,
          missing: r.data.unavailable_kinds,
          meta: r.meta,
        });
      })
      .catch((e) => {
        if (!current()) return;
        // 서버에 아직 API가 없으면(404) 오류 대신 준비 중으로 보인다
        if (e?.code === "RESOURCE_NOT_FOUND") return setNotReady(true);
        setError(e?.message ?? "놀거리를 불러오지 못했어요");
      })
      .finally(() => {
        if (current()) setLoading(false);
      });
    return () => pending.current?.abort();
  }, [repo, bbox.join(","), kind, retry]);

  const loadMore = () => {
    if (!found || more) return;
    setMore(true);
    setMoreError(null);
    const { request, current } = fetchPage(found.items.length);
    request
      .then((r) => {
        if (!current() || !r) return;
        // 둘째 쪽에서 카카오가 전부 실패하면 total이 0으로 오므로 지금 목록을 그대로 둔다
        if (r.data.unavailable_reason)
          return setMoreError("더 불러오지 못했어요. 다시 눌러 주세요");
        setFound((f) =>
          f
            ? {
                ...f,
                items: [
                  ...f.items,
                  ...r.data.items.filter((p) => !f.items.some((x) => x.id === p.id)),
                ],
                total: r.data.total,
                capped: f.capped || r.data.capped.length > 0,
                // 못 받은 업종은 가장 최근 응답 기준(둘째 쪽에서 받았으면 안내를 지운다)
                missing: r.data.unavailable_kinds,
              }
            : f,
        );
      })
      .catch((e) => {
        if (current()) setMoreError(e?.message ?? "더 불러오지 못했어요. 다시 눌러 주세요");
      })
      .finally(() => {
        if (current()) setMore(false);
      });
  };

  const source = found?.meta?.source_attribution;
  const hasMore = !!found && found.items.length < found.total;
  return (
    <>
      <View style={[s.row, { justifyContent: "space-between", alignItems: "flex-end" }]}>
        <View style={{ flexShrink: 1 }}>
          <T size={21} bold>
            {found
              ? `이 지역 놀거리 ${totalLabel(found.total, found.capped)}`
              : "이 지역 놀거리"}
          </T>
          <T size={14} color={C.muted}>
            지도에 보이는 곳 · 가운데에서 가까운 순
          </T>
        </View>
      </View>
      {movedAway(bbox, mapBBox) && (
        <View style={{ marginTop: 10 }}>
          <Btn small secondary icon="reset" onPress={onSearchHere}>
            이 지역에서 다시 찾기
          </Btn>
        </View>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: 12, marginHorizontal: -4 }}
        contentContainerStyle={{ gap: 6, paddingHorizontal: 4 }}
      >
        <Chip selected={kind === null} onPress={() => setKind(null)}>
          전체
        </Chip>
        {LEISURE_LABEL.map(([k, label]) => (
          <Chip key={k} selected={kind === k} onPress={() => setKind(k)}>
            {label}
          </Chip>
        ))}
      </ScrollView>
      {loading ? (
        <StateCard loading />
      ) : notReady ? (
        <StateCard empty="놀거리 탐색은 준비 중이에요" />
      ) : error ? (
        <StateCard error={error} onRetry={() => setRetry((n) => n + 1)} />
      ) : found && found.items.length === 0 ? (
        <StateCard
          empty={
            kind
              ? `이 지역엔 ${josa(leisureLabel(kind), "이", "가")} 없어요`
              : "이 지역엔 놀거리가 없어요"
          }
        />
      ) : found ? (
        <View style={{ gap: 20, marginTop: 14 }}>
          {found.items.map((p) => (
            <PlaceCard
              key={p.id}
              p={p}
              distance={distanceLabel(p, center)}
              selected={p.id === selectedId}
              onSelect={onSelect}
            />
          ))}
          {moreError && (
            <T size={14} color={C.brown}>
              {moreError}
            </T>
          )}
          {hasMore && (
            <Btn secondary onPress={loadMore} disabled={more}>
              {more ? "불러오는 중…" : "더 보기"}
            </Btn>
          )}
        </View>
      ) : null}
      {found && found.missing.length > 0 && (
        <T size={13} color={C.brown} style={{ marginTop: 12 }}>
          {`${josa(found.missing.map(leisureLabel).join("·"), "은", "는")} 불러오지 못했어요`}
        </T>
      )}
      <T size={13} color={C.muted} style={{ marginTop: 12 }}>
        {`출처: ${Array.isArray(source) ? source.join(", ") : (source ?? "카카오 로컬")} · 사진은 블로그 등에서 찾아 실제 가게와 다를 수 있어요`}
      </T>
    </>
  );
}

const cardId = (id: string) => `leisure-card-${id}`;

// 사진 한 장 + 이름·업종 + 주소·거리. 누르면 우리 지도에서 그 놀거리를 고른다
function PlaceCard({
  p,
  distance,
  selected,
  onSelect,
}: {
  p: LeisurePlace;
  distance: string;
  selected: boolean;
  onSelect?: (p: LeisurePlace) => void;
}) {
  // 0: 큰 사진, 1: 썸네일, 2: 둘 다 안 열림(업종 그림)
  const [fallback, setFallback] = useState(0);
  const photo = p.image && fallback < 2 ? p.image : null;
  const uri = photo ? (fallback === 0 ? photo.url : photo.thumbnail_url) : null;
  return (
    <View nativeID={cardId(p.id)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${p.name}, ${p.category}, ${distance}`}
        accessibilityHint="지도에서 위치를 보여 줘요"
        accessibilityState={{ selected }}
        aria-selected={selected}
        onPress={() => onSelect?.(p)}
        style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
      >
        <View
          style={{
            aspectRatio: 16 / 9,
            borderRadius: 14,
            overflow: "hidden",
            backgroundColor: LEISURE_WASH[p.kind],
            // 지도에서 고른 놀거리는 굵은 회남색 테두리
            borderWidth: selected ? 3 : 1,
            borderColor: selected ? C.ink : C.rule,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {uri ? (
            <Image
              key={uri}
              source={{ uri }}
              onError={() =>
                setFallback((f) =>
                  f === 0 && photo && photo.thumbnail_url !== photo.url ? 1 : 2,
                )
              }
              resizeMode="cover"
              accessibilityLabel={`${p.name} 사진`}
              accessibilityIgnoresInvertColors
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            />
          ) : (
            <>
              <Icon name={p.kind} size={40} color={C.ink2} />
              <T size={13} color={C.muted} style={{ marginTop: 4 }}>
                사진이 없어요
              </T>
            </>
          )}
          <View
            style={{
              position: "absolute",
              left: 10,
              top: 10,
              paddingHorizontal: 8,
              paddingVertical: 2,
              borderRadius: 999,
              backgroundColor: C.bg,
              borderWidth: 1,
              borderColor: C.ink,
            }}
          >
            <T size={12} bold>
              {leisureLabel(p.kind)}
            </T>
          </View>
        </View>
        <View style={[s.row, { marginTop: 8, gap: 6, alignItems: "baseline", flexWrap: "wrap" }]}>
          <T size={18} bold>
            {p.name}
          </T>
          {p.category !== "" && p.category !== p.name && (
            <T size={14} color={C.muted}>
              {p.category}
            </T>
          )}
        </View>
        <T size={14} color={C.ink2}>
          {`${distance} · ${shortAddress(p.address)}`}
        </T>
      </Pressable>
      <View style={[s.row, { marginTop: 6, gap: 12, flexWrap: "wrap" }]}>
        {p.phone ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${p.name} 전화 걸기`}
            onPress={() => open(`tel:${p.phone}`)}
            style={[s.row, { gap: 4 }]}
          >
            <Icon name="phone" size={14} color={C.muted} />
            <T size={13} color={C.muted}>
              {p.phone}
            </T>
          </Pressable>
        ) : null}
        {photo?.source_url ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${p.name} 사진 출처`}
            onPress={() => open(photo.source_url)}
          >
            <T size={13} color={C.muted} style={{ textDecorationLine: "underline" }}>
              사진 출처
            </T>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
