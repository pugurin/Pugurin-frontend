import React, { useEffect, useId, useState } from "react";
import { View } from "react-native";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  Path,
  Pattern,
  Polyline,
  Rect,
  Text as SvgText,
} from "react-native-svg";
import { C, FONT } from "../theme/tokens";
import { Chip, Highlight, T, s } from "./ui";
import {
  Appear,
  Calculating,
  Empty,
  Field,
  MAN,
  Row,
  Segmented,
  Split,
  WhatIf,
  type WhatIfOption,
  card,
  man,
  one,
  useDelayed,
  useGrow,
} from "./calcKit";
import {
  DAYS_PER_MONTH,
  HOURS_PER_DAY,
  MIN_WAGE,
  MIN_WAGE_YEAR,
  PAY_CHIPS,
  RECOMMENDED_RATIO,
  WORK_DAYS_PER_WEEK,
  dayFill,
  hourlyBurden,
  parseAmount,
  salaryBurden,
} from "../state/rentBurden";

type Mode = "hour" | "month";
// 결과 카드가 쓰는 "한 달 주거비"와 첫 번째 "이렇게 바꾸면?" 후보
type Cost = {
  // 한 달 월세(원)
  amount: number;
  // 그 돈을 줄이는 방법. 누르면 입력칸이 바뀐다
  lower: { label: string; amount: number; apply: () => void } | null;
};

// "내 집 계산"의 월세 부담. 접기·전환은 HomeCalc가 맡는다.
// 시급 탭: 최저임금으로 월세를 모으려면 며칠 일해야 하는지 한 달 근무일 22일 링으로.
// 월급 탭: 세후 월급 중 월세 몫을 파이로. 시안 docs/design/rent-ratio/layouts.html
// base: 월세 칸에 미리 넣을 값(원)과 그 출처 문구. 없으면 사용자가 직접 넣는다
export type RentBase = { rent: number; label: string } | null;
// standalone: 메뉴바 "내 집 계산" 탭처럼 단지 없이 쓸 때(안내 문구만 다르다)
export function RentBurden({
  base,
  standalone = false,
  visible = true,
  wide = false,
}: {
  base: RentBase;
  standalone?: boolean;
  // 다른 칸을 보고 있으면 false. 다시 보일 때 로딩부터 다시 보여 준다
  visible?: boolean;
  // 넓은 화면이면 입력과 결과를 나란히
  wide?: boolean;
}) {
  const medianRent = base?.rent ?? null;
  const [rentText, setRentText] = useState(medianRent ? man(medianRent) : "");
  // 평형을 바꾸면 그 평형 월세로 다시 채운다
  useEffect(() => {
    setRentText(medianRent ? man(medianRent) : "");
  }, [medianRent]);
  const rent = parseAmount(rentText, MAN);
  const cost: Cost = {
    amount: rent,
    lower:
      rent > RENT_STEP
        ? {
            label: `월세 ${man(RENT_STEP)}만 원 낮추면`,
            amount: rent - RENT_STEP,
            apply: () => setRentText(man(rent - RENT_STEP)),
          }
        : null,
  };
  return (
    <Burden
      cost={cost}
      visible={visible}
      wide={wide}
      fields={
        <Field
          label="월세"
          a11y="월세 (만 원)"
          value={rentText}
          onChange={setRentText}
          suffix="만 원"
          placeholder="75"
        />
      }
      hint={
        base
          ? `${base.label} ${man(base.rent)}만 원을 넣었어요. 시급이 다르면 바꿔 보세요`
          : "살고 싶은 집의 월세를 넣어 보세요. 시급이 다르면 바꿔 보세요"
      }
      note={`관리비는 빼고 계산했어요`}
    />
  );
}

