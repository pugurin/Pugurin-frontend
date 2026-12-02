import React from "react";
// 테스트에서 react-native-svg 대신 쓰는 svg 요소
export default function Svg({ accessibilityLabel, children, ...p }: any) {
  return (
    <svg
      role="img"
      aria-label={accessibilityLabel}
      width={p.width}
      height={p.height}
      viewBox={p.viewBox}
    >
      {children}
    </svg>
  );
}
export const Path = ({ d, fill }: any) => <path d={d} fill={fill} />;
export const G = ({ transform, children }: any) => (
  <g transform={transform}>{children}</g>
);
export const Line = (p: any) => <line x1={p.x1} x2={p.x2} y1={p.y1} y2={p.y2} />;
export const Circle = (p: any) => <circle cx={p.cx} cy={p.cy} r={p.r} />;
// 로고(Brand)는 fill로 남색·크림을 칠해서 fill도 넘긴다
export const Rect = (p: any) => (
  <rect x={p.x} y={p.y} width={p.width} height={p.height} fill={p.fill} />
);
export const Polygon = (p: any) => <polygon points={p.points} />;
export const Polyline = (p: any) => <polyline points={p.points} />;
// 정의만 하는 요소는 자식만 그대로 그린다
const pass = ({ children }: any) => <>{children}</>;
export const Defs = pass;
export const ClipPath = pass;
export const Pattern = pass;
export const Text = ({ children }: any) => <text>{children}</text>;
