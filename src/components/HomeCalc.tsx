import React, { useEffect, useRef, useState } from "react";
import { Pressable, View, useWindowDimensions } from "react-native";
import { C, LINE } from "../theme/tokens";
import { Icon, T, s } from "./ui";
import { Segmented, WIDE_MIN } from "./calcKit";
import { RentBurden, type RentBase } from "./RentBurden";
import { JeonseBurden, type JeonseBase } from "./JeonseBurden";
import { JeonseVsRent, type CompareBase } from "./JeonseVsRent";
import { DepositSaving, type DepositBase } from "./DepositSaving";

export type { CompareBase, DepositBase, JeonseBase, RentBase };
export type HomeTab = "rent" | "jeonse" | "compare" | "save";
export type HomeBase = {
  rent: RentBase;
  // 전세 매물의 전세 부담 칸에 넣을 보증금
  jeonse?: JeonseBase;
  deposit: DepositBase;
  // 전세 vs 월세를 처음 열 때 한 번 부른다. compareKey가 바뀌면 다시 부른다
  loadCompare?: () => Promise<CompareBase>;
  compareKey?: string;
  // 보여 줄 칸. 없으면 월세 부담 · 전세 vs 월세 · 보증금 모으기.
  // 월세 매물은 월세 부담 · 보증금 모으기, 전세 매물은 전세 부담 · 전세 vs 월세 · 보증금 모으기
  tabs?: HomeTab[];
} | null;

const TABS = [
  ["rent", "월세 부담"],
  ["jeonse", "전세 부담"],
  ["compare", "전세 vs 월세"],
  ["save", "보증금 모으기"],
] as const;
const DEFAULT_TABS: HomeTab[] = ["rent", "compare", "save"];

// "내 집 계산": 월세 부담 · 전세 vs 월세 · 보증금 모으기.
// 메뉴바 탭(standalone)에서는 늘 펼쳐 두고, 단지 상세에서는 접힌 버튼을 눌러야 펼쳐지며 그 단지 값이 미리 들어간다.
// 칸을 바꿔도 입력이 남도록 세 칸을 모두 붙여 두고 보이는 것만 바꾼다
export function HomeCalc({
  base,
  standalone = false,
}: {
  base: HomeBase;
  standalone?: boolean;
}) {
  const [opened, setOpen] = useState(false);
  // 메뉴바 탭이 넓은 화면에 열리면 입력과 결과를 나란히 둔다. 단지 상세는 시트라 늘 한 줄
  const { width } = useWindowDimensions();
  const wide = standalone && width >= WIDE_MIN;
  const open = standalone || opened;
  const tabs = base?.tabs ?? DEFAULT_TABS;
  const shown = tabs.map((k) => TABS.find(([v]) => v === k)!);
  const has = (k: HomeTab) => shown.some(([v]) => v === k);
  const [picked, setTab] = useState<HomeTab>(shown[0][0]);
  // 고른 칸이 빠지면(거래 유형이 바뀌면) 첫 칸을 보여 준다
  const tab = has(picked) ? picked : shown[0][0];
  const [compare, setCompare] = useState<CompareBase>(null);
  const [loading, setLoading] = useState(false);
  const loaded = useRef<string | null>(null);
  const load = useRef(base?.loadCompare);
  load.current = base?.loadCompare;
  const compareKey = base?.compareKey ?? "";

  useEffect(() => {
    if (!open || tab !== "compare" || !load.current) return;
    if (loaded.current === compareKey) return;
    loaded.current = compareKey;
    let alive = true;
    let done = false;
    setLoading(true);
    load
      .current()
      .then((v) => {
        done = true;
        if (alive) setCompare(v);
      })
      .catch(() => {
        // 실패해도 이미 채운 값은 그대로 둔다. 다음에 이 칸을 열 때 다시 부른다
        if (alive && loaded.current === compareKey) loaded.current = null;
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
      // 끝나기 전에 닫거나 바꾸면 다음에 다시 부른다. 끝난 요청은 다시 부르지 않는다
      if (!done && loaded.current === compareKey) loaded.current = null;
    };
  }, [open, tab, compareKey]);

  return (
    <View style={{ paddingVertical: 8, gap: 12 }}>
      {!standalone && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="내 집 계산"
          accessibilityState={{ expanded: open }}
          aria-expanded={open}
          onPress={() => setOpen((v) => !v)}
          style={({ pressed }) => [
            s.between,
            {
              backgroundColor: C.surface,
              ...LINE,
              borderRadius: 12,
              paddingHorizontal: 14,
              paddingVertical: 12,
            },
            pressed && { opacity: 0.7 },
          ]}
        >
          <View style={{ flex: 1, minWidth: 0 }}>
            <T bold size={16}>
              내 집 계산
            </T>
            <T size={13} color={C.muted}>
              {shown.map(([, l]) => l).join(" · ")}
            </T>
          </View>
          <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
            <Icon name="down" size={20} />
          </View>
        </Pressable>
      )}
      {open && (
        <>
          <Segmented
            label="내 집 계산 기능"
            options={shown}
            value={tab}
            onChange={setTab}
            stretch
          />
          {has("rent") && (
            <View style={{ display: tab === "rent" ? "flex" : "none" }}>
              <RentBurden
                base={base?.rent ?? null}
                standalone={standalone}
                visible={tab === "rent"}
                wide={wide}
              />
            </View>
          )}
          {has("jeonse") && (
            <View style={{ display: tab === "jeonse" ? "flex" : "none" }}>
              <JeonseBurden
                base={base?.jeonse ?? null}
                visible={tab === "jeonse"}
                wide={wide}
              />
            </View>
          )}
          {has("compare") && (
            <View style={{ display: tab === "compare" ? "flex" : "none" }}>
              <JeonseVsRent
                base={compare}
                loading={loading}
                visible={tab === "compare"}
                wide={wide}
              />
            </View>
          )}
          {has("save") && (
            <View style={{ display: tab === "save" ? "flex" : "none" }}>
              <DepositSaving
                base={base?.deposit ?? null}
                visible={tab === "save"}
                wide={wide}
              />
            </View>
          )}
        </>
      )}
    </View>
  );
}
