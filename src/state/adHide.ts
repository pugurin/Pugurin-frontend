import AsyncStorage from "@react-native-async-storage/async-storage";
// 전면 광고 "오늘 하루 보지 않기". 누른 날짜(기기 시간 기준)를 저장하고, 같은 날이면 띄우지 않는다
// storage.ts는 expo-crypto를 불러와서, 지도 화면이 쓰는 이 파일은 AsyncStorage를 직접 쓴다
const KEY = "pugurin.ad_interstitial_hidden_on";

// 기기 시간대의 날짜. 자정이 지나면 다시 보인다
export function localDay(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

export async function interstitialHiddenToday(now?: Date): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEY)) === localDay(now);
  } catch {
    return false;
  }
}

export const hideInterstitialToday = (now?: Date) =>
  AsyncStorage.setItem(KEY, localDay(now)).catch(() => {});
