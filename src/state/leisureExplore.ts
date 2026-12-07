import type { BBox, LeisureKind, LeisurePlace } from "../api/types";
import { LEISURE_LABEL } from "./compare";

// 서버가 받는 가장 넓은 화면(가로·세로 0.2도). 이보다 넓으면 "더 확대해 주세요"
export const LEISURE_MAX_SPAN = 0.2;
// 한 번에 받는 수. 사진을 이만큼씩 찾는다
export const LEISURE_PAGE = 10;

export const leisureLabel = (k: LeisureKind) =>
  LEISURE_LABEL.find(([kind]) => kind === k)?.[1] ?? k;

// 업종 그림 배경. 사진이 없을 때 쓴다(크림 바탕에 어울리는 옅은 색)
export const LEISURE_WASH: Record<LeisureKind, string> = {
  pc_room: "#E3E9F4",
  karaoke: "#F4E3EA",
  board_game: "#EAF0E1",
  escape_room: "#ECE6F4",
  billiards: "#E1F0EC",
  bowling: "#F6E9D8",
};

export function tooWide(b: BBox): boolean {
  return b[2] - b[0] > LEISURE_MAX_SPAN || b[3] - b[1] > LEISURE_MAX_SPAN;
}

export function bboxCenter(b: BBox): { lat: number; lng: number } {
  return { lat: (b[1] + b[3]) / 2, lng: (b[0] + b[2]) / 2 };
}

// 찾은 뒤 지도를 꽤 옮겼거나(가운데가 화면 1/4 넘게 이동) 확대·축소했으면 "이 지역에서 다시 찾기"를 보인다
export function movedAway(searched: BBox, now: BBox): boolean {
  const w = searched[2] - searched[0];
  const h = searched[3] - searched[1];
  const a = bboxCenter(searched);
  const b = bboxCenter(now);
  const moved = Math.abs(a.lng - b.lng) > w / 4 || Math.abs(a.lat - b.lat) > h / 4;
  const ratio = (now[2] - now[0]) / (w || 1);
  return moved || ratio > 1.5 || ratio < 1 / 1.5;
}

// 화면 가운데에서의 거리 "350m", "1.2km"
export function distanceLabel(p: LeisurePlace, from: { lat: number; lng: number }): string {
  const r = Math.PI / 180;
  const a =
    Math.sin(((p.lat - from.lat) * r) / 2) ** 2 +
    Math.cos(from.lat * r) * Math.cos(p.lat * r) * Math.sin(((p.lng - from.lng) * r) / 2) ** 2;
  const m = 2 * 6371000 * Math.asin(Math.sqrt(a));
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)}m`;
  return `${(m / 1000).toFixed(1).replace(/\.0$/, "")}km`;
}

// "부산광역시 해운대구 구남로 1" → "해운대구 구남로 1"
export function shortAddress(address: string): string {
  return address.replace(/^부산(광역시)?\s+/, "");
}

// 목록 제목 줄. capped면 "30곳 이상"처럼 그 수보다 더 있을 수 있다고 쓴다(거르기 전 검색이 45개를 넘었다는 뜻)
export function totalLabel(total: number, capped: boolean): string {
  return capped ? `${total}곳 이상` : `${total}곳`;
}

// 받침에 따라 조사를 붙인다. josa("PC방", "이", "가") → "PC방이", josa("방탈출카페", "은", "는") → "방탈출카페는"
// 한글이 아닌 글자로 끝나면 받침이 없는 것으로 본다
export function josa(word: string, withFinal: string, withoutFinal: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  const final = code >= 0 && code <= 11171 && code % 28 !== 0;
  return `${word}${final ? withFinal : withoutFinal}`;
}