// 월세 부담 몸통. 시급/월급 전환, 시급·월급 칸, 결과 카드
function Burden({
  cost,
  visible,
  wide,
  fields,
  hint,
  note,
}: {
  cost: Cost;
  visible: boolean;
  wide: boolean;
  // 시급·월급 칸 앞에 오는 월세 칸
  fields: React.ReactNode;
  hint: string;
  note: string;
}) {
  const [mode, setMode] = useState<Mode>("hour");
  const [wageText, setWageText] = useState(MIN_WAGE.toLocaleString("ko-KR"));
  const [payText, setPayText] = useState("");
  const wage = parseAmount(wageText, 1);
  const pay = parseAmount(payText, MAN);
  const amount = cost.amount;
  // 결과를 바로 바꾸지 않고 잠깐 "계산하는 중"을 보여 준다. 입력이 바뀌면 다시 센다
  const ready =
    mode === "hour"
      ? !!hourlyBurden(amount, wage)
      : !!salaryBurden(amount, pay);
  const key = `${mode}|${amount}|${mode === "hour" ? wage : pay}`;
  const calculating = useDelayed(`${key}|${visible}`, ready && visible);
  const wageField =
    mode === "hour" ? (
      <Field
        label={
          <View style={{ flexDirection: "row" }}>
            <Highlight>
              <T size={14} color={C.ink}>
                최저임금
              </T>
            </Highlight>
            {wage !== MIN_WAGE && (
              <T size={14} color={C.muted}>
                {" "}
                대신
              </T>
            )}
          </View>
        }
        a11y="시급 (원)"
        value={wageText}
        onChange={setWageText}
        suffix="원"
        placeholder="10,320"
      />
    ) : (
      <Field
        label="월급 (세후)"
        a11y="월급 세후 (만 원)"
        value={payText}
        onChange={setPayText}
        suffix="만 원"
        placeholder="300"
      />
    );

  return (
    <View style={{ paddingVertical: 8 }}>
      <Split
        wide={wide}
        inputs={
          <>
            <View style={{ alignItems: "flex-end" }}>
              <ModeToggle mode={mode} onMode={setMode} />
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {fields}
              {wageField}
            </View>
            {mode === "hour" ? (
              <T size={13} color={C.light}>
                {hint}
              </T>
            ) : (
              <View style={[s.row, { flexWrap: "wrap" }]}>
                {PAY_CHIPS.map((v) => (
                  <Chip
                    key={v}
                    selected={pay === v * MAN}
                    onPress={() => setPayText(String(v))}
                  >
                    {`${v}만`}
                  </Chip>
                ))}
              </View>
            )}
          </>
        }
        result={
          calculating ? (
            <Calculating />
          ) : mode === "hour" ? (
            <HourCard
              cost={cost}
              wage={wage}
              onWage={(v) => setWageText(v.toLocaleString("ko-KR"))}
            />
          ) : (
            <SalaryCard
              cost={cost}
              pay={pay}
              onPay={(v) => setPayText(man(v))}
            />
          )
        }
        note={
          <T size={12} color={C.light}>
            {mode === "hour"
              ? `${MIN_WAGE_YEAR}년 최저임금 시간당 ${MIN_WAGE.toLocaleString("ko-KR")}원 기준 · 세금·주휴수당은 빼고 계산했어요. ${note}`
              : `주거비 비율 ${RECOMMENDED_RATIO}%는 흔히 쓰는 권장선이에요. ${note}`}
          </T>
        }
      />
    </View>
  );
}

function ModeToggle({
  mode,
  onMode,
}: {
  mode: Mode;
  onMode: (m: Mode) => void;
}) {
  return (
    <Segmented
      label="월세 부담 기준"
      options={[
        ["hour", "시급"],
        ["month", "월급"],
      ]}
      value={mode}
      onChange={onMode}
      a11y={(l) => `${l}으로 보기`}
    />
  );
}

function HourCard({
  cost,
  wage,
  onWage,
}: {
  cost: Cost;
  wage: number;
  onWage: (won: number) => void;
}) {
  const rent = cost.amount;
  const word = "월세";
  const r = hourlyBurden(rent, wage);
  if (!r)
    return <Empty text="월세와 시급을 넣으면 며칠 일해야 하는지 보여 드려요" />;
  // "이렇게 바꾸면?" 후보. 누르면 그 값이 입력칸에 들어간다
  const ifs: WhatIfOption[] = [];
  if (cost.lower) {
    const lower = cost.lower;
    const d = hourlyBurden(lower.amount, wage)?.days ?? 0;
    ifs.push({
      label: lower.label,
      result: `${d}일`,
      change: `${one(r.days - d)}일 줄어요`,
      onPress: lower.apply,
    });
  }
  {
    const d = hourlyBurden(rent, wage + WAGE_STEP)!.days;
    ifs.push({
      label: `시급 ${WAGE_STEP.toLocaleString("ko-KR")}원 오르면`,
      result: `${d}일`,
      change: `${one(r.days - d)}일 줄어요`,
      onPress: () => onWage(wage + WAGE_STEP),
    });
  }
  return (
    <Appear>
      <View style={card} accessibilityLabel="시급으로 본 월세 부담">
        {r.overMonth ? (
          <>
            <T size={17} bold>
              {`한 달 근무일 ${DAYS_PER_MONTH}일을 다 일해도`}
            </T>
            <T size={17} bold color={C.rise}>
              {`${word}가 모자라요`}
            </T>
          </>
        ) : (
          <>
            <T size={17} bold>
              하루 {HOURS_PER_DAY}시간씩 {r.days}일 일하면
            </T>
            <T size={17} bold>
              {`한 달 ${word}가 모여요`}
            </T>
          </>
        )}
        <DayRing days={r.days} />
        <Row label="필요한 근무 시간">
          <T size={14} bold>
            {r.hours.toLocaleString("ko-KR")}시간 {r.minutes}분
          </T>
        </Row>
        <Row label={`주 ${WORK_DAYS_PER_WEEK}일 일하면`}>
          <T size={14} bold>
            {r.weeks}주
          </T>
        </Row>
      </View>
      <WhatIf options={ifs} />
    </Appear>
  );
}

