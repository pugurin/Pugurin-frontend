import React, { useEffect, useState } from "react";
import {
  Image,
  Linking,
  Pressable,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { C } from "../theme/tokens";
import { Icon, T } from "./ui";
import { AD_ROTATE_MS, SAMPLE_ADS, type SampleAd } from "./adSamples";

// 작은 광고창 (#129). 광고 업체(애드핏·애드몹 등)가 정해지기 전까지
// 직접 홍보하는 광고(다진)와 견본 광고를 실제 광고처럼 그린다. 실제 광고 연동은 별도 이슈에서 이 컴포넌트 안을 바꾼다.
export type AdPlacement = "map" | "sheet";

// 광고를 눌렀을 때 광고주 사이트를 연다. 웹에서는 새 탭으로 열린다
export function openAd(ad: SampleAd) {
  if (ad.url) void Linking.openURL(ad.url).catch(() => {});
}

// 광고주 로고. 그림이 있으면 그림, 없으면 바탕색 위에 한 글자
export function AdMark({
  ad,
  size,
  radius,
  fontSize,
  backdrop = ad.markColor,
}: {
  ad: SampleAd;
  size: number;
  radius: number;
  fontSize: number;
  backdrop?: string;
}) {
  if (ad.logo)
    return (
      <Image
        aria-hidden
        source={{ uri: ad.logo }}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: ad.markColor,
        }}
      />
    );
  return (
    <View
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: backdrop,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <T size={fontSize} bold color="#FFFFFF">
        {ad.mark}
      </T>
    </View>
  );
}

export function AdSlot({
  placement,
  onClose,
  onLayout,
  start,
}: {
  placement: AdPlacement;
  onClose: () => void;
  // 실제 높이를 알려 준다. 글자 크기를 키우면 광고창이 커지기 때문이다
  onLayout?: (e: LayoutChangeEvent) => void;
  // 처음 보여 줄 광고 순서. 지도와 시트가 같은 광고를 겹쳐 보이지 않게 한다
  start?: number;
}) {
  const floating = placement === "map";
  const [index, setIndex] = useState(start ?? (floating ? 0 : 1));
  // 지도 광고창만 몇 초마다 다음 광고로 넘긴다. 시트 광고는 읽는 중에 바뀌지 않게 고정한다
  useEffect(() => {
    if (!floating) return;
    const id = setInterval(
      () => setIndex((i) => (i + 1) % SAMPLE_ADS.length),
      AD_ROTATE_MS,
    );
    return () => clearInterval(id);
  }, [floating]);
  const ad = SAMPLE_ADS[index % SAMPLE_ADS.length];
  return (
    <View
      testID={`ad-slot-${placement}`}
      // 묶음 이름만 붙인다. 안의 글과 닫기 버튼은 화면 읽기에서 그대로 읽힌다
      role="region"
      aria-label="광고"
      onLayout={onLayout}
      style={{
        flexDirection: "row",
        alignItems: "center",
        minHeight: 56,
        paddingRight: 2,
        backgroundColor: C.surface,
        borderWidth: 1,
        borderColor: C.rule,
        borderRadius: floating ? 14 : 12,
        ...(floating
          ? {
              boxShadow:
                "0 1px 2px rgba(17,17,16,.12),0 3px 10px rgba(17,17,16,.14)",
            }
          : null),
      }}
    >
      {/* 광고 내용. 주소가 있는 광고만 눌리고, 견본은 모양만 그린다 */}
      <Pressable
        accessibilityRole={ad.url ? "link" : undefined}
        accessibilityLabel={ad.url ? `${ad.advertiser} 광고 열기` : undefined}
        disabled={!ad.url}
        onPress={() => openAd(ad)}
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingLeft: 8,
          paddingVertical: 8,
        }}
      >
        <AdMark
          ad={ad}
          size={floating ? 40 : 48}
          radius={10}
          fontSize={floating ? 18 : 21}
        />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <View
              style={{
                paddingHorizontal: 4,
                borderRadius: 3,
                borderWidth: 1,
                borderColor: C.light,
              }}
            >
              <T size={10} bold color={C.muted}>
                광고
              </T>
            </View>
            <T size={12} color={C.muted} numberOfLines={1}>
              {ad.advertiser}
            </T>
          </View>
          <T size={14} bold color={C.ink} numberOfLines={floating ? 1 : 2}>
            {ad.title}
          </T>
          {!floating && (
            <T size={12} color={C.muted} numberOfLines={2}>
              {ad.body}
            </T>
          )}
        </View>
        <View
          style={{
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 999,
            backgroundColor: ad.markColor,
          }}
        >
          <T size={12} bold color="#FFFFFF" numberOfLines={1}>
            {ad.cta}
          </T>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="광고 닫기"
        onPress={onClose}
        hitSlop={8}
        style={{
          width: 36,
          height: 44,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="close" size={16} color={C.light} />
      </Pressable>
    </View>
  );
}
