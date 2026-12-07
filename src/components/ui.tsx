import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
  type StyleProp,
} from "react-native";
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Info,
  Layers,
  LocateFixed,
  Map as MapIcon,
  MessageCircle,
  Minus,
  MoreHorizontal,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  X,
  RotateCcw,
  List,
  WifiOff,
  HelpCircle,
  MapPin,
  Mail,
  FileText,
  Lightbulb,
  PersonStanding,
  Home,
  Gavel,
  GraduationCap,
  Hospital,
  Construction,
  Briefcase,
  ArrowUpDown,
  Ticket,
  Monitor,
  Mic,
  Dices,
  KeyRound,
  CircleDot,
  Target,
  Phone,
  Calculator,
  type LucideIcon,
  Sparkles,
} from "lucide-react-native";
import { C, FONT, INPUT_BORDER, LINE } from "../theme/tokens";
export const ICONS = {
  back: ArrowLeft,
  book: BookOpen,
  calendar: Calendar,
  check: Check,
  down: ChevronDown,
  right: ChevronRight,
  info: Info,
  layers: Layers,
  locate: LocateFixed,
  map: MapIcon,
  chat: MessageCircle,
  ai: Sparkles,
  minus: Minus,
  more: MoreHorizontal,
  plus: Plus,
  search: Search,
  filter: SlidersHorizontal,
  star: Star,
  today: Lightbulb,
  close: X,
  reset: RotateCcw,
  list: List,
  wifi: WifiOff,
  help: HelpCircle,
  pin: MapPin,
  mail: Mail,
  file: FileText,
  roadview: PersonStanding,
  home: Home,
  gavel: Gavel,
  school: GraduationCap,
  hospital: Hospital,
  redev: Construction,
  work: Briefcase,
  swap: ArrowUpDown,
  leisure: Ticket,
  pc_room: Monitor,
  karaoke: Mic,
  board_game: Dices,
  escape_room: KeyRound,
  billiards: CircleDot,
  bowling: Target,
  phone: Phone,
  calc: Calculator,
};
export type IconName = keyof typeof ICONS;
export function Icon({
  name,
  size = 22,
  color = C.ink,
  fill,
}: {
  name: IconName;
  size?: number;
  color?: string;
  // 채운 아이콘(켜진 ★ 등)
  fill?: string;
}) {
  const I: LucideIcon = ICONS[name];
  // fill={undefined}를 그대로 넘기면 lucide 기본값(none)이 지워져 SVG 기본값(검정)으로 칠해진다
  return (
    <I
      size={size * 0.875}
      color={color}
      strokeWidth={1.8}
      fill={fill ?? "none"}
    />
  );
}
export function T({
  children,
  size = 16,
  bold = false,
  color = C.ink,
  style,
  ...props
}: {
  children?: React.ReactNode;
  size?: number;
  bold?: boolean;
  color?: string;
  style?: any;
  numberOfLines?: number;
  accessibilityRole?: "header" | "alert";
  selectable?: boolean;
}) {
  return (
    <Text
      {...props}
      style={[
        {
          fontFamily: bold ? "Pretendard-Bold" : FONT,
          fontSize: Math.max(11, size * 0.875),
          lineHeight: Math.max(11, size * 0.875) * 1.45,
          fontWeight: bold ? "700" : "400",
          color,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Btn({
  children,
  onPress,
  icon,
  secondary = false,
  small = false,
  disabled = false,
  style,
  label,
}: {
  children?: React.ReactNode;
  onPress: () => void;
  icon?: IconName;
  secondary?: boolean;
  small?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        secondary && s.secondary,
        small && { height: 38 },
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.75 },
        style,
      ]}
    >
      {icon && <Icon name={icon} color={secondary ? C.ink : C.bg} />}
      <T bold size={small ? 16 : 17} color={secondary ? C.ink : C.bg}>
        {children}
      </T>
    </Pressable>
  );
}
export function IconBtn({
  name,
  onPress,
  label,
  style,
  active,
}: {
  name: IconName;
  onPress: () => void;
  label: string;
  style?: StyleProp<ViewStyle>;
  // 켜고 끄는 버튼이면 켜진 상태를 채운 배경으로 보여 준다
  active?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={
        active === undefined ? undefined : { selected: active }
      }
      hitSlop={5}
      onPress={onPress}
      style={({ pressed }) => [
        s.iconBtn,
        pressed && { backgroundColor: C.bg2 },
        active && { backgroundColor: C.ink },
        style,
      ]}
    >
      <Icon name={name} color={active ? C.surface : C.ink} />
    </Pressable>
  );
}
export function Chip({
  children,
  onPress,
  selected = false,
  color = C.primary,
  disabled = false,
}: {
  children: React.ReactNode;
  onPress: () => void;
  selected?: boolean;
  color?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      onPress={onPress}
      style={({ pressed }) => [
        s.chip,
        selected && { backgroundColor: color, borderColor: color },
        disabled && { backgroundColor: C.bg2, borderStyle: "dashed" },
        pressed && { opacity: 0.7 },
      ]}
    >
      <T
        size={15}
        bold={selected}
        color={disabled ? C.disabled : selected ? C.bg : C.ink}
      >
        {children}
      </T>
    </Pressable>
  );
}
// 시트 제목 줄 오른쪽의 평/㎡ 전환. 지도 레이어 팝업의 면적 단위와 같은 값을 바꾼다
export function UnitToggle({
  unit,
  onUnit,
}: {
  unit: "평" | "㎡";
  onUnit: (u: "평" | "㎡") => void;
}) {
  return (
    <View accessibilityLabel="면적 단위" style={s.unitToggle}>
      {(["평", "㎡"] as const).map((u) => {
        const selected = unit === u;
        return (
          <Pressable
            key={u}
            accessibilityRole="button"
            accessibilityLabel={u === "평" ? "평으로 보기" : "㎡로 보기"}
            accessibilityState={{ selected }}
            aria-pressed={selected}
            onPress={() => onUnit(u)}
            hitSlop={6}
            style={[s.unitOption, selected && s.unitSelected]}
          >
            <T size={14} bold={selected} color={selected ? C.bg : C.muted}>
              {u}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
export function Header({
  title,
  onBack,
  action,
}: {
  title: string;
  // 없으면 뒤로 가기 버튼을 빼고 제목만 둔다(메뉴바 탭 화면)
  onBack?: () => void;
  action?: React.ReactNode;
}) {
  return (
    <View style={s.header}>
      {onBack && <IconBtn name="back" label="뒤로 가기" onPress={onBack} />}
      <T size={21} bold style={{ flex: 1 }} accessibilityRole="header">
        {title}
      </T>
      {action}
    </View>
  );
}
export function Section({
  title,
  children,
  right,
  boxed,
}: {
  title: string;
  children: React.ReactNode;
  right?: React.ReactNode;
  // 흰 바탕 화면에서 칸을 회백 면으로 묶는다(단지 상세처럼 칸이 이어지는 화면)
  boxed?: boolean;
}) {
  return (
    <View style={boxed ? s.box : { paddingVertical: 16, gap: 12 }}>
      <View style={s.between}>
        <T bold size={18}>
          {title}
        </T>
        {right}
      </View>
      {children}
    </View>
  );
}
export function Notice({
  date,
  mode,
  onPress,
}: {
  date?: string;
  mode?: string;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={onPress ? "button" : undefined}
      style={{
        paddingVertical: 10,
        paddingHorizontal: 16,
        flexDirection: "row",
        gap: 8,
        backgroundColor: C.bg,
      }}
    >
      <Icon name="info" size={18} color={C.light} />
      <T size={13} color={C.muted} style={{ flex: 1 }}>
        {mode === "sample"
          ? "샘플 데이터 · "
          : mode === "none"
            ? "데이터 준비 중 · "
            : ""}
        {date
          ? `${date.slice(0, 10).replaceAll("-", ".")} 기준`
          : "데이터 기준일 확인 중"}{" "}
        · 최근 30일 거래는 아직 신고되지 않았을 수 있어요
      </T>
    </Pressable>
  );
}
export function StateCard({
  loading,
  error,
  empty,
  onRetry,
}: {
  loading?: boolean;
  error?: string | null;
  empty?: string;
  onRetry?: () => void;
}) {
  return (
    <View style={{ padding: 24, gap: 12, alignItems: "center" }}>
      {loading ? (
        <>
          <ActivityIndicator color={C.primary} />
          <T color={C.muted}>정보를 불러오는 중…</T>
        </>
      ) : (
        <>
          <Icon name={error ? "wifi" : "search"} size={28} color={C.light} />
          <T size={18} bold>
            {error ?? empty ?? "조건에 맞는 정보가 없어요"}
          </T>
          {Boolean(error) && onRetry && (
            <Btn onPress={onRetry} secondary small>
              다시 시도
            </Btn>
          )}
        </>
      )}
    </View>
  );
}
export function Help({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="용어 설명 보기"
      onPress={onPress}
      hitSlop={12}
    >
      <Icon name="help" size={19} color={C.muted} />
    </Pressable>
  );
}
export const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  btn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: C.primary,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  secondary: {
    backgroundColor: C.surface,
    ...LINE,
  },
  iconBtn: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  chip: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 22,
    ...LINE,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  unitToggle: {
    flexDirection: "row",
    padding: 2,
    borderRadius: 10,
    ...LINE,
    backgroundColor: C.surface,
  },
  unitOption: {
    minWidth: 38,
    height: 30,
    paddingHorizontal: 8,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  unitSelected: {
    backgroundColor: C.ink,
  },
  header: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderColor: C.rule,
    backgroundColor: C.bg,
  },
  input: {
    minWidth: 0,
    fontFamily: FONT,
    fontSize: 14,
    color: C.ink,
    height: 44,
    borderWidth: 1,
    borderColor: INPUT_BORDER,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: C.face,
  },
  card: {
    backgroundColor: C.face,
    borderRadius: 12,
    padding: 12,
  },
  // 회백 면으로 묶은 칸. 칸 사이는 12px 띄운다
  box: {
    backgroundColor: C.face,
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
    gap: 12,
  },
  // 보류·빈 자리 표시용 점선 칸
  dashed: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: C.light,
  },
  rule: { height: 1, backgroundColor: C.rule },
  screen: { flex: 1, backgroundColor: C.bg },
  link: { color: C.accent, textDecorationLine: "underline" },
});
// 형광펜. 글자 아래쪽 40%에 민트를 깐다. 용어·용어사전처럼 "배울 거리"에만 쓴다
export function Highlight({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ position: "relative" }}>
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: -1,
          right: -1,
          bottom: 1,
          height: "42%",
          backgroundColor: C.mint,
        }}
      />
      {children}
    </View>
  );
}
