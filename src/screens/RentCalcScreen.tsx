import React from "react";
import { ScrollView, View } from "react-native";
import { C } from "../theme/tokens";
import { HomeCalc } from "../components/HomeCalc";
import { T, s } from "../components/ui";

// 메뉴바 "내 집 계산" 탭. 단지와 상관없이 월세 부담 · 전세 vs 월세 · 보증금 모으기를 본다.
// 단지 상세(월세·전세)에서는 같은 계산기가 시세 추이 밑에 접혀 있고, 그때는 그 단지 값이 미리 들어간다.
// 넓은 화면에서는 제목과 계산기를 같은 폭에 맞추고, 계산기는 입력·결과를 나란히 둔다
export function RentCalcScreen() {
  return (
    <View style={s.screen}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 32,
          width: "100%",
          maxWidth: 1040,
          alignSelf: "center",
        }}
      >
        <T
          size={26}
          bold
          accessibilityRole="header"
          style={{ paddingHorizontal: 2, paddingTop: 14, paddingBottom: 2 }}
        >
          내 집 계산
        </T>
        <T
          size={14}
          color={C.muted}
          style={{ paddingHorizontal: 2, paddingBottom: 6 }}
        >
          월세 부담, 전세와 월세 비교, 보증금 모으기를 한곳에서 봐요
        </T>
        <HomeCalc base={null} standalone />
      </ScrollView>
    </View>
  );
}
