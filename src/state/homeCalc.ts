// "내 집 계산" 탭의 전세 vs 월세 · 보증금 모으기. 화면과 떨어진 순수 계산만 둔다. 금액은 원 단위

// 임시 금리(%). 실제 상품 금리 조회는 하지 않는다
export const LOAN_RATE = 4.0;
export const SAVING_RATE = 3.0;
// 한 달 저축 빠른 선택 칩(만 원)
export const SAVE_CHIPS = [50, 80, 100, 150] as const;
// 점은 한 달에 하나. 이보다 길면 "5년+"
export const MAX_SAVE_MONTHS = 60;
// 이보다 길면 도착 연·월을 셈하지 않고 "50년 넘게"로 쓴다(아주 큰 수에서 날짜가 깨지지 않게)
export const LONG_SAVE_MONTHS = 600;

// 보증금을 묶어 두는 한 달 비용. 내 돈으로 못 채운 만큼은 대출 이자, 낸 만큼은 못 받는 예금 이자
export function depositMonthlyCost(
  deposit: number,
  cash: number,
  loanRate: number,
  savingRate: number,
) {
  const own = Math.min(Math.max(cash, 0), deposit);
  const loan = deposit - own;
  return Math.round((loan * loanRate + own * savingRate) / 100 / 12);
}

// 같은 집을 전세로 살 때와 월세로 살 때 매달 실제로 나가는 돈
export function jeonseVsRent(v: {
  jeonse: number;
  deposit: number;
  rent: number;
  cash: number;
  loanRate: number;
  savingRate: number;
}) {
  if (v.jeonse <= 0 || v.rent <= 0) return null;
  const jeonseCost = depositMonthlyCost(
    v.jeonse,
    v.cash,
    v.loanRate,
    v.savingRate,
  );
  const rentCost =
    v.rent + depositMonthlyCost(v.deposit, v.cash, v.loanRate, v.savingRate);
  const diff = jeonseCost - rentCost;
  return {
    jeonseCost,
    rentCost,
    diff,
    cheaper: diff > 0 ? "rent" : diff < 0 ? "jeonse" : "same",
  } as const;
}

export type SavingPlan =
  | { done: true }
  | {
      done: false;
      months: number;
      // 이미 모은 돈을 한 달 저축액으로 환산한 달 수
      filled: number;
      // 50년 넘게 걸리면 null
      arrive: { year: number; month: number } | null;
    };

// 목표 보증금까지 몇 달 모아야 하는지와 도착 예상 연·월
export function savingPlan(
  target: number,
  saved: number,
  monthly: number,
  now: Date = new Date(),
): SavingPlan | null {
  if (target <= 0) return null;
  if (saved >= target) return { done: true };
  if (monthly <= 0) return null;
  const months = Math.ceil((target - Math.max(saved, 0)) / monthly);
  const at =
    months > LONG_SAVE_MONTHS
      ? null
      : new Date(now.getFullYear(), now.getMonth() + months, 1);
  return {
    done: false,
    months,
    filled: Math.floor(Math.max(saved, 0) / monthly),
    arrive: at ? { year: at.getFullYear(), month: at.getMonth() + 1 } : null,
  };
}

// 전세 부담: 보증금 중 내 돈으로 못 채운 만큼을 전세대출로 보고 매달 내는 이자(원)
export function jeonseInterest(
  deposit: number,
  cash: number,
  loanRate: number,
) {
  const loan = Math.max(deposit - Math.max(cash, 0), 0);
  return { loan, monthly: Math.round((loan * loanRate) / 100 / 12) };
}

// 2년 계약 기준
export const CONTRACT_MONTHS = 24;

// 전세 보증금을 내 돈과 전세대출로 나눈다. 비율은 0~1
export function jeonseFill(deposit: number, cash: number, loanRate: number) {
  if (deposit <= 0) return null;
  const own = Math.min(Math.max(cash, 0), deposit);
  const { loan, monthly } = jeonseInterest(deposit, cash, loanRate);
  return {
    own,
    loan,
    loanShare: loan / deposit,
    monthly,
    contract: monthly * CONTRACT_MONTHS,
  };
}
