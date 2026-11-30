import React from "react";
// 테스트에서 react-native-svg 대신 쓰는 svg 요소
export default function Svg({ accessibilityLabel, children, ...p }: any) {
  return (
    <svg role="img" aria-label={accessibilityLabel} width={p.width} height={p.height} viewBox={p.viewBox}>
      {children}
    </svg>
  );
}
export const Path = ({ d, fill }: any) => <path d={d} fill={fill} />;
export const G = ({ transform, children }: any) => <g transform={transform}>{children}</g>;
export const Rect = ({ x, y, width, height, fill }: any) => (
  <rect x={x} y={y} width={width} height={height} fill={fill} />
);
