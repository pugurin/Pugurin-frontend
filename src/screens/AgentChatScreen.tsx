// AI 추천: 원하는 집을 말하면 백엔드 에이전트가 단지·경매를 추천한다.
// 답 문장은 백엔드가 준 reply만 보여 준다(가격 전망 같은 문구를 앱이 만들지 않는다)
import React, { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import {
  AGENT_MESSAGE_MAX,
  latestPrice,
  type AgentCommute,
  type AgentReply,
  type AppliedConditions,
  type Recommendation,
} from "../api/agent";
import type { Repository } from "../api/repository";
import type { BBox } from "../api/types";
import { Btn, Chip, Header, Icon, T, s } from "../components/ui";
import {
  canRetry,
  failureText,
  useAgentChat,
  type AgentSnapshot,
} from "../state/agent";
import { formatPrice } from "../state/market";
import { C } from "../theme/tokens";

export const AGENT_EXAMPLES = [
  "해운대 5억 이하 아파트",
  "전세 2억대 오피스텔",
  "부산진구 경매 아파트",
];

// 좌표가 있는 추천만 감싸는 범위 [min_lng, min_lat, max_lng, max_lat]. 하나도 없으면 null
export function recommendationBBox(items: Recommendation[]): BBox | null {
  const pts = items.filter(
    (r): r is Recommendation & { lat: number; lng: number } =>
      r.lat != null && r.lng != null,
  );
  if (!pts.length) return null;
  const lngs = pts.map((p) => p.lng),
    lats = pts.map((p) => p.lat);
  return [
    Math.min(...lngs),
    Math.min(...lats),
    Math.max(...lngs),
    Math.max(...lats),
  ];
}

const VALUE_LABEL: Record<string, string> = {
  apartment: "아파트",
  officetel: "오피스텔",
  villa: "빌라",
  land: "토지",
  sale: "매매",
  jeonse: "전세",
  monthly: "월세",
};
// 칩으로 보여 줄 조건(이 순서로). 모르는 키는 건너뛴다(백엔드가 새 칸을 더해도 어색한 칩이 생기지 않게)
const CONDITION_KEYS = [
  "region",
  "property_type",
  "deal_type",
  "price_min",
  "price_max",
  "deposit_min",
  "deposit_max",
  "monthly_rent_min",
  "monthly_rent_max",
  "exclusive_area_pyeong_min",
  "exclusive_area_pyeong_max",
];
const distance = (m: number) => (m >= 1000 ? `${m / 1000}km` : `${m}m`);
const SORT_LABEL: Record<string, string> = {
  price_asc: "낮은 가격순",
  price_desc: "높은 가격순",
  newest_build: "신축순",
  households_desc: "대단지순",
  station_near: "역 가까운순",
};
// 백엔드 #79·#80이 더한 조건. 키마다 글자를 따로 만든다(빈 글자면 칩을 만들지 않는다)
const EXTRA_LABEL: Record<string, (v: string | number) => string> = {
  build_year_min: (v) => `${v}년 이후 준공`,
  build_year_max: (v) => `${v}년 이전 준공`,
  household_min: (v) => `${v}세대 이상`,
  station_within_m: (v) => `역 ${distance(Number(v))} 이내`,
  elementary_within_m: (v) => `초등학교 ${distance(Number(v))} 이내`,
  assigned_elementary: (v) => `${v} 학구`,
  general_hospital_within_m: (v) => `종합병원 ${distance(Number(v))} 이내`,
  sort: (v) => SORT_LABEL[v] ?? "",
};
const COMMUTE_MODE: Record<string, string> = {
  transit: "대중교통",
  walk: "걸어서",
};
// 카드에 붙는 통근 시간. "부산소마고까지 대중교통 24분 · 환승 1번"
// 조건을 넓혀 찾은 카드의 배지와 설명. 배지는 늘 같은 글로 두고, 백엔드 글
// ("이 조건 거래 없음 · 가격 범위를 30% 넓혀 찾았어요")에서는 앞 글만 떼어 설명으로 쓴다.
// 백엔드 글 형식이 바뀌어도 배지는 깨지지 않는다
const NO_MATCH = "이 조건 거래 없음";
export function noteParts(
  note: string | null | undefined,
): { badge: string; why: string } | null {
  if (!note) return null;
  const why = note.startsWith(NO_MATCH)
    ? note.slice(NO_MATCH.length).replace(/^\s*[·:,\-]\s*/, "")
    : note;
  return { badge: NO_MATCH, why: why.trim() };
}

export function commuteText(c: AgentCommute): string {
  const head = `${c.place_name}까지 ${COMMUTE_MODE[c.mode] ?? ""} ${c.minutes}분`;
  if (c.mode !== "transit" || c.transfer_count == null) return head;
  return `${head} · ${c.transfer_count ? `환승 ${c.transfer_count}번` : "환승 없음"}`;
}
// 기준 장소(직장 등) 조건 한 칩. 시간이 없으면 "가까운 곳"
function placeLabel(c: NonNullable<AppliedConditions>): string | null {
  const place = c.near_place;
  if (typeof place !== "string" || !place) return null;
  const mode = COMMUTE_MODE[String(c.commute_mode)] ?? "대중교통";
  const minutes = c.commute_minutes_max;
  return typeof minutes === "number"
    ? `${place}까지 ${mode} ${minutes}분 이내`
    : `${place}에서 ${mode} 가까운 곳`;
}
// 백엔드가 쓴 검색 조건을 칩 글자로. 켜고 끄는 값(true/false)은 보여 주지 않는다
export function conditionLabels(c: AppliedConditions): string[] {
  if (!c) return [];
  const out: string[] = [];
  const place = placeLabel(c);
  if (place) out.push(place);
  for (const key of CONDITION_KEYS) {
    const v = c[key];
    if (v == null || typeof v === "boolean") continue;
    // 기준 장소로만 찾았으면 지역 칸에 장소 이름이 온다. 장소 칩과 겹치니 뺀다
    if (key === "region" && place && v === c.near_place) continue;
    const bound = key.endsWith("_min")
      ? " 이상"
      : key.endsWith("_max")
        ? " 이하"
        : "";
    if (typeof v === "number") {
      const value = key.includes("pyeong")
        ? `${v}평`
        : /(price|deposit|rent)_/.test(key)
          ? formatPrice(v)
          : String(v);
      out.push(value + bound);
    } else out.push(VALUE_LABEL[v] ?? v);
  }
  for (const [key, label] of Object.entries(EXTRA_LABEL)) {
    const v = c[key];
    if (v == null || typeof v === "boolean") continue;
    const text = label(v);
    if (text) out.push(text);
  }
  return out;
}

const CARD_W = 220;

function RecommendationCard({
  item,
  onComplex,
  onAuction,
}: {
  item: Recommendation;
  onComplex: (id: string, commute?: AgentCommute) => void;
  onAuction: (a: {
    id: string;
    lat: number | null;
    lng: number | null;
  }) => void;
}) {
  const complex = item.kind === "complex";
  const commute = complex ? item.commute : null;
  const note = noteParts(complex ? item.note : null);
  const color = complex ? C.apartment : C.brown;
  const title = complex ? item.name : (item.title ?? item.address);
  const price = complex
    ? `${latestPrice(item.latest)} · ${item.latest.exclusive_area_pyeong}평`
    : `최저가 ${formatPrice(item.min_price)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${complex ? "실거래" : "경매"} ${title}`}
      onPress={() =>
        complex
          ? commute
            ? onComplex(item.complex_id, commute)
            : onComplex(item.complex_id)
          : onAuction({ id: item.auction_id, lat: item.lat, lng: item.lng })
      }
      style={({ pressed }) => [
        s.card,
        { width: CARD_W, gap: 6 },
        pressed && { opacity: 0.7 },
      ]}
    >
      <View
        style={{
          alignSelf: "flex-start",
          paddingHorizontal: 8,
          paddingVertical: 2,
          borderRadius: 8,
          backgroundColor: complex ? C.bg2 : C.brownWash,
        }}
      >
        <T size={12} bold color={color}>
          {complex ? "실거래" : "경매"}
        </T>
      </View>
      <T bold size={16} numberOfLines={2}>
        {title}
      </T>
      <T size={14} color={color} bold>
        {price}
      </T>
      {commute && (
        <View style={[s.row, { gap: 4, alignItems: "flex-start" }]}>
          <Icon name="work" size={14} color={C.ink} />
          <T size={13} bold style={{ flex: 1 }}>
            {commuteText(commute)}
          </T>
        </View>
      )}
      {note ? (
        <View style={{ gap: 2 }}>
          <View
            style={{
              alignSelf: "flex-start",
              paddingHorizontal: 8,
              paddingVertical: 2,
              borderRadius: 8,
              backgroundColor: C.brownWash,
            }}
          >
            <T size={12} bold color={C.brownInk}>
              {note.badge}
            </T>
          </View>
          {note.why ? (
            <T size={12} color={C.muted}>
              {note.why}
            </T>
          ) : null}
        </View>
      ) : null}
      <T size={13} color={C.muted}>
        {item.reason}
      </T>
    </Pressable>
  );
}

