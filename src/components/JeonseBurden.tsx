import React, { useEffect, useId, useState } from "react";
import { View } from "react-native";
import Svg, {
  Defs,
  Line,
  Pattern,
  Rect,
  Text as SvgText,
} from "react-native-svg";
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
  useDelayed,
  useGrow,
} from "./calcKit";
import { parseAmount } from "../state/rentBurden";
import { CONTRACT_MONTHS, LOAN_RATE, jeonseFill } from "../state/homeCalc";

// 전세 매물의 "전세 부담". 시안 A "보증금 채우기":
// 보증금을 내 돈과 전세대출로 나눈 막대 하나로, 얼마를 빌려야 하고 매달 이자가 얼마인지 보여 준다
export type JeonseBase = { deposit: number; label: string } | null;

const CASH_STEP = 10_000_000;
const DEPOSIT_STEP = 20_000_000;

// 1억 7,000만 / 3,000만 처럼 억·만 단위로
export function eokMan(won: number) {
  const m = Math.round(won / MAN);
  const eok = Math.floor(m / 10000);
  const rest = m % 10000;
  if (!eok) return `${rest.toLocaleString("ko-KR")}만`;
  return rest ? `${eok}억 ${rest.toLocaleString("ko-KR")}만` : `${eok}억`;
}

export function JeonseBurden({
  base,
  visible = true,
  wide = false,
}: {
  base: JeonseBase;
  visible?: boolean;
  wide?: boolean;
}) {
  const median = base?.deposit ?? null;
  const [depositText, setDeposit] = useState(median ? man(median) : "");
  const [cashText, setCash] = useState("");
  const [rateText, setRate] = useState(String(LOAN_RATE));
  const [payText, setPay] = useState("");
  // 평형을 바꾸면 그 평형 보증금으로 다시 채운다
  useEffect(() => {
    setDeposit(median ? man(median) : "");
  }, [median]);

  const deposit = parseAmount(depositText, MAN);
  const cash = parseAmount(cashText, MAN);
  const rate = Number(rateText.replace(/[^0-9.]/g, "")) || 0;
  const pay = parseAmount(payText, MAN);
  const r = jeonseFill(deposit, cash, rate);
  const busy = useDelayed(
    `${deposit}|${cash}|${rate}|${pay}|${visible}`,
    !!r && visible,
  );

  return (
    <View style={{ paddingVertical: 8 }}>
      <Split
        wide={wide}
        inputs={
          <>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Field
                label="전세 보증금"
                a11y="전세금 (만 원)"
                value={depositText}
                onChange={setDeposit}
                suffix="만 원"
                placeholder="20,000"
              />
              <Field
                label="내가 가진 돈"
                a11y="가진 돈 (만 원)"
                value={cashText}
                onChange={setCash}
                suffix="만 원"
                placeholder="0"
              />
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Field
                label="전세대출 금리"
                a11y="대출 금리 (%)"
                value={rateText}
                onChange={setRate}
                suffix="%"
                placeholder="4"
              />
              <Field
                label="월급 (세후, 선택)"
                a11y="전세 부담 월급 (만 원)"
                value={payText}
                onChange={setPay}
                suffix="만 원"
                placeholder="250"
              />
            </View>
            <T size={13} color={C.light}>
              {base
                ? `${base.label} ${man(base.deposit)}만 원을 넣었어요. 내 조건으로 바꿔 보세요`
                : "살고 싶은 집의 전세 보증금과 내가 가진 돈을 넣어 보세요"}
            </T>
          </>
        }
        result={
          !r ? (
            <Empty text="전세 보증금을 넣으면 내 돈과 대출로 어떻게 채우는지 보여 드려요" />
          ) : busy ? (
            <Calculating />
          ) : (
            <FillCard
              r={r}
              deposit={deposit}
              cash={cash}
              rate={rate}
              pay={pay}
              onCash={(won) => setCash(man(won))}
              onDeposit={(won) => setDeposit(man(won))}
            />
          )
        }
        note={
          <T size={12} color={C.light}>
            보증금 중 내 돈으로 못 채운 만큼을 전세대출로 보고 이자만 쳤어요.
            금리는 임시값이고, 실제 대출 한도와 보증료는 은행마다 달라요
          </T>
        }
      />
    </View>
  );
}

type Fill = NonNullable<ReturnType<typeof jeonseFill>>;

