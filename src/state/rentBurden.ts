// 단지 상세 "월세 부담". 월세 모드에서 대출 계산기 대신 보여 준다. 화면과 떨어진 순수 계산만 둔다.

// 2026년 최저임금(시간당, 원). 해마다 이 값만 바꾼다
export const MIN_WAGE = 10320;
export const MIN_WAGE_YEAR = 2026;
// 하루 근무 시간과 한 달 일수. 링은 30칸이다
export const HOURS_PER_DAY = 8;
export const DAYS_PER_MONTH = 30;
export const WORK_DAYS_PER_WEEK = 5;
// 흔히 쓰는 주거비 권장선(%)
export const RECOMMENDED_RATIO = 30;
// 결과를 보여 주기 전 일부러 두는 로딩 시간(ms)
export const RESULT_DELAY_MS = 500;
// 월급 빠른 선택 칩(만 원)
export const PAY_CHIPS = [200, 250, 300, 400] as const;

const one = (v: number) => Math.round(v * 10) / 10;

// 시급으로 월세를 모으려면 몇 시간·며칠 일해야 하는지. rent·wage는 원 단위
export function hourlyBurden(rent: number, wage: number) {
  if (rent <= 0 || wage <= 0) return null;
  const totalMinutes = Math.round((rent / wage) * 60);
  const hours = totalMinutes / 60;
  const days = one(hours / HOURS_PER_DAY);
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
    days,
    weeks: one(days / WORK_DAYS_PER_WEEK),
    // 링을 넘으면 꽉 채우고 "30일+"로 쓴다
    overMonth: days > DAYS_PER_MONTH,
  };
}

// 월급 중 월세 비율. rent·pay는 원 단위, 남는 돈도 원
export function salaryBurden(rent: number, pay: number) {
  if (rent <= 0 || pay <= 0) return null;
  const share = Math.min(rent / pay, 1);
  const percent = Math.round((rent / pay) * 100);
  return {
    share,
    percent,
    left: Math.max(pay - rent, 0),
    // 권장선보다 몇 %p 높은지(+)·낮은지(-)
    diff: percent - RECOMMENDED_RATIO,
  };
}

// 링 칸 i(0부터)가 얼마나 찼는지 0~1
export function dayFill(days: number, i: number) {
  return Math.max(0, Math.min(1, days - i));
}

// "75", "75만", "1,200,000" 같은 입력을 원으로. 만 원 단위 입력이면 unit=10000
export function parseAmount(text: string, unit: 1 | 10000): number {
  const n = Number(text.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * unit) : 0;
}
