// 풀린 색. 크림 종이 바탕 + 남색 잉크 + 머스터드 형광펜.
// - 선택 상태(탭·칩·마커)는 남색 하나로 칠한다
// - 머스터드는 용어·형광펜 전용. 선택이나 경고에 쓰지 않는다
// - 오르내림 색(rise·fall)은 숫자·그래프·화살표에만 쓰고 화면 배경에는 쓰지 않는다
export const C = {
  bg: "#FBF4E2",
  bg2: "#F4EAD0",
  surface: "#FFFFFF",
  rule: "#E6DCC2",
  ink: "#2E2F4F",
  ink2: "#3E3F5E",
  muted: "#5B5C78",
  light: "#8D8EA6",
  disabled: "#BDB9AA",
  primary: "#2E2F4F",
  // 용어 형광펜
  mustard: "#F0A93A",
  mustardWash: "#FBE2B0",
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
  // 시세 등락: 오르면 적갈색, 내리면 남청색 (국내 빨강·파랑 관례를 차분하게)
  rise: "#B5533C",
  fall: "#3F6497",
};
export const FONT = "Pretendard";
// 남색 얇은 테두리. 지도 위 버튼·칩·마커처럼 손으로 누르는 것에 쓴다
export const LINE = { borderWidth: 1.5, borderColor: C.ink } as const;
