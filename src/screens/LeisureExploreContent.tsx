import React, { useEffect, useRef, useState } from "react";
import { Image, Linking, Pressable, ScrollView, View } from "react-native";
import type { Repository } from "../api/repository";
import type { BBox, LeisureKind, LeisurePlace, Meta } from "../api/types";
import { Btn, Chip, Icon, StateCard, T, s } from "../components/ui";
import { LEISURE_LABEL } from "../state/compare";
import {
  LEISURE_PAGE,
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

// "PC방이", "보드게임카페가": 받침이 있으면 이, 없으면 가
function withSubject(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const batchim = code >= 0 && code <= 11171 && code % 28 !== 0;
  return `${word}${batchim ? "이" : "가"}`;
}

const open = (url: string | null | undefined) => {
  if (url) void Linking.openURL(url).catch(() => {});
};

// 볼거리 탐색: 지도에 보이는 범위 안 놀거리를 사진 카드로, 화면 가운데에서 가까운 순으로 보여 준다
export function LeisureExploreContent({
  repo,
  bbox,
  mapBBox,
  onSearchHere,
}: {
  repo: Repository;
  // 찾은 범위(열었을 때의 지도 화면)
  bbox: BBox;
  // 지금 지도 화면. 많이 옮겼으면 "이 지역에서 다시 찾기"를 보인다
  mapBBox: BBox;
  onSearchHere: () => void;
}) {
  const [kind, setKind] = useState<LeisureKind | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 실제 API 모드에서 LEISURE_API가 꺼져 있으면 null이 온다
  const [notReady, setNotReady] = useState(false);
  const [retry, setRetry] = useState(0);
  const pending = useRef<AbortController | null>(null);
  const center = bboxCenter(bbox);

  const fetchPage = (offset: number) => {
    pending.current?.abort();
    const ctrl = new AbortController();
    pending.current = ctrl;
    return repo
      .leisurePlaces(bbox, kind ? [kind] : [], offset, LEISURE_PAGE, ctrl.signal)
      .then((r) => (ctrl.signal.aborted ? undefined : r));
  };

  useEffect(() => {
    setLoading(true);
    setError(null);
    setNotReady(false);
    setFound(null);
    fetchPage(0)
      .then((r) => {
        if (r === undefined) return;
        if (r === null) return setNotReady(true);
        if (r.data.unavailable_reason)
          return setError("볼거리를 불러오지 못했어요");
        setFound({
          items: r.data.items,
          total: r.data.total,
          capped: r.data.capped.length > 0,
          missing: r.data.unavailable_kinds,
          meta: r.meta,
        });
      })
      .catch((e) => {
        if (e?.name !== "AbortError") setError(e?.message ?? "볼거리를 불러오지 못했어요");
      })
      .finally(() => setLoading(false));
    return () => pending.current?.abort();
  }, [repo, bbox.join(","), kind, retry]);

  const loadMore = () => {
    if (!found || more) return;
    setMore(true);
    fetchPage(found.items.length)
      .then((r) => {
        if (!r) return;
        setFound((f) =>
          f
            ? {
                ...f,
                items: [
                  ...f.items,
                  ...r.data.items.filter((p) => !f.items.some((x) => x.id === p.id)),
                ],
                total: r.data.total,
              }
            : f,
        );
      })
      .catch(() => {})
      .finally(() => setMore(false));
  };

  const source = found?.meta?.source_attribution;
  const hasMore = !!found && found.items.length < found.total;
  return (
    <>
      <View style={[s.row, { justifyContent: "space-between", alignItems: "flex-end" }]}>
        <View style={{ flexShrink: 1 }}>
          <T size={21} bold>
            {found
              ? `이 지역 볼거리 ${totalLabel(found.total, found.capped)}`
              : "이 지역 볼거리"}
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
        <StateCard empty="볼거리 탐색은 준비 중이에요" />
      ) : error ? (
        <StateCard error={error} onRetry={() => setRetry((n) => n + 1)} />
      ) : found && found.items.length === 0 ? (
        <StateCard
          empty={
            kind
              ? `이 지역엔 ${withSubject(leisureLabel(kind))} 없어요`
              : "이 지역엔 볼거리가 없어요"
          }
        />
      ) : found ? (
        <View style={{ gap: 20, marginTop: 14 }}>
          {found.items.map((p) => (
            <PlaceCard key={p.id} p={p} distance={distanceLabel(p, center)} />
          ))}
          {hasMore && (
            <Btn secondary onPress={loadMore} disabled={more}>
              {more ? "불러오는 중…" : "더 보기"}
            </Btn>
          )}
        </View>
      ) : null}
      {found && found.missing.length > 0 && (
        <T size={13} color={C.brown} style={{ marginTop: 12 }}>
          {`${found.missing.map(leisureLabel).join("·")}은 불러오지 못했어요`}
        </T>
      )}
      <T size={13} color={C.muted} style={{ marginTop: 12 }}>
        {`출처: ${Array.isArray(source) ? source.join(", ") : (source ?? "카카오 로컬")} · 사진은 블로그 등에서 찾아 실제 가게와 다를 수 있어요`}
      </T>
    </>
  );
}

// 사진 한 장 + 이름·업종 + 주소·거리. 누르면 카카오맵 장소 페이지를 연다
function PlaceCard({ p, distance }: { p: LeisurePlace; distance: string }) {
  // 0: 큰 사진, 1: 썸네일, 2: 둘 다 안 열림(업종 그림)
  const [fallback, setFallback] = useState(0);
  const photo = p.image && fallback < 2 ? p.image : null;
  const uri = photo ? (fallback === 0 ? photo.url : photo.thumbnail_url) : null;
  return (
    <View>
      <Pressable
        accessibilityRole={p.place_url ? "link" : undefined}
        accessibilityLabel={`${p.name}, ${p.category}, ${distance}`}
        disabled={!p.place_url}
        onPress={() => open(p.place_url)}
        style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
      >
        <View
          style={{
            aspectRatio: 16 / 9,
            borderRadius: 14,
            overflow: "hidden",
            backgroundColor: LEISURE_WASH[p.kind],
            borderWidth: 1,
            borderColor: C.rule,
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