const pol = (cx: number, cy: number, r: number, a: number) =>
  [cx + r * Math.cos(a), cy + r * Math.sin(a)] as const;

// 한 달 근무일 링. 월세 몫만큼 동그라미를 아래에서 위로 남색으로 채운다
function DayRing({ days }: { days: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  // 하루씩 차오르는 애니메이션. 가운데 숫자도 0부터 같이 올라간다
  const shown = Math.min(days, DAYS_PER_MONTH) * useGrow(days);
  const dots = Array.from({ length: DAYS_PER_MONTH }, (_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * (i + 0.5)) / DAYS_PER_MONTH;
    const [x, y] = pol(100, 100, 74, a);
    const [tx, ty] = pol(100, 100, 52, a);
    return { i, x, y, tx, ty, f: dayFill(shown, i) };
  });
  return (
    <View style={{ alignItems: "center", marginTop: 4 }}>
      <Svg
        width={230}
        height={230}
        viewBox="0 0 200 200"
        accessibilityLabel={`한 달 근무일 ${DAYS_PER_MONTH}일 중 ${days}일`}
      >
        <Defs>
          {dots.map((d) => (
            <ClipPath key={d.i} id={`${id}d${d.i}`}>
              <Rect
                x={d.x - 8}
                y={d.y + 8 - 16 * d.f}
                width={16}
                height={16 * d.f}
              />
            </ClipPath>
          ))}
        </Defs>
        {dots.map((d) => (
          <G key={d.i}>
            <Circle
              cx={d.x}
              cy={d.y}
              r={7.5}
              fill={C.surface}
              stroke={C.ink}
              strokeWidth={1.5}
            />
            {d.f > 0 && (
              <Circle
                cx={d.x}
                cy={d.y}
                r={7.5}
                fill={C.ink}
                clipPath={`url(#${id}d${d.i})`}
              />
            )}
            {(d.i + 1) % 5 === 0 && (
              <SvgText
                x={d.tx}
                y={d.ty + 4}
                fontSize={10}
                fill={C.light}
                textAnchor="middle"
                fontFamily={FONT}
              >
                {d.i + 1}
              </SvgText>
            )}
          </G>
        ))}
        <SvgText
          x={100}
          y={94}
          fontSize={12}
          fill={C.muted}
          textAnchor="middle"
          fontFamily={FONT}
        >
          {`근무일 ${DAYS_PER_MONTH}일 중`}
        </SvgText>
        <SvgText
          x={100}
          y={122}
          fontSize={30}
          fontWeight="700"
          fill={C.ink}
          textAnchor="middle"
          fontFamily="Pretendard-Bold"
        >
          {days > DAYS_PER_MONTH && shown >= DAYS_PER_MONTH
            ? `${DAYS_PER_MONTH}일+`
            : `${one(shown)}일`}
        </SvgText>
      </Svg>
    </View>
  );
}

function SalaryCard({
  cost,
  pay,
  onPay,
}: {
  cost: Cost;
  pay: number;
  onPay: (won: number) => void;
}) {
  const rent = cost.amount;
  const word = "월세";
  const r = salaryBurden(rent, pay);
  if (!r)
    return <Empty text="월세와 세후 월급을 넣으면 주거비 비율을 보여 드려요" />;
  const ifs: WhatIfOption[] = [];
  if (cost.lower) {
    const lower = cost.lower;
    const q = salaryBurden(lower.amount, pay)?.percent ?? 0;
    ifs.push({
      label: lower.label,
      result: `${q}%`,
      change: `${r.percent - q}%p 줄어요`,
      onPress: lower.apply,
    });
  }
  {
    const q = salaryBurden(rent, pay + PAY_STEP)!.percent;
    ifs.push({
      label: `월급 ${man(PAY_STEP)}만 원 오르면`,
      result: `${q}%`,
      change: `${r.percent - q}%p 줄어요`,
      onPress: () => onPay(pay + PAY_STEP),
    });
  }
  const diff =
    r.diff > 0 ? (
      <T size={14} bold color={C.rise}>
        {r.diff}%p 높아요
      </T>
    ) : r.diff < 0 ? (
      <T size={14} bold color={C.fall}>
        {-r.diff}%p 낮아요
      </T>
    ) : (
      <T size={14} bold>
        같아요
      </T>
    );
  return (
    <Appear>
      <View style={card} accessibilityLabel="월급으로 본 월세 부담">
        <View style={[s.row, { gap: 0, flexWrap: "wrap" }]}>
          <T size={17} bold>
            월급 중{" "}
          </T>
          <Highlight>
            <T size={17} bold>
              주거비 비율
            </T>
          </Highlight>
          <T size={17} bold>
            은
          </T>
        </View>
        <T size={17} bold>
          {r.percent}%예요
        </T>
        <SharePie share={r.share} percent={r.percent} word={word} />
        <Row label={word}>
          <T size={14} bold>
            {man(rent)}만 원
          </T>
        </Row>
        <Row label={"월세 내고 남는 돈"}>
          <T size={14} bold>
            {man(r.left)}만 원
          </T>
        </Row>
        <Row label={`권장선 ${RECOMMENDED_RATIO}%보다`}>{diff}</Row>
      </View>
      <WhatIf options={ifs} />
    </Appear>
  );
}