function Bubble({
  mine,
  children,
}: {
  mine?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View
      style={{
        alignSelf: mine ? "flex-end" : "flex-start",
        maxWidth: "85%",
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 14,
        backgroundColor: mine ? C.ink : C.surface,
        borderWidth: mine ? 0 : 1,
        borderColor: C.rule,
      }}
    >
      {children}
    </View>
  );
}

function AgentTurn({
  reply,
  onComplex,
  onAuction,
  onShowAll,
  onConditions,
}: {
  reply: AgentReply;
  onComplex: (id: string, commute?: AgentCommute) => void;
  onAuction: (a: {
    id: string;
    lat: number | null;
    lng: number | null;
  }) => void;
  onShowAll: (recs: Recommendation[]) => void;
  onConditions?: (c: AppliedConditions) => void;
}) {
  const recs = reply.recommendations;
  // 지도로 나가기 전에 이 답의 검색 조건을 넘겨 지도 탭(매매·전세·월세, 유형)을 맞추게 한다
  const withConditions =
    <A extends unknown[]>(go: (...a: A) => void) =>
    (...a: A) => {
      onConditions?.(reply.applied_conditions);
      go(...a);
    };
  // 위치가 2곳 이상이고 한 점이 아닐 때만 "모두 보기"를 보여 준다(한 점이면 지도가 끝까지 확대된다)
  const placed = recs.filter((r) => r.lat != null && r.lng != null).length;
  const box = placed >= 2 ? recommendationBBox(recs) : null;
  const bbox = box && (box[0] !== box[2] || box[1] !== box[3]) ? box : null;
  const conditions = conditionLabels(reply.applied_conditions);
  return (
    <View style={{ gap: 8 }}>
      <Bubble>
        <T selectable>{reply.reply}</T>
      </Bubble>
      {conditions.length > 0 && (
        <View style={{ gap: 4 }}>
          <T size={12} color={C.light}>
            이 조건으로 찾았어요
          </T>
          <View style={[s.row, { flexWrap: "wrap", gap: 4 }]}>
            {conditions.map((c, i) => (
              <View
                key={i}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 10,
                  backgroundColor: C.bg2,
                }}
              >
                <T size={12} color={C.muted}>
                  {c}
                </T>
              </View>
            ))}
          </View>
        </View>
      )}
      {recs.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingRight: 16 }}
        >
          {recs.map((r) => (
            <RecommendationCard
              key={r.kind === "complex" ? r.complex_id : r.auction_id}
              item={r}
              onComplex={withConditions(onComplex)}
              onAuction={withConditions(onAuction)}
            />
          ))}
        </ScrollView>
      )}
      {bbox && (
        <Btn
          small
          secondary
          icon="map"
          style={{ alignSelf: "flex-start" }}
          onPress={() => withConditions(onShowAll)(recs)}
        >
          지도에서 모두 보기
        </Btn>
      )}
    </View>
  );
}

