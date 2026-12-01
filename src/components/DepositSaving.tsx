import React, { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Text as SvgText } from "react-native-svg";
import { C, FONT } from "../theme/tokens";
import { Chip, T, s } from "./ui";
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
  useDelayed,
  useGrow,
} from "./calcKit";
import { parseAmount } from "../state/rentBurden";
import { MAX_SAVE_MONTHS, SAVE_CHIPS, savingPlan } from "../state/homeCalc";

export type DepositBase = { amount: number; label: string } | null;

const SAVE_STEP = 100_000;
const TARGET_STEP = 5_000_000;
const PER_ROW = 12;

// "내 집 계산"의 보증금 모으기. 목표 보증금까지 몇 달 모아야 하는지 한 달 = 점 하나로 보여 준다
export function DepositSaving({
  base,
  visible = true,
  wide = false,
}: {
  base: DepositBase;
  visible?: boolean;
  wide?: boolean;
}) {
  const [targetText, setTarget] = useState(base ? man(base.amount) : "");
  const [savedText, setSaved] = useState("");
  const [monthlyText, setMonthly] = useState("");
  useEffect(() => {
    setTarget(base ? man(base.amount) : "");
  }, [base?.amount]);

  const target = parseAmount(targetText, MAN);
  const saved = parseAmount(savedText, MAN);
  const monthly = parseAmount(monthlyText, MAN);
  const plan = savingPlan(target, saved, monthly);
  const busy = useDelayed(
    `${target}|${saved}|${monthly}|${visible}`,
    !!plan && visible,
  );

  return (
    <Split
      wide={wide}
      inputs={
        <>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Field
              label="목표 보증금"
              a11y="목표 보증금 (만 원)"
              value={targetText}
              onChange={setTarget}
              suffix="만 원"
              placeholder="2,000"
            />
            <Field
              label="지금 모은 돈"
              a11y="지금 모은 돈 (만 원)"
              value={savedText}
              onChange={setSaved}
              suffix="만 원"
              placeholder="0"
            />
          </View>
          <Field
            label="한 달 저축"
            a11y="한 달 저축 (만 원)"
            value={monthlyText}
            onChange={setMonthly}
            suffix="만 원"
            placeholder="80"
          />
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {SAVE_CHIPS.map((v) => (
              <Chip
                key={v}
                selected={monthly === v * MAN}
                onPress={() => setMonthly(String(v))}
              >
                {`${v}만`}
              </Chip>
            ))}
          </View>
          {base && (
            <T size={13} color={C.light}>
              {`${base.label} ${man(base.amount)}만 원을 목표로 넣었어요`}
            </T>
          )}
        </>
      }
      result={
        !plan ? (
          <Empty text="목표 보증금과 한 달 저축액을 넣으면 언제 모이는지 보여 드려요" />
        ) : busy ? (
          <Calculating />
        ) : plan.done ? (
          <Appear>
            <View style={card} accessibilityLabel="보증금 모으기 결과">
              <T size={17} bold>
                벌써 목표만큼 모였어요
              </T>
              <T size={14} color={C.muted}>
                {`목표보다 ${man(saved - target)}만 원 더 있어요`}
              </T>
            </View>
          </Appear>
        ) : (
          <PlanCard
            plan={plan}
            target={target}
            saved={saved}
            monthly={monthly}
            onMonthly={(won) => setMonthly(man(won))}
            onTarget={(won) => setTarget(man(won))}
          />
        )
      }
      note={
        <T size={12} color={C.light}>
          이자는 빼고 계산했어요. 점 하나가 한 달이에요
        </T>
      }
    />
  );
}

type Plan = Extract<
  NonNullable<ReturnType<typeof savingPlan>>,
  { done: false }
>;

