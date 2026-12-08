import React, { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import { C } from "../theme/tokens";
import { T } from "./ui";

// 큰 카드를 한 장씩 옆으로 넘긴다(비교 시안 C). 아래 점과 버튼으로도 바꿀 수 있다.
// 카드 내용과 버튼 모양은 부르는 쪽이 정한다
export function SwipeDeck({
  count,
  label,
  renderCard,
  renderTab,
  tint,
}: {
  count: number;
  // 화면 읽기용 이름(예: "해운대아이파크")
  label: (i: number) => string;
  renderCard: (i: number) => React.ReactNode;
  renderTab?: (i: number, active: boolean) => React.ReactNode;
  // 카드마다 색(예: 비교 ①②③ 색). 점과 버튼 테두리·바탕에 쓴다. 없으면 남색
  tint?: (i: number) => string;
}) {
  const color = (i: number) => tint?.(i) ?? C.ink;
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const ref = useRef<ScrollView>(null);
  const go = (i: number) => {
    setPage(i);
    ref.current?.scrollTo({ x: i * width, animated: true });
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== page && i >= 0 && i < count) setPage(i);
  };
  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
    >
      <ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {Array.from({ length: count }, (_, i) => (
          <View
            key={i}
            accessibilityLabel={`${i + 1}/${count} ${label(i)}`}
            style={{ width: width || undefined, paddingHorizontal: 2 }}
          >
            {renderCard(i)}
          </View>
        ))}
      </ScrollView>
      {count > 1 && (
        <View style={{ alignItems: "center", gap: 8, marginTop: 10 }}>
          <View style={{ flexDirection: "row", gap: 5 }}>
            {Array.from({ length: count }, (_, i) => (
              <View
                key={i}
                style={{
                  width: i === page ? 16 : 6,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: i === page ? color(i) : C.rule,
                }}
              />
            ))}
          </View>
          <View
            style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", justifyContent: "center" }}
          >
            {Array.from({ length: count }, (_, i) => (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityState={{ selected: i === page }}
                accessibilityLabel={`${label(i)} 카드 보기`}
                onPress={() => go(i)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                  paddingHorizontal: 10,
                  height: 32,
                  borderRadius: 16,
                  borderWidth: 1.5,
                  borderColor: color(i),
                  backgroundColor: i === page ? color(i) : C.surface,
                }}
              >
                {renderTab ? (
                  renderTab(i, i === page)
                ) : (
                  <T size={13} bold color={i === page ? C.bg : C.ink}>
                    {label(i)}
                  </T>
                )}
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