export function AgentChatScreen({
  repo,
  onBack,
  onComplex,
  onAuction,
  onShowAll,
  onConditions,
  initial,
  onKeep,
}: {
  repo: Repository;
  onBack: () => void;
  onComplex: (complexId: string, commute?: AgentCommute) => void;
  onAuction: (a: {
    id: string;
    lat: number | null;
    lng: number | null;
  }) => void;
  // "지도에서 모두 보기": 추천 장소를 지도에 표시한다
  onShowAll: (recs: Recommendation[]) => void;
  // 카드·모두 보기로 나갈 때 그 답의 검색 조건(지도 탭 맞추기용)
  onConditions?: (c: AppliedConditions) => void;
  // 카드로 지도에 나갔다 돌아왔을 때 이어 보여 줄 대화
  initial?: AgentSnapshot | null;
  // 닫거나 카드·모두 보기로 나가기 직전에 지금 대화를 맡긴다(앱이 켜져 있는 동안 유지)
  onKeep?: (s: AgentSnapshot) => void;
}) {
  const chat = useAgentChat(repo, initial, onKeep);
  const leave =
    <A extends unknown[]>(go: (...a: A) => void) =>
    (...a: A) => {
      onKeep?.(chat.snapshot());
      go(...a);
    };
  const [text, setText] = useState("");
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    scroll.current?.scrollToEnd?.({ animated: true });
  }, [chat.turns.length, chat.loading, chat.error]);
  const submit = (value: string) => {
    if (chat.loading || !value.trim()) return;
    chat.send(value);
    setText("");
  };
  const canSend = !chat.loading && text.trim() !== "";
  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Header
        title="AI 추천"
        onBack={leave(onBack)}
        action={
          chat.turns.length > 0 && (
            <Btn
              small
              secondary
              icon="reset"
              disabled={chat.loading}
              onPress={chat.reset}
            >
              새 대화
            </Btn>
          )
        }
      />
      <ScrollView
        ref={scroll}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 12 }}
      >
        {chat.turns.length === 0 && (
          <View style={{ gap: 10 }}>
            <T color={C.muted}>지역·집 종류·예산을 말해 주세요</T>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {AGENT_EXAMPLES.map((e) => (
                <Chip key={e} onPress={() => submit(e)} disabled={chat.loading}>
                  {e}
                </Chip>
              ))}
            </View>
          </View>
        )}
        {chat.turns.map((t) =>
          t.role === "notice" ? (
            <View key={t.id} style={[s.row, { gap: 8, alignItems: "center" }]}>
              <View style={{ flex: 1, height: 1, backgroundColor: C.rule }} />
              <T size={12} color={C.light} style={{ flexShrink: 1 }}>
                {t.text}
              </T>
              <View style={{ flex: 1, height: 1, backgroundColor: C.rule }} />
            </View>
          ) : t.role === "user" ? (
            <Bubble key={t.id} mine>
              <T color={C.surface}>{t.text}</T>
            </Bubble>
          ) : (
            <AgentTurn
              key={t.id}
              reply={t.reply}
              onComplex={leave(onComplex)}
              onAuction={leave(onAuction)}
              onShowAll={leave(onShowAll)}
              onConditions={onConditions}
            />
          ),
        )}
        {chat.loading && (
          <Bubble>
            <T color={C.muted}>찾는 중…</T>
          </Bubble>
        )}
        {chat.error && (
          <View style={{ gap: 8, alignItems: "flex-start" }}>
            <Bubble>
              <T color={C.muted}>{failureText(chat.error)}</T>
            </Bubble>
            {canRetry(chat.error) && (
              <Btn small secondary icon="reset" onPress={chat.retry}>
                다시 보내기
              </Btn>
            )}
          </View>
        )}
      </ScrollView>
      <T
        size={12}
        color={C.light}
        style={{
          paddingHorizontal: 12,
          paddingTop: 6,
          borderTopWidth: 1,
          borderColor: C.rule,
          backgroundColor: C.surface,
        }}
      >
        이름·전화번호 같은 개인정보는 적지 마세요
      </T>
      <View
        style={[
          s.row,
          {
            padding: 12,
            paddingTop: 6,
            backgroundColor: C.surface,
          },
        ]}
      >
        <TextInput
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => submit(text)}
          placeholder="어디에 어떤 집을 찾으세요?"
          maxLength={AGENT_MESSAGE_MAX}
          returnKeyType="send"
          style={[s.input, { flex: 1 }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="보내기"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={() => submit(text)}
          style={[s.iconBtn, { backgroundColor: canSend ? C.ink : C.bg2 }]}
        >
          <Icon name="right" color={canSend ? C.surface : C.disabled} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