function PlanCard({
  plan,
  target,
  saved,
  monthly,
  onMonthly,
  onTarget,
}: {
  plan: Plan;
  target: number;
  saved: number;
  monthly: number;
  onMonthly: (won: number) => void;
  onTarget: (won: number) => void;
}) {
  const ifs: WhatIfOption[] = [];
  {
    const n = savingPlan(target, saved, monthly + SAVE_STEP)!;
    const m = n.done ? 0 : n.months;
    ifs.push({
      label: `한 달 ${man(SAVE_STEP)}만 원 더 모으면`,
      result: `${m}개월`,
      change: `${plan.months - m}개월 빨라요`,
      onPress: () => onMonthly(monthly + SAVE_STEP),
    });
  }
  if (target - TARGET_STEP > saved) {
    const n = savingPlan(target - TARGET_STEP, saved, monthly)!;
    const m = n.done ? 0 : n.months;
    ifs.push({
      label: `목표 ${man(TARGET_STEP)}만 원 낮추면`,
      result: `${m}개월`,
      change: `${plan.months - m}개월 빨라요`,
      onPress: () => onTarget(target - TARGET_STEP),
    });
  }
  return (
    <Appear>
      <View style={card} accessibilityLabel="보증금 모으기 결과">
        <T size={17} bold>
          한 달 {man(monthly)}만 원씩
        </T>
        <T size={17} bold>
          {plan.months > MAX_SAVE_MONTHS
            ? `${plan.months}개월, 5년 넘게 모아야 해요`
            : `${plan.months}개월 모으면 돼요`}
        </T>
        <MonthDots filled={plan.filled} months={plan.months} />
        <Row label="남은 돈">
          <T size={14} bold>
            {man(target - saved)}만 원
          </T>
        </Row>
        <Row label="도착 예상">
          <T size={14} bold>
            {`${plan.arrive.year}년 ${plan.arrive.month}월`}
          </T>
        </Row>
      </View>
      <WhatIf options={ifs} />
    </Appear>
  );
}

// 한 줄 12칸 = 1년. 이미 모은 만큼은 남색, 앞으로 모을 달은 테두리. 하나씩 나타난다
function MonthDots({ filled, months }: { filled: number; months: number }) {
  const total = Math.min(filled + months, MAX_SAVE_MONTHS);
  const over = filled + months > MAX_SAVE_MONTHS;
  const shown = Math.ceil(total * useGrow(`${filled}|${months}`));
  const rows = Math.ceil(total / PER_ROW);
  const cell = 20;
  const left = 34;
  const W = left + PER_ROW * cell;
  const H = rows * cell + 4;
  return (
    <View style={{ alignItems: "center", marginVertical: 10, gap: 6 }}>
      <Svg
        width="100%"
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        accessibilityLabel={`모은 달 ${filled}칸, 남은 달 ${months}칸`}
      >
        {Array.from({ length: rows }, (_, r) => (
          <SvgText
            key={`y${r}`}
            x={0}
            y={r * cell + 14}
            fontSize={11}
            fill={C.light}
            fontFamily={FONT}
          >
            {`${r + 1}년`}
          </SvgText>
        ))}
        {Array.from({ length: shown }, (_, i) => {
          const cx = left + (i % PER_ROW) * cell + cell / 2;
          const cy = Math.floor(i / PER_ROW) * cell + cell / 2;
          const done = i < filled;
          return (
            <Circle
              key={i}
              cx={cx}
              cy={cy}
              r={7}
              fill={done ? C.ink : C.surface}
              stroke={C.ink}
              strokeWidth={1.5}
            />
          );
        })}
      </Svg>
      <View style={[s.row, { gap: 14 }]}>
        <View style={s.row}>
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              backgroundColor: C.ink,
            }}
          />
          <T size={13} color={C.muted}>
            모은 달
          </T>
        </View>
        <View style={s.row}>
          <View
            style={{
              width: 12,
              height: 12,
              borderRadius: 6,
              borderWidth: 1.5,
              borderColor: C.ink,
              backgroundColor: C.surface,
            }}
          />
          <T size={13} color={C.muted}>
            {over ? "앞으로 모을 달 (5년까지만)" : "앞으로 모을 달"}
          </T>
        </View>
      </View>
    </View>
  );
}
