// 풀린 색 (C안, colorhunt 464B71·118AB2·7CD5C7·F2F2ED).
// - 화면 바탕은 흰색, 카드·입력칸은 회백 면(face)으로 칠해 층을 나눈다
// - 선택 상태(탭·칩·마커)와 기본 버튼은 회남색(primary), 지도 마커와 링크·강조는 파랑(accent)
// - 파랑은 팔레트 118AB2보다 한 단계 진하게 쓴다. 흰 바탕 글자·파랑 칸 흰 글자 모두 4.5:1을 넘기려고
// - 민트는 강조 카드 면과 용어 형광펜 전용
// - 오르내림 색(rise·fall)은 숫자·그래프·화살표에만 쓰고 화면 배경에는 쓰지 않는다
export const C = {
  bg: "#FFFFFF",
  bg2: "#E9E9E3",
  surface: "#FFFFFF",
  rule: "#E4E4DD",
  ink: "#464B71",
  ink2: "#50557C",
  muted: "#6B6F8E",
  light: "#9B9EB5",
  disabled: "#C4C5CE",
  primary: "#464B71",
  // 카드·입력칸 면
  face: "#F2F2ED",
  // 지도 마커·링크·강조
  accent: "#0B7194",
  // 강조 카드 면과 용어 형광펜
  mint: "#7CD5C7",
  mintWash: "#E3F6F2",
  apartment: "#3E64A0",
  officetel: "#7B5A9E",
  villa: "#B0506B",
  land: "#4F7A3A",
  landWash: "#EEF3E9",
  // 적갈색: 오류·주의, 틀린 답, 직거래 표시 등
  brown: "#B02A22",
  green: "#3f9a3a",
  greenInk: "#2f7a2c",
  greenWash: "#ebf5e9",
  greenRule: "#b7dbb3",
  brownWash: "#FBE8E6",
  brownInk: "#831A14",
  // 시세 등락: 오르면 적갈색, 내리면 파랑 (국내 빨강·파랑 관례를 차분하게)
  rise: "#B5533C",
  fall: "#0B7194",
};
// 단지 비교 ①②③ 색. 파랑·주황·자홍은 색약이어도 서로 갈리고, 흰 글자를 얹어도 4.5:1을 넘긴다.
// 색만으로 구분하지 않도록 모양(원·네모·세모)도 함께 쓴다
export const COMPARE_COLORS = ["#0B7194", "#B34E00", "#A8326E"] as const;
export const FONT = "Pretendard";
// 옅은 테두리. 지도 위 버튼·칩처럼 손으로 누르는 것에 쓴다
export const LINE = { borderWidth: 1, borderColor: "#D5D6DF" } as const;
// 입력칸 테두리. 흰 바탕·회백 면 모두에서 3:1을 넘겨 누를 자리가 보이게 한다
export const INPUT_BORDER = "#868AA2";
