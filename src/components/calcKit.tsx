import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Pressable,
  TextInput,
  View,
} from "react-native";
import { C, LINE } from "../theme/tokens";
import { Icon, T, s } from "./ui";
import { RESULT_DELAY_MS } from "../state/rentBurden";

// "내 집 계산" 세 기능(월세 부담 · 전세 vs 월세 · 보증금 모으기)이 같이 쓰는 입력칸·카드·효과

export const MAN = 10000;
export const man = (won: number) =>
  Math.round(won / MAN).toLocaleString("ko-KR");
export const one = (v: number) => Math.round(v * 10) / 10;
// 만 원을 소수 한 자리까지. 한 달 이자·비용처럼 작은 돈이 0으로 뭉개지지 않게
export const manOne = (won: number) => one(won / MAN).toLocaleString("ko-KR");

// 결과 카드. 앱의 남색 1.5px 테두리 카드
export const card = {
  backgroundColor: C.surface,
  borderWidth: 1.5,
  borderColor: C.ink,
  borderRadius: 16,
  padding: 16,
} as const;

// 둘·셋 중 하나를 고르는 남색 전환 버튼
export function Segmented<K extends string>({
  label,
  options,
  value,
  onChange,
  a11y = (l) => l,
  stretch = false,
}: {
  label: string;
  options: readonly (readonly [K, string])[];
  value: K;
  onChange: (k: K) => void;
  a11y?: (label: string) => string;
  // 줄 전체 너비를 칸마다 똑같이 나눈다
  stretch?: boolean;
}) {
  return (
    <View accessibilityLabel={label} style={s.unitToggle}>
      {options.map(([k, text]) => {
        const selected = value === k;
        return (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={a11y(text)}
            accessibilityState={{ selected }}
            aria-pressed={selected}
            onPress={() => onChange(k)}
            hitSlop={6}
            style={[
              s.unitOption,
              { paddingHorizontal: 12 },
              stretch && { flex: 1 },
              selected && s.unitSelected,
            ]}
          >
            <T size={14} bold={selected} color={selected ? C.bg : C.muted}>
              {text}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field({
  label,
  a11y,
  value,
  onChange,
  suffix,
  placeholder,
}: {
  label: React.ReactNode;
  a11y: string;
  value: string;
  onChange: (v: string) => void;
  suffix: string;
  placeholder: string;
}) {
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
      {typeof label === "string" ? (
        <T size={14} color={C.muted}>
          {label}
        </T>
      ) : (
        label
      )}
      <View style={[s.input, s.row, { paddingRight: 12 }]}>
        <TextInput
          accessibilityLabel={a11y}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={C.disabled}
          keyboardType={suffix === "%" ? "decimal-pad" : "number-pad"}
          style={{
            flex: 1,
            minWidth: 0,
            fontFamily: "Pretendard-Bold",
            fontWeight: "700",
            fontSize: 15,
            color: C.ink,
          }}
        />
        <T size={14} color={C.muted}>
          {suffix}
        </T>
      </View>
    </View>
  );
}

export function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View
      style={[
        s.between,
        { paddingVertical: 8, borderTopWidth: 1, borderColor: C.rule },
      ]}
    >
      <T size={14} color={C.muted}>
        {label}
      </T>
      {children}
    </View>
  );
}

// 결과 대신 잠깐 보여 주는 로딩 카드
export function Calculating() {
  return (
    <View
      accessibilityLabel="계산하는 중"
      style={[
        card,
        {
          minHeight: 220,
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
        },
      ]}
    >
      <ActivityIndicator color={C.ink} />
      <T size={14} color={C.muted}>
        계산하는 중…
      </T>
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <View style={card}>
      <T size={14} color={C.light}>
        {text}
      </T>
    </View>
  );
}

// 결과를 바로 바꾸지 않고 RESULT_DELAY_MS 동안 "계산하는 중"을 보여 준다. key가 바뀌면 다시 센다
export function useDelayed(key: string, active: boolean) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!active) return setBusy(false);
    setBusy(true);
    const timer = setTimeout(() => setBusy(false), RESULT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [key, active]);
  return busy;
}

const GROW_MS = 700;

// 동작 줄이기 설정. 한 번 물어본 값을 모든 계산기가 같이 쓴다.
// 처음 답이 오기 전에는 false로 두고, 답이 오거나 설정이 바뀌면 다시 그린다
let reduceMotion = false;
const listeners = new Set<(on: boolean) => void>();
function setReduce(on: boolean) {
  reduceMotion = on;
  listeners.forEach((f) => f(on));
}
AccessibilityInfo.isReduceMotionEnabled?.()
  .then(setReduce)
  .catch(() => {});
AccessibilityInfo.addEventListener?.("reduceMotionChanged", setReduce);

export function useReduceMotion() {
  const [on, setOn] = useState(reduceMotion);
  useEffect(() => {
    listeners.add(setOn);
    setOn(reduceMotion);
    // 앱을 켠 직후처럼 아직 답이 없으면 한 번 더 묻는다
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then(setReduce)
      .catch(() => {});
    return () => {
      listeners.delete(setOn);
    };
  }, []);
  return on;
}

// 0에서 1로 차오르는 값. key가 바뀌면 처음부터 다시. 동작 줄이기 설정이면 늘 1
export function useGrow(key: unknown) {
  const reduce = useReduceMotion();
  const [p, setP] = useState(reduce ? 1 : 0);
  useEffect(() => {
    if (reduce) return setP(1);
    const raf =
      globalThis.requestAnimationFrame ??
      ((cb: (t: number) => void) => setTimeout(() => cb(Date.now()), 16));
    const cancel =
      globalThis.cancelAnimationFrame ?? ((h: any) => clearTimeout(h));
    const start = Date.now();
    let handle: any;
    const tick = () => {
      const x = Math.min(1, (Date.now() - start) / GROW_MS);
      // 빨리 출발해 천천히 멈춘다
      setP(1 - Math.pow(1 - x, 3));
      if (x < 1) handle = raf(tick);
    };
    setP(0);
    handle = raf(tick);
    return () => cancel(handle);
  }, [key, reduce]);
  return reduce ? 1 : p;
}

// 결과 카드가 살짝 아래에서 떠오르며 나타난다. 동작 줄이기 설정이면 바로 보인다
export function Appear({ children }: { children: React.ReactNode }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) {
      v.setValue(1);
      return;
    }
    Animated.timing(v, {
      toValue: 1,
      duration: 260,
      useNativeDriver: false,
    }).start();
  }, [v, reduce]);
  if (reduce) return <View style={{ gap: 12 }}>{children}</View>;
  return (
    <Animated.View
      style={{
        gap: 12,
        opacity: v,
        transform: [
          {
            translateY: v.interpolate({
              inputRange: [0, 1],
              outputRange: [12, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

// 넓은 화면(메뉴바 탭, 웹 데스크톱)에서는 왼쪽에 입력, 오른쪽에 결과를 나란히 둔다.
// 좁은 화면과 단지 상세에서는 지금처럼 입력 → 결과 → 안내 순서로 쌓는다
export const WIDE_MIN = 900;
export function Split({
  wide,
  inputs,
  result,
  note,
}: {
  wide: boolean;
  inputs: React.ReactNode;
  result: React.ReactNode;
  note: React.ReactNode;
}) {
  if (!wide)
    return (
      <View style={{ gap: 12 }}>
        {inputs}
        {result}
        {note}
      </View>
    );
  return (
    <View style={{ flexDirection: "row", gap: 28, alignItems: "flex-start" }}>
      <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
        {inputs}
        {note}
      </View>
      <View style={{ flex: 1.15, minWidth: 0, gap: 12 }}>{result}</View>
    </View>
  );
}

export type WhatIfOption = {
  label: string;
  result: string;
  change: string;
  onPress: () => void;
};

// "이렇게 바꾸면?" 미리 보기. 누르면 그 값으로 다시 계산한다
export function WhatIf({ options }: { options: WhatIfOption[] }) {
  if (!options.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <T size={14} bold color={C.muted}>
        이렇게 바꾸면?
      </T>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {options.map((o) => (
          <Pressable
            key={o.label}
            accessibilityRole="button"
            accessibilityLabel={`${o.label} ${o.result}, 적용하기`}
            onPress={o.onPress}
            style={({ pressed }) => [
              {
                flex: 1,
                minWidth: 0,
                backgroundColor: C.surface,
                ...LINE,
                borderRadius: 12,
                padding: 12,
                gap: 2,
              },
              pressed && { backgroundColor: C.bg2 },
            ]}
          >
            <T size={13} color={C.muted}>
              {o.label}
            </T>
            <View style={[s.row, { gap: 4 }]}>
              <Icon name="right" size={14} color={C.light} />
              <T size={17} bold>
                {o.result}
              </T>
            </View>
            <T size={12} bold color={C.fall}>
              {o.change}
            </T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
