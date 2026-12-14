import React, { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { C } from "../theme/tokens";
import { Icon, T } from "./ui";
import { INTERSTITIAL_AD_ID, SAMPLE_ADS } from "./adSamples";
import { AdMark, openAd } from "./AdSlot";

// 앱을 열면 한 번 화면을 덮는 전면 광고. 광고 업체가 정해지기 전까지 직접 홍보하는 다진 광고를 그린다.
// 광고 업체 정책상 화면 내용을 계속 가리는 배너는 안 되고, 닫을 수 있는 전면 광고는 된다.
// 닫기는 몇 초 뒤에 눌린다. 그동안 남은 시간을 보여 준다
export const INTERSTITIAL_CLOSE_SEC = 3;

export function AdInterstitial({
  visible,
  onClose,
  onHideToday,
  adId = INTERSTITIAL_AD_ID,
}: {
  visible: boolean;
  onClose: () => void;
  // "오늘 하루 보지 않기"를 누르면 부른다. 닫는 것까지 여기서 한다
  onHideToday: () => void;
  // 보여 줄 광고. 기본은 다진
  adId?: string;
}) {
  const [left, setLeft] = useState(INTERSTITIAL_CLOSE_SEC);
  useEffect(() => {
    if (!visible) return;
    setLeft(INTERSTITIAL_CLOSE_SEC);
    const id = setInterval(
      () => setLeft((n) => (n <= 1 ? (clearInterval(id), 0) : n - 1)),
      1000,
    );
    return () => clearInterval(id);
  }, [visible]);
  const ready = left === 0;
  const ad = SAMPLE_ADS.find((a) => a.id === adId) ?? SAMPLE_ADS[0];
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      // 안드로이드 뒤로 가기도 닫기 버튼과 같이 시간이 지나야 닫힌다
      onRequestClose={() => ready && onClose()}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(17,17,16,.72)",
          justifyContent: "center",
          alignItems: "center",
          padding: 16,
          gap: 4,
        }}
      >
        <View
          testID="ad-interstitial"
          role="dialog"
          aria-modal
          aria-label="전면 광고"
          style={{
            width: "100%",
            maxWidth: 420,
            // 아래 "오늘 하루 보지 않기" 줄 자리를 남긴다
            height: "80%",
            maxHeight: 720,
            backgroundColor: C.surface,
            borderRadius: 20,
            overflow: "hidden",
          }}
        >
          {/* 광고 내용. 주소가 있는 광고는 어디를 눌러도 사이트를 연다 */}
          <Pressable
            accessibilityRole={ad.url ? "link" : undefined}
            accessibilityLabel={
              ad.url ? `${ad.advertiser} 광고 열기` : undefined
            }
            disabled={!ad.url}
            onPress={() => openAd(ad)}
            style={{ flex: 1 }}
          >
            {/* 큰 그림 자리. 광고 SDK가 붙으면 광고 이미지가 들어간다 */}
            <View
              style={{
                flex: 1,
                backgroundColor: ad.markColor,
                alignItems: "center",
                justifyContent: "center",
                padding: 28,
                gap: 14,
              }}
            >
              <AdMark
                ad={ad}
                size={96}
                radius={24}
                fontSize={48}
                backdrop="rgba(255,255,255,.18)"
              />
              <T size={30} bold color="#FFFFFF" style={{ textAlign: "center" }}>
                {ad.title}
              </T>
            </View>
            <View style={{ padding: 20, gap: 8 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <View
                  style={{
                    paddingHorizontal: 5,
                    borderRadius: 4,
                    borderWidth: 1,
                    borderColor: C.light,
                  }}
                >
                  <T size={12} bold color={C.muted}>
                    광고
                  </T>
                </View>
                <T size={14} color={C.muted}>
                  {ad.advertiser}
                </T>
              </View>
              <T size={17} color={C.ink2}>
                {ad.body}
              </T>
              {/* 누를 자리 모양. 눌리는 건 광고 내용 전체다 */}
              <View
                style={{
                  marginTop: 8,
                  minHeight: 54,
                  borderRadius: 14,
                  backgroundColor: ad.markColor,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <T size={18} bold color="#FFFFFF">
                  {ad.cta}
                </T>
              </View>
            </View>
          </Pressable>
          {/* 닫기: 시간이 지나기 전에는 남은 초를 보여 주고 눌리지 않는다 */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ready ? "광고 닫기" : `${left}초 후 광고 닫기`}
            accessibilityState={{ disabled: !ready }}
            disabled={!ready}
            onPress={onClose}
            hitSlop={8}
            style={{
              position: "absolute",
              top: 12,
              right: 12,
              minWidth: 44,
              height: 44,
              paddingHorizontal: ready ? 0 : 12,
              borderRadius: 22,
              backgroundColor: "rgba(17,17,16,.55)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {ready ? (
              <Icon name="close" size={22} color="#FFFFFF" />
            ) : (
              <T size={14} bold color="#FFFFFF">
                {left}초 후 닫기
              </T>
            )}
          </Pressable>
        </View>
        {/* 흔한 팝업처럼 카드 아래에 "오늘 하루 보지 않기"와 "닫기"를 둔다. 닫기와 같이 시간이 지나야 눌린다 */}
        <View
          style={{
            width: "100%",
            maxWidth: 420,
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="오늘 하루 보지 않기"
            accessibilityState={{ disabled: !ready }}
            disabled={!ready}
            onPress={onHideToday}
            style={{
              minHeight: 44,
              justifyContent: "center",
              paddingHorizontal: 4,
            }}
          >
            <T size={15} color={ready ? "#FFFFFF" : "rgba(255,255,255,.55)"}>
              오늘 하루 보지 않기
            </T>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ready ? "닫기" : `${left}초 후 닫기`}
            accessibilityState={{ disabled: !ready }}
            disabled={!ready}
            onPress={onClose}
            style={{
              minHeight: 44,
              justifyContent: "center",
              paddingHorizontal: 4,
            }}
          >
            <T
              size={15}
              bold
              color={ready ? "#FFFFFF" : "rgba(255,255,255,.55)"}
            >
              닫기
            </T>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
