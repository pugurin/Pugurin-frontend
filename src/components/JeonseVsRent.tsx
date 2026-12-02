import React, { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Svg, { Rect, Text as SvgText } from "react-native-svg";
import { C, FONT } from "../theme/tokens";
import { Highlight, T, s } from "./ui";
import {
  Appear,
  Calculating,
  Empty,
  Field,
  MAN,
  Row,
  Split,
  WhatIf,
  type WhatIfOption,
  card,
  man,
  manOne,
  one,
  useDelayed,
  useGrow,
} from "./calcKit";
import { parseAmount } from "../state/rentBurden";
import { LOAN_RATE, SAVING_RATE, jeonseVsRent } from "../state/homeCalc";

// 전세·월세 칸에 미리 넣을 값(원)과 출처 문구
export type CompareBase = {
  jeonse: number | null;
  deposit: number | null;
  rent: number | null;
  label: string;
} | null;

const CASH_STEP = 10_000_000;
const RATE_STEP = 0.5;
const rate = (text: string) => {
  const n = Number(text.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const fill = (won: number | null | undefined) => (won ? man(won) : "");

// "내 집 계산"의 전세 vs 월세. 같은 집을 전세·월세로 살 때 매달 실제로 나가는 돈을 비교한다
export function JeonseVsRent({
  base,
  loading = false,
  visible = true,
  wide = false,
}: {
  base: CompareBase;
  // 단지 상세에서 반대 거래 통계를 불러오는 중
  loading?: boolean;
  visible?: boolean;
  wide?: boolean;
}) {
  const [jeonseText, setJeonseText] = useState(fill(base?.jeonse));
  const [depositText, setDepositText] = useState(fill(base?.deposit));
  const [rentText, setRentText] = useState(fill(base?.rent));
  // 사용자가 직접 고친 칸. 늦게 온 시세는 이 칸을 덮어쓰지 않는다
  const touched = useRef(new Set<string>());
  const typed = (k: string, set: (v: string) => void) => (v: string) => {
    touched.current.add(k);
    set(v);
  };
  const setJeonse = typed("jeonse", setJeonseText);
  const setDeposit = typed("deposit", setDepositText);
  const setRent = typed("rent", setRentText);
  const [cashText, setCash] = useState("");
  const [loanText, setLoan] = useState(String(LOAN_RATE));
  const [savingText, setSaving] = useState(String(SAVING_RATE));
  // 시세가 오면 아직 손대지 않은 칸만 채운다. 시세가 없으면 칸을 비우지 않는다
  useEffect(() => {
    if (!base) return;
    const t = touched.current;
    if (!t.has("jeonse") && base.jeonse) setJeonseText(fill(base.jeonse));
    if (!t.has("deposit") && base.deposit) setDepositText(fill(base.deposit));
    if (!t.has("rent") && base.rent) setRentText(fill(base.rent));
  }, [base?.jeonse, base?.deposit, base?.rent]);

  const v = {
    jeonse: parseAmount(jeonseText, MAN),
    deposit: parseAmount(depositText, MAN),
    rent: parseAmount(rentText, MAN),
    cash: parseAmount(cashText, MAN),
    loanRate: rate(loanText),
    savingRate: rate(savingText),
  };
  const r = jeonseVsRent(v);
  const busy = useDelayed(`${JSON.stringify(v)}|${visible}`, !!r && visible);

  return (
    <Split
      wide={wide}
      inputs={
        <>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Field
              label="전세 보증금"
              a11y="전세 보증금 (만 원)"
              value={jeonseText}
              onChange={setJeonse}
              suffix="만 원"
              placeholder="20,000"
            />
            <Field
              label="내가 가진 돈"
              a11y="내가 가진 돈 (만 원)"
              value={cashText}
              onChange={setCash}
              suffix="만 원"
              placeholder="0"
            />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Field
              label="월세 보증금"
              a11y="월세 보증금 (만 원)"
              value={depositText}
              onChange={setDeposit}
              suffix="만 원"
              placeholder="2,000"
            />
            <Field
              label="월세"
              a11y="비교할 월세 (만 원)"
              value={rentText}
              onChange={setRent}
              suffix="만 원"
              placeholder="50"
            />
          </View>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Field
              label="전세대출 금리"
              a11y="전세대출 금리 (%)"
              value={loanText}
              onChange={setLoan}
              suffix="%"
              placeholder="4"
            />
            <Field
              label="예금 금리"
              a11y="예금 금리 (%)"
              value={savingText}
              onChange={setSaving}
              suffix="%"
              placeholder="3"
            />
          </View>
          <T size={13} color={C.light}>
            {loading
              ? "이 평형 전세·월세 시세를 불러오는 중…"
              : base
                ? `${base.label}을 넣었어요. 내 조건으로 바꿔 보세요`
                : "같은 집의 전세 보증금과 월세 조건을 넣어 보세요"}
          </T>
        </>
      }
      result={
        !r ? (
          <Empty text="전세 보증금과 월세를 넣으면 매달 어느 쪽이 덜 나가는지 보여 드려요" />
        ) : busy ? (
          <Calculating />
        ) : (
          <CompareCard
            r={r}
            v={v}
            onCash={(won) => setCash(man(won))}
            onLoan={(p) => setLoan(String(p))}
          />
        )
      }
      note={
        <T size={12} color={C.light}>
          보증금 중 내 돈으로 못 채운 만큼은 대출 이자, 낸 만큼은 못 받는 예금
          이자로 쳤어요. 금리는 임시값이고 관리비·세금은 빼고 계산했어요
        </T>
      }
    />
  );
}

type Result = NonNullable<ReturnType<typeof jeonseVsRent>>;
type Input = Parameters<typeof jeonseVsRent>[0];

function CompareCard({
  r,
  v,
  onCash,
  onLoan,
}: {
  r: Result;
  v: Input;
  onCash: (won: number) => void;
  onLoan: (percent: number) => void;
}) {
  // 두 쪽 차이가 얼마나 줄거나 느는지
  const gap = (n: Result) => {
    const d = Math.abs(r.diff) - Math.abs(n.diff);
    return d >= 0
      ? `차이가 ${manOne(d)}만 원 줄어요`
      : `차이가 ${manOne(-d)}만 원 늘어요`;
  };
  const preview = (x: Result) =>
    x.cheaper === "same"
      ? "같아요"
      : `${x.cheaper === "rent" ? "월세" : "전세"} ${manOne(Math.abs(x.diff))}만 원 덜`;
  const ifs: WhatIfOption[] = [];
  // 내 돈이 이미 두 보증금을 다 채우면 더 있어도 달라지지 않아 빼 둔다
  if (v.cash < Math.max(v.jeonse, v.deposit)) {
    const n = jeonseVsRent({ ...v, cash: v.cash + CASH_STEP })!;
    ifs.push({
      label: `내 돈 ${man(CASH_STEP)}만 원 더 있으면`,
      result: preview(n),
      change: gap(n),
      onPress: () => onCash(v.cash + CASH_STEP),
    });
  }
  if (v.loanRate > RATE_STEP) {
    const next = one(v.loanRate - RATE_STEP);
    const n = jeonseVsRent({ ...v, loanRate: next })!;
    ifs.push({
      label: `대출금리 ${RATE_STEP}%p 내리면`,
      result: preview(n),
      change: gap(n),
      onPress: () => onLoan(next),
    });
  }
  const word = r.cheaper === "rent" ? "월세" : "전세";
  return (
    <Appear>
      <View style={card} accessibilityLabel="전세와 월세 한 달 비용 비교">
        {r.cheaper === "same" ? (
          <T size={17} bold>
            이 조건이면 전세와 월세가{"\n"}매달 드는 돈이 같아요
          </T>
        ) : (
          <>
            <View style={[s.row, { gap: 0, flexWrap: "wrap" }]}>
              <T size={17} bold>
                이 조건이면{" "}
              </T>
              <Highlight>
                <T size={17} bold>
                  {word}
                </T>
              </Highlight>
              <T size={17} bold>
                가
              </T>
            </View>
            <View style={[s.row, { gap: 0, flexWrap: "wrap" }]}>
              <T size={17} bold>
                매달{" "}
              </T>
              <T size={17} bold color={C.fall}>
                {manOne(Math.abs(r.diff))}만 원
              </T>
              <T size={17} bold>
                {" "}
                덜 들어요
              </T>
            </View>
          </>
        )}
        <CostBars r={r} />
        <Row label="전세 한 달 비용">
          <T size={14} bold>
            {manOne(r.jeonseCost)}만 원
          </T>
        </Row>
        <Row label="월세 한 달 비용">
          <T size={14} bold>
            {manOne(r.rentCost)}만 원
          </T>
        </Row>
        <Row label="1년이면 차이">
          <T size={14} bold>
            {man(Math.abs(r.diff) * 12)}만 원
          </T>
        </Row>
      </View>
      <WhatIf options={ifs} />
    </Appear>
  );
}

// 가로 막대 두 개. 덜 드는 쪽은 남색으로 채우고, 더 드는 쪽은 테두리만. 왼쪽부터 자라난다
function CostBars({ r }: { r: Result }) {
  const grow = useGrow(`${r.jeonseCost}|${r.rentCost}`);
  const max = Math.max(r.jeonseCost, r.rentCost, 1);
  const W = 280;
  const bars = [
    ["전세", r.jeonseCost, r.cheaper !== "rent"],
    ["월세", r.rentCost, r.cheaper !== "jeonse"],
  ] as const;
  return (
    <View style={{ alignItems: "center", marginVertical: 8 }}>
      <Svg
        width="100%"
        height={108}
        viewBox={`0 0 ${W} 108`}
        accessibilityLabel={`전세 월 ${manOne(r.jeonseCost)}만 원, 월세 월 ${manOne(r.rentCost)}만 원`}
      >
        {bars.map(([label, cost, cheap], i) => {
          const y = i * 54;
          const w = Math.max(4, ((W - 2) * cost * grow) / max);
          return (
            <React.Fragment key={label}>
              <SvgText
                x={0}
                y={y + 13}
                fontSize={12}
                fill={C.muted}
                fontFamily={FONT}
              >
                {label}
              </SvgText>
              <SvgText
                x={W}
                y={y + 13}
                fontSize={12}
                fontWeight="700"
                fill={C.ink}
                textAnchor="end"
                fontFamily="Pretendard-Bold"
              >
                {`월 ${manOne(cost * grow)}만 원`}
              </SvgText>
              <Rect
                x={1}
                y={y + 20}
                width={w}
                height={22}
                rx={4}
                fill={cheap ? C.ink : C.surface}
                stroke={C.ink}
                strokeWidth={1.5}
              />
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
}