function FillCard({
  r,
  deposit,
  cash,
  rate,
  pay,
  onCash,
  onDeposit,
}: {
  r: Fill;
  deposit: number;
  cash: number;
  rate: number;
  pay: number;
  onCash: (won: number) => void;
  onDeposit: (won: number) => void;
}) {
  const ifs: WhatIfOption[] = [];
  if (r.loan > 0) {
    const n = jeonseFill(deposit, cash + CASH_STEP, rate)!;
    ifs.push({
      label: `내 돈 ${man(CASH_STEP)}만 원 더 있으면`,
      result: `이자 ${manOne(n.monthly)}만`,
      change: `매달 ${manOne(r.monthly - n.monthly)}만 원 줄어요`,
      onPress: () => onCash(cash + CASH_STEP),
    });
    if (deposit > DEPOSIT_STEP) {
      const d = jeonseFill(deposit - DEPOSIT_STEP, cash, rate)!;
      ifs.push({
        label: `보증금 ${man(DEPOSIT_STEP)}만 원 낮은 집이면`,
        result: `이자 ${manOne(d.monthly)}만`,
        change: `매달 ${manOne(r.monthly - d.monthly)}만 원 줄어요`,
        onPress: () => onDeposit(deposit - DEPOSIT_STEP),
      });
    }
  }
  return (
    <Appear>
      <View style={card} accessibilityLabel="전세 보증금 채우기">
        {r.loan === 0 ? (
          <>
            <T size={17} bold>
              내 돈으로 보증금을{"\n"}다 채울 수 있어요
            </T>
            <T size={14} color={C.muted}>
              전세대출이 없어서 매달 나가는 이자가 없어요
            </T>
          </>
        ) : (
          <>
            <View style={[s.row, { gap: 0, flexWrap: "wrap" }]}>
              <T size={17} bold>
                {`${eokMan(deposit)} 원 중 `}
              </T>
              <T size={17} bold color={C.rise}>
                {`${eokMan(r.loan)} 원`}
              </T>
              <T size={17} bold>
                을
              </T>
            </View>
            <T size={17} bold>
              빌려야 해요
            </T>
          </>
        )}
        <FillBar own={r.own} loan={r.loan} deposit={deposit} />
        {r.loan > 0 && (
          <>
            <Row label="매달 이자">
              <T size={14} bold>
                {manOne(r.monthly)}만 원
              </T>
            </Row>
            <View
              style={[
                s.between,
                { paddingVertical: 8, borderTopWidth: 1, borderColor: C.rule },
              ]}
            >
              <View style={[s.row, { gap: 0 }]}>
                <T size={14} color={C.muted}>
                  {"보증금 중 "}
                </T>
                <Highlight>
                  <T size={14} color={C.ink}>
                    전세대출
                  </T>
                </Highlight>
              </View>
              <T size={14} bold>
                {Math.round(r.loanShare * 100)}%
              </T>
            </View>
            <Row label={`${CONTRACT_MONTHS / 12}년 계약이면 이자`}>
              <T size={14} bold>
                {man(r.contract)}만 원
              </T>
            </Row>
            {pay > 0 && (
              <Row label={`월급 ${man(pay)}만 원 중 이자`}>
                <T size={14} bold>
                  {Math.round((r.monthly / pay) * 100)}%
                </T>
              </Row>
            )}
          </>
        )}
      </View>
      <WhatIf options={ifs} />
    </Appear>
  );
}

// 가로 막대 하나. 왼쪽 내 돈은 남색으로 채우고, 오른쪽 전세대출은 빗금. 왼쪽부터 차오른다
function FillBar({
  own,
  loan,
  deposit,
}: {
  own: number;
  loan: number;
  deposit: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const grow = useGrow(`${own}|${loan}`);
  const W = 280;
  const inner = W - 2;
  const ownW = (inner * own) / deposit;
  const loanW = (inner * loan) / deposit;
  // 내 돈이 먼저 차고, 그 뒤에 대출이 이어서 찬다
  const filled = (ownW + loanW) * grow;
  const shownOwn = Math.min(filled, ownW);
  const shownLoan = Math.max(0, filled - ownW);
  return (
    <View style={{ alignItems: "center", marginVertical: 8 }}>
      <Svg
        width="100%"
        height={78}
        viewBox={`0 0 ${W} 78`}
        accessibilityLabel={`보증금 ${eokMan(deposit)} 원 중 내 돈 ${eokMan(own)} 원, 전세대출 ${eokMan(loan)} 원`}
      >
        <Defs>
          <Pattern
            id={`${id}h`}
            width={6}
            height={6}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <Rect width={6} height={6} fill={C.surface} />
            <Line
              x1={0}
              y1={0}
              x2={0}
              y2={6}
              stroke={C.ink}
              strokeWidth={1.2}
            />
          </Pattern>
        </Defs>
        <SvgText x={0} y={12} fontSize={12} fill={C.muted} fontFamily={FONT}>
          {`내 돈 ${eokMan(own)}`}
        </SvgText>
        <SvgText
          x={W}
          y={12}
          fontSize={12}
          fill={C.muted}
          textAnchor="end"
          fontFamily={FONT}
        >
          {`전세대출 ${eokMan(loan)}`}
        </SvgText>
        <Rect
          x={1}
          y={22}
          width={inner}
          height={32}
          rx={4}
          fill={C.surface}
          stroke={C.rule}
          strokeWidth={1}
        />
        {shownLoan > 0 && (
          <Rect
            x={1 + ownW}
            y={22}
            width={shownLoan}
            height={32}
            rx={4}
            fill={`url(#${id}h)`}
            stroke={C.ink}
            strokeWidth={1.5}
          />
        )}
        {shownOwn > 0 && (
          <Rect
            x={1}
            y={22}
            width={shownOwn}
            height={32}
            rx={4}
            fill={C.ink}
            stroke={C.ink}
            strokeWidth={1.5}
          />
        )}
        <SvgText
          x={W / 2}
          y={72}
          fontSize={12}
          fill={C.light}
          textAnchor="middle"
          fontFamily={FONT}
        >
          {`보증금 ${eokMan(deposit)} 원`}
        </SvgText>
      </Svg>
    </View>
  );
}
