// 지도 왼쪽 위 오늘의 용어 칩. 접혀 있으면 한 줄, 누르면 풀이와 짝 맞추기 버튼이 펼쳐진다
import React, { useState } from "react";
import { Pressable, View } from "react-native";
import type { Term } from "../api/types";
import { C, LINE } from "../theme/tokens";
import { Highlight, Icon, T } from "./ui";

export function TodayTermChip({
  term,
  onOpen,
}: {
  term: Term;
  onOpen: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View
      style={{
        maxWidth: 320,
        backgroundColor: C.bg,
        ...LINE,
        borderRadius: open ? 16 : 20,
        boxShadow: "0 2px 6px rgba(70,75,113,.16)",
        overflow: "hidden",
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`오늘의 용어 ${term.term} ${open ? "접기" : "펼치기"}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 6,
          paddingHorizontal: 12,
          height: 34,
        }}
      >
        <Icon name="today" size={17} />
        <T size={14} bold>
          오늘의 용어 ·
        </T>
        <Highlight>
          <T size={14} bold>
            {term.term}
          </T>
        </Highlight>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon name="down" size={17} color={C.muted} />
        </View>
      </Pressable>
      {open && (
        <View style={{ paddingHorizontal: 14, paddingBottom: 12, gap: 10 }}>
          <T size={14} color={C.muted} numberOfLines={3}>
            {term.short_definition}
          </T>
          <Pressable
            accessibilityRole="button"
            onPress={onOpen}
            style={{
              alignSelf: "flex-start",
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 10,
              height: 32,
              borderRadius: 10,
              backgroundColor: C.ink,
            }}
          >
            <T size={13} bold color={C.bg}>
              짝 맞추기로 익히기
            </T>
            <Icon name="right" size={15} color={C.bg} />
          </Pressable>
        </View>
      )}
    </View>
  );
}
