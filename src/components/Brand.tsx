import React from "react";
import { View } from "react-native";
import Svg, { G, Rect } from "react-native-svg";
import { T } from "./ui";
import { C } from "../theme/tokens";

// 단지 마크(E1): 세 동과 층마다 발코니 줄. 남색·크림 두 색만 쓰고 가운데 동은 높이로만 강조한다.
// 좌표는 100×100 기준이며 assets/brand/icon.png·logo.png와 같은 도형이다.
const BASE = 90;
const STRIP_H = 6;
const STRIP_MARGIN = 5;
const STEP = 13;
const PAD = 7;
const BARS = [
  { x: 8, w: 24, top: 44 },
  { x: 38, w: 24, top: 12 },
  { x: 68, w: 24, top: 30 },
];
// 앱 아이콘과 같게 남색 바탕·크림 동
const ICON_BG = C.ink;
const ICON_FG = C.bg;

function strips(top: number) {
  const ys: number[] = [];
  for (let y = top + PAD; y + STRIP_H <= BASE - PAD; y += STEP) ys.push(y);
  return ys;
}

export function Brand({
  size = 40,
  wordmark = false,
}: {
  size?: number;
  wordmark?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel="가지가지 로고"
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.225,
          overflow: "hidden",
        }}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Rect width={100} height={100} fill={ICON_BG} />
          <G transform="translate(15 15) scale(0.7)">
            {BARS.map((b) => (
              <G key={b.x}>
                <Rect
                  x={b.x}
                  y={b.top}
                  width={b.w}
                  height={BASE - b.top}
                  fill={ICON_FG}
                />
                {strips(b.top).map((y) => (
                  <Rect
                    key={y}
                    x={b.x + STRIP_MARGIN}
                    y={y}
                    width={b.w - 2 * STRIP_MARGIN}
                    height={STRIP_H}
                    fill={ICON_BG}
                  />
                ))}
              </G>
            ))}
          </G>
        </Svg>
      </View>
      {wordmark && (
        <T bold color={C.ink} size={22}>
          가지가지
        </T>
      )}
    </View>
  );
}
