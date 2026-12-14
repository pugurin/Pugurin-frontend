// 광고 업체(애드핏·애드몹 등)를 정하기 전까지 광고창에 보여 줄 광고.
// - 맨 앞 다진(dagin.pro)은 실제로 홍보하는 광고다. 누르면 사이트를 연다
// - 나머지는 집을 알아보는 사람이 볼 법한 광고처럼 꾸민 견본이다. 광고주는 지어낸 이름이고 누를 수 없다
// 견본에는 실제 업체·상표 이름을 넣지 않는다. 광고 SDK를 붙이면 견본은 지운다.
export type SampleAd = {
  id: string;
  // 광고주 이름
  advertiser: string;
  // 로고 자리에 쓰는 한 글자와 바탕색. 흰 글자와 4.5:1을 넘기는 색만 쓴다
  mark: string;
  markColor: string;
  // 지도 광고창처럼 좁은 곳(폰 폭 375)에서도 한 줄에 들어가는 짧은 문구. 11자 안팎으로 쓴다
  title: string;
  // 시트처럼 넓은 곳에서만 보여 주는 설명
  body: string;
  // 누를 자리 문구
  cta: string;
  // 누르면 여는 주소. 없으면 견본이라 눌리지 않는다
  url?: string;
  // 로고 그림 주소. 없으면 mark 글자를 그린다
  logo?: string;
};

export const SAMPLE_ADS: SampleAd[] = [
  {
    id: "dagin",
    advertiser: "다진",
    mark: "다",
    markColor: "#4F46E5",
    title: "기업 분석, 쉬운 말로",
    body: "오늘 시장이 왜 움직였는지, 그 회사가 뭘 하는지 쉬운 말로 알려 줘요. 모의투자도 해 볼 수 있어요",
    cta: "둘러보기",
    url: "https://dagin.pro/",
    logo: "https://dagin.pro/icons/app-icon-192.png",
  },
  {
    id: "move",
    advertiser: "반짝이사",
    mark: "반",
    markColor: "#B34E00",
    title: "이사 견적 3곳 비교",
    body: "이사 날짜만 고르면 업체 견적을 한 번에 받아 볼 수 있어요",
    cta: "견적 받기",
  },
  {
    id: "clean",
    advertiser: "새집공방",
    mark: "새",
    markColor: "#0B7194",
    title: "입주 청소 10% 할인",
    body: "줄눈·새집증후군 시공까지 입주 전에 한 번에 끝내세요",
    cta: "알아보기",
  },
  {
    id: "rental",
    advertiser: "모아렌탈",
    mark: "모",
    markColor: "#2F7A2C",
    title: "새 집 가전 월 9,900원",
    body: "냉장고·세탁기·정수기를 묶으면 설치비가 없어요",
    cta: "구경하기",
  },
  {
    id: "registry",
    advertiser: "바른등기",
    mark: "바",
    markColor: "#A8326E",
    title: "등기 서류 체크리스트",
    body: "잔금 날 필요한 서류를 빠짐없이 챙기도록 정리해 드려요",
    cta: "무료 받기",
  },
];

// 전면 광고로 보여 주는 광고(다진)
export const INTERSTITIAL_AD_ID = "dagin";

// 지도 광고창이 다음 광고로 넘어가는 간격
export const AD_ROTATE_MS = 8000;