function wedge(cx: number, cy: number, r: number, a1: number, a2: number) {
  const [x1, y1] = pol(cx, cy, r, a1);
  const [x2, y2] = pol(cx, cy, r, a2);
  return `M${cx} ${cy}L${x1} ${y1}A${r} ${r} 0 ${a2 - a1 > Math.PI ? 1 : 0} 1 ${x2} ${y2}Z`;
}

// 파이. 월세 조각은 남색 빗금, 남는 돈은 흰 바탕, 둘레에 권장 30% 눈금
function SharePie({
  share: target,
  percent: finalPercent,
  word,
}: {
  share: number;
  percent: number;
  word: string;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  // 12시 방향부터 조각이 펼쳐지고 숫자도 같이 올라간다
  const grow = useGrow(target);
  const share = target * grow;
  const percent = Math.round(finalPercent * grow);
  const a0 = -Math.PI / 2;
  const a1 = a0 + 2 * Math.PI * share;
  const mid = (a0 + a1) / 2;
  const [tx, ty] = pol(100, 100, 70, mid);
  const [ox, oy] = pol(100, 100, 92, mid);
  const right = ox >= 100;
  const rec = a0 + (2 * Math.PI * RECOMMENDED_RATIO) / 100;
  const [bx1, by1] = pol(100, 100, 78, rec);
  const [bx2, by2] = pol(100, 100, 90, rec);
  return (
    <View style={{ alignItems: "center", marginTop: 4 }}>
      <Svg
        width={280}
        height={200}
        viewBox="-40 0 280 200"
        accessibilityLabel={`월급 중 ${word} ${finalPercent}%`}
      >
        <Defs>
          <Pattern
            id={`${id}h`}
            width={6}
            height={6}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <Rect width={6} height={6} fill={C.ink} />
            <Line x1={0} y1={0} x2={0} y2={6} stroke={C.bg} strokeWidth={1.6} />
          </Pattern>
        </Defs>
        <Circle
          cx={100}
          cy={100}
          r={78}
          fill={C.surface}
          stroke={C.ink}
          strokeWidth={1.5}
        />
        {share >= 0.999 ? (
          <Circle
            cx={100}
            cy={100}
            r={78}
            fill={`url(#${id}h)`}
            stroke={C.ink}
            strokeWidth={1.5}
          />
        ) : share <= 0 ? null : (
          <Path
            d={wedge(100, 100, 78, a0, a1)}
            fill={`url(#${id}h)`}
            stroke={C.ink}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        )}
        <Line
          x1={bx1}
          y1={by1}
          x2={bx2}
          y2={by2}
          stroke={C.ink}
          strokeWidth={2}
        />
        <SvgText
          x={bx2 + 2}
          y={by2 + 12}
          fontSize={11}
          fill={C.muted}
          fontFamily={FONT}
        >
          권장 {RECOMMENDED_RATIO}%
        </SvgText>
        <Polyline
          points={`${tx},${ty} ${ox},${oy} ${ox + (right ? 12 : -12)},${oy}`}
          fill="none"
          stroke={C.ink}
          strokeWidth={1}
        />
        <SvgText
          x={ox + (right ? 15 : -15)}
          y={oy + 5}
          fontSize={14}
          fontWeight="700"
          fill={C.ink}
          textAnchor={right ? "start" : "end"}
          fontFamily="Pretendard-Bold"
        >
          {percent}%
        </SvgText>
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
            {word}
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
            남는 돈
          </T>
        </View>
      </View>
    </View>
  );
}

// "이렇게 바꾸면?" 한 칸에 바꿔 보는 폭
const RENT_STEP = 100000;
const WAGE_STEP = 1000;
const PAY_STEP = 500000;
