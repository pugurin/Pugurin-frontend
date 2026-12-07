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
  type AgentReply,
  type AppliedConditions,
  type Recommendation,
} from "../api/agent";
import type { Repository } from "../api/repository";
import type { BBox } from "../api/types";
import { Btn, Chip, Header, Icon, T, s } from "../components/ui";
import {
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
// 백엔드가 쓴 검색 조건을 칩 글자로. 켜고 끄는 값(true/false)은 보여 주지 않는다
export function conditionLabels(c: AppliedConditions): string[] {
  if (!c) return [];
  const out: string[] = [];
  for (const [key, v] of Object.entries(c)) {
    if (v == null || typeof v === "boolean") continue;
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
  return out;
}

const CARD_W = 220;

function RecommendationCard({
  item,
  onComplex,
  onAuction,
}: {
  item: Recommendation;
  onComplex: (id: string) => void;
  onAuction: (a: { id: string; lat: number | null; lng: number | null }) => void;
}) {
  const complex = item.kind === "complex";
  const color = complex ? C.apartment : C.brown;
  const title = complex ? item.name : (item.title ?? item.address);
  const price = complex
    ? `${formatPrice(item.latest.price ?? item.latest.deposit)} · ${item.latest.exclusive_area_pyeong}평`
    : `최저가 ${formatPrice(item.min_price)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${complex ? "실거래" : "경매"} ${title}`}
      onPress={() =>
        complex
          ? onComplex(item.complex_id)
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
      <T size={13} color={C.muted}>
        {item.reason}
      </T>
    </Pressable>
  );
}

function Bubble({ mine, children }: { mine?: boolean; children: React.ReactNode }) {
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
  onComplex: (id: string) => void;
  onAuction: (a: { id: string; lat: number | null; lng: number | null }) => void;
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
  onComplex: (complexId: string) => void;
  onAuction: (a: { id: string; lat: number | null; lng: number | null }) => void;
  // "지도에서 모두 보기": 추천 장소를 지도에 표시한다
  onShowAll: (recs: Recommendation[]) => void;
  // 카드·모두 보기로 나갈 때 그 답의 검색 조건(지도 탭 맞추기용)
  onConditions?: (c: AppliedConditions) => void;
  // 카드로 지도에 나갔다 돌아왔을 때 이어 보여 줄 대화
  initial?: AgentSnapshot | null;
  // 카드·모두 보기로 나가기 직전에 지금 대화를 맡긴다
  onKeep?: (s: AgentSnapshot) => void;
}) {
  const chat = useAgentChat(repo, initial);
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
      <Header title="AI 추천" onBack={onBack} />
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
          t.role === "user" ? (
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
            {chat.error.failure?.reason !== "not_ready" && (
              <Btn small secondary icon="reset" onPress={chat.retry}>
                다시 보내기
              </Btn>
            )}
          </View>
        )}
      </ScrollView>
      <View
        style={[
          s.row,
          {
            padding: 12,
            borderTopWidth: 1,
            borderColor: C.rule,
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
          style={[
            s.iconBtn,
            { backgroundColor: canSend ? C.ink : C.bg2 },
          ]}
        >
          <Icon name="right" color={canSend ? C.surface : C.disabled} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
