import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  INTERSTITIAL_DELAY_MS,
  MapHome,
  interstitialShown,
} from "../src/screens/MapHome";
import { INTERSTITIAL_CLOSE_SEC } from "../src/components/AdInterstitial";
import { DEFAULT_FILTERS } from "../src/state/market";
import type { Repository } from "../src/api/repository";
import { ApiError } from "../src/api/client";
import { SCHOOLS, SCHOOL_META } from "../src/api/fixtures";
import { AD_ROTATE_MS, SAMPLE_ADS } from "../src/components/adSamples";
import { Linking } from "react-native";

const dagin = SAMPLE_ADS.find((a) => a.id === "dagin")!;

vi.mock("expo-location", () => ({}));
const sheetState = vi.hoisted(() => ({ ready: true }));
vi.mock("../src/components/Sheet", () => ({
  Sheet: ({ children }: any) => <aside>{children}</aside>,
}));
vi.mock("../src/screens/MarketSheets", () => ({
  // 단지 정보를 다 불러왔는지는 sheetState.ready로 정한다. 불러오는 중이면 실제 화면처럼 안내 글만 그린다
  ComplexContent: ({ onReady }: any) => {
    React.useLayoutEffect(() => {
      onReady?.(sheetState.ready);
    });
    return <p>{sheetState.ready ? "단지 상세" : "정보를 불러오는 중…"}</p>;
  },
  RegionContent: ({ onComplex }: any) => (
    <button onClick={() => onComplex("c1")}>단지 열기</button>
  ),
}));
// 지도는 버튼으로 대신한다: 구 마커 누르기(지역 시트 열림), 줌 14로 지도 이동
vi.mock("../src/map/MapCanvas", () => ({
  default: ({ onEvent }: any) => (
    <>
      <button onClick={() => onEvent({ type: "marker", id: "26350" })}>
        해운대구 누르기
      </button>
      <button
        onClick={() =>
          onEvent({
            type: "camera",
            lat: 35.16,
            lng: 129.16,
            zoom: 14,
            bbox: [129.12, 35.15, 129.18, 35.18],
          })
        }
      >
        지도 이동
      </button>
    </>
  ),
}));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// 지도를 옮기고 요청 디바운스(220ms)가 지나도록 기다린다
async function moveMap() {
  fireEvent.click(screen.getByText("지도 이동"));
  await act(() => wait(300));
}

function setup({
  schools = false,
  markersImpl,
  interstitialAd = false,
}: {
  schools?: boolean;
  markersImpl?: () => Promise<any>;
  interstitialAd?: boolean;
} = {}) {
  render(
    <MapHome
      repo={
        {
          mode: "api",
          markers:
            markersImpl ??
            (async () => ({
              data: {
                markers: [
                  {
                    kind: "region",
                    region_code: "26350",
                    name: "해운대구",
                    lat: 35.16,
                    lng: 129.16,
                    transaction_count: 3,
                    summary: {},
                  },
                ],
              },
              meta: {},
            })),
          auctions: async () => ({ data: [], meta: {} }),
          schools: async () => ({ data: SCHOOLS, meta: SCHOOL_META }),
        } as unknown as Repository
      }
      schools={schools}
      interstitialAd={interstitialAd}
      onSchools={() => {}}
      filters={DEFAULT_FILTERS}
      onFilters={() => {}}
      onSearch={() => {}}
      onFilter={() => {}}
      onList={() => {}}
      onDate={() => {}}
      unit="평"
      onUnit={() => {}}
      base="normal"
      onBase={() => {}}
      cadastral={false}
      onCadastral={() => {}}
      onHelp={() => {}}
      notify={() => {}}
      onMeta={() => {}}
    />,
  );
}

describe("작은 광고창 자리 (#129)", () => {
  afterEach(cleanup);
  it("지도 하단에 '광고' 표시와 닫기 버튼이 있는 광고창을 띄운다", () => {
    setup();
    const ad = screen.getByTestId("ad-slot-map");
    expect(ad.textContent).toContain("광고");
    expect(screen.getByLabelText("광고 닫기")).toBeTruthy();
    // 화면 읽기에는 '광고' 묶음으로 알리고, 안의 글·닫기 버튼은 그대로 둔다
    const region = screen.getByRole("region", { name: "광고" });
    expect(region).toBe(ad);
    // 견본 광고: 광고주 이름·문구·누를 자리 문구를 실제 광고처럼 보여 준다
    expect(region.textContent).toContain(SAMPLE_ADS[0].advertiser);
    expect(region.textContent).toContain(SAMPLE_ADS[0].title);
    expect(region.textContent).toContain(SAMPLE_ADS[0].cta);
    expect(screen.getByRole("button", { name: "광고 닫기" })).toBeTruthy();
  });
  it("오른쪽 버튼 묶음 폭만큼 비워 닫기 버튼이 그 아래 깔리지 않는다", () => {
    setup();
    // 버튼 묶음: 오른쪽 12 + 메뉴 버튼 44 + 테두리 2 = 58
    const box = screen.getByTestId("ad-slot-map").parentElement!.parentElement!;
    expect(parseFloat(getComputedStyle(box).right)).toBeGreaterThan(58);
  });
  it("학교 범례를 광고창 실제 높이만큼 위로 올리고, 닫으면 내린다", async () => {
    setup({ schools: true });
    await moveMap();
    const legend = await screen.findByLabelText("학교 범례");
    // 재기 전에는 기본 높이 62: 16 + 62 + 8
    expect(getComputedStyle(legend).bottom).toBe("86px");
    // 글자를 키워 광고창이 90으로 커진 것처럼 레이아웃을 알린다
    const ad = screen.getByTestId("ad-slot-map") as any;
    act(() => {
      ad.__reactLayoutHandler({
        nativeEvent: { layout: { x: 0, y: 0, width: 340, height: 90 } },
      });
    });
    expect(getComputedStyle(screen.getByLabelText("학교 범례")).bottom).toBe(
      "114px",
    );
    fireEvent.click(screen.getByLabelText("광고 닫기"));
    expect(getComputedStyle(screen.getByLabelText("학교 범례")).bottom).toBe(
      "16px",
    );
  });
  it("오류 카드가 뜨면 지도 광고창을 숨긴다", async () => {
    setup({
      markersImpl: async () => {
        throw new ApiError("실거래 정보를 잠시 불러올 수 없어요", "INTERNAL");
      },
    });
    await moveMap();
    await screen.findByText("다시 시도");
    expect(screen.queryByTestId("ad-slot-map")).toBeNull();
  });
  it("지도 광고창은 몇 초마다 다음 견본 광고로 넘어간다", () => {
    vi.useFakeTimers();
    try {
      setup();
      const ad = () => screen.getByTestId("ad-slot-map").textContent;
      expect(ad()).toContain(SAMPLE_ADS[0].title);
      act(() => {
        vi.advanceTimersByTime(AD_ROTATE_MS);
      });
      expect(ad()).toContain(SAMPLE_ADS[1].title);
      // 마지막 다음에는 처음으로 돌아간다
      act(() => {
        vi.advanceTimersByTime(AD_ROTATE_MS * (SAMPLE_ADS.length - 1));
      });
      expect(ad()).toContain(SAMPLE_ADS[0].title);
    } finally {
      vi.useRealTimers();
    }
  });
  it("다진 광고는 맨 앞에서 지도 광고로 먼저 보이고, 누르면 dagin.pro를 연다", () => {
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    try {
      setup();
      const ad = screen.getByTestId("ad-slot-map");
      expect(ad.textContent).toContain("다진");
      fireEvent.click(screen.getByLabelText("다진 광고 열기"));
      expect(open).toHaveBeenCalledWith("https://dagin.pro/");
      // 닫기를 누르면 사이트를 열지 않고 닫기만 한다
      open.mockClear();
      fireEvent.click(screen.getByLabelText("광고 닫기"));
      expect(open).not.toHaveBeenCalled();
    } finally {
      open.mockRestore();
    }
  });
  it("주소 없는 견본 광고는 눌러도 아무것도 열지 않는다", () => {
    vi.useFakeTimers();
    const open = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    try {
      setup();
      act(() => {
        vi.advanceTimersByTime(AD_ROTATE_MS);
      });
      expect(screen.getByTestId("ad-slot-map").textContent).toContain(
        SAMPLE_ADS[1].advertiser,
      );
      expect(screen.queryByLabelText(/광고 열기/)).toBeNull();
      fireEvent.click(screen.getByText(SAMPLE_ADS[1].title));
      expect(open).not.toHaveBeenCalled();
    } finally {
      open.mockRestore();
      vi.useRealTimers();
    }
  });
  it("견본 광고주는 모두 지어낸 이름이고 문구가 비어 있지 않다", () => {
    expect(new Set(SAMPLE_ADS.map((a) => a.id)).size).toBe(SAMPLE_ADS.length);
    for (const a of SAMPLE_ADS) {
      expect(a.advertiser && a.title && a.body && a.cta).toBeTruthy();
      expect(a.mark).toHaveLength(1);
      // 누르는 광고는 https 주소만 쓴다
      if (a.url) expect(a.url.startsWith("https://")).toBe(true);
    }
    // 주소가 있는 광고는 다진 하나뿐이다
    expect(SAMPLE_ADS.filter((a) => a.url).map((a) => a.id)).toEqual(["dagin"]);
  });
  it("닫으면 지도 광고창이 사라진다", () => {
    setup();
    fireEvent.click(screen.getByLabelText("광고 닫기"));
    expect(screen.queryByTestId("ad-slot-map")).toBeNull();
  });
  it("시트가 열리면 지도 광고창은 숨고, 단지 상세 시트 아래쪽에 광고 자리가 붙는다", async () => {
    setup();
    // 마커를 불러온 뒤에야 눌린다
    await waitFor(() => {
      fireEvent.click(screen.getByText("해운대구 누르기"));
      expect(screen.getByText("단지 열기")).toBeTruthy();
    });
    expect(screen.queryByTestId("ad-slot-map")).toBeNull();
    // 지역 시트에는 광고를 붙이지 않는다
    expect(screen.queryByTestId("ad-slot-sheet")).toBeNull();
    fireEvent.click(screen.getByText("단지 열기"));
    await screen.findByText("단지 상세");
    const sheetAd = screen.getByTestId("ad-slot-sheet");
    // 시트 광고는 지도와 다른 광고로 시작하고, 넓은 자리라 설명도 보여 준다
    expect(sheetAd.textContent).toContain(SAMPLE_ADS[1].title);
    expect(sheetAd.textContent).toContain(SAMPLE_ADS[1].body);
    fireEvent.click(screen.getByLabelText("광고 닫기"));
    expect(screen.queryByTestId("ad-slot-sheet")).toBeNull();
  });
  it("단지 정보를 불러오는 동안에는 시트 광고를 붙이지 않고, 다 불러오면 붙인다", async () => {
    sheetState.ready = false;
    try {
      setup();
      await waitFor(() => {
        fireEvent.click(screen.getByText("해운대구 누르기"));
        expect(screen.getByText("단지 열기")).toBeTruthy();
      });
      fireEvent.click(screen.getByText("단지 열기"));
      await screen.findByText("정보를 불러오는 중…");
      // 불러오는 중에는 광고만 먼저 보이지 않는다
      expect(screen.queryByTestId("ad-slot-sheet")).toBeNull();
      // 다 불러오면 광고가 내용 아래에 붙는다
      sheetState.ready = true;
      fireEvent.click(screen.getByText("지도 이동"));
      await screen.findByText("단지 상세");
      expect(screen.getByTestId("ad-slot-sheet")).toBeTruthy();
    } finally {
      sheetState.ready = true;
    }
  });
});

describe("시작 전면 광고", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    interstitialShown.done = false;
    localStorage.clear();
  });
  // 띄우기까지 기다린다. 오늘 하루 보지 않기 확인(저장소 읽기)도 끝나게 한다
  const open = () =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(INTERSTITIAL_DELAY_MS);
    });
  const tick = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  const inAd = (label: string) =>
    screen
      .getAllByLabelText(label)
      .find((el) =>
        screen.getByTestId("ad-interstitial").parentElement!.contains(el),
      )!;
  // jsdom은 애니메이션 끝 이벤트를 내지 않아, 사라지는 애니메이션이 끝난 것처럼 알린다
  const finishFade = (el: HTMLElement) => {
    for (let p = el.parentElement; p; p = p.parentElement)
      fireEvent.animationEnd(p);
  };
  it("앱을 열고 잠시 뒤 화면을 덮는 광고를 띄우고, 몇 초가 지나야 닫힌다", async () => {
    vi.useFakeTimers();
    setup({ interstitialAd: true });
    // 지도가 먼저 보이도록 바로 띄우지 않는다
    expect(screen.queryByTestId("ad-interstitial")).toBeNull();
    await open();
    const ad = screen.getByRole("dialog", { name: "전면 광고" });
    expect(ad.textContent).toContain("광고");
    // 전면 광고는 직접 홍보하는 다진 광고다
    expect(ad.textContent).toContain("다진");
    expect(ad.textContent).toContain(dagin.title);
    // 처음에는 남은 시간을 보여 주고 눌러도 닫히지 않는다
    fireEvent.click(
      screen.getByLabelText(`${INTERSTITIAL_CLOSE_SEC}초 후 광고 닫기`),
    );
    fireEvent.click(screen.getByLabelText("오늘 하루 보지 않기"));
    expect(screen.getByTestId("ad-interstitial")).toBeTruthy();
    tick(INTERSTITIAL_CLOSE_SEC * 1000);
    fireEvent.click(inAd("광고 닫기"));
    finishFade(ad);
    expect(screen.queryByTestId("ad-interstitial")).toBeNull();
    // 그냥 닫으면 다음 실행에는 다시 뜬다
    expect(localStorage.length).toBe(0);
  });
  it("전면 광고 내용을 누르면 dagin.pro를 연다", async () => {
    vi.useFakeTimers();
    const openUrl = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    try {
      setup({ interstitialAd: true });
      await open();
      fireEvent.click(inAd("다진 광고 열기"));
      expect(openUrl).toHaveBeenCalledWith("https://dagin.pro/");
    } finally {
      openUrl.mockRestore();
    }
  });
  it("아래 '닫기'로도 닫힌다", async () => {
    vi.useFakeTimers();
    setup({ interstitialAd: true });
    await open();
    tick(INTERSTITIAL_CLOSE_SEC * 1000);
    const ad = screen.getByTestId("ad-interstitial");
    fireEvent.click(inAd("닫기"));
    finishFade(ad);
    expect(screen.queryByTestId("ad-interstitial")).toBeNull();
  });
  it("'오늘 하루 보지 않기'를 누르면 닫히고, 같은 날 다시 열어도 뜨지 않다가 다음 날 다시 뜬다", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 23, 0));
    setup({ interstitialAd: true });
    await open();
    tick(INTERSTITIAL_CLOSE_SEC * 1000);
    const ad = screen.getByTestId("ad-interstitial");
    fireEvent.click(inAd("오늘 하루 보지 않기"));
    finishFade(ad);
    expect(screen.queryByTestId("ad-interstitial")).toBeNull();
    // 앱을 다시 연 것처럼: 같은 날
    cleanup();
    interstitialShown.done = false;
    setup({ interstitialAd: true });
    await open();
    expect(screen.queryByTestId("ad-interstitial")).toBeNull();
    // 자정이 지나 다음 날 다시 열면 뜬다
    cleanup();
    interstitialShown.done = false;
    vi.setSystemTime(new Date(2026, 11, 9, 0, 5));
    setup({ interstitialAd: true });
    await open();
    expect(screen.getByTestId("ad-interstitial")).toBeTruthy();
  });
  it("한 번 실행에 한 번만 띄운다. 지도가 다시 그려져도 또 뜨지 않는다", async () => {
    vi.useFakeTimers();
    setup({ interstitialAd: true });
    await open();
    expect(screen.getByTestId("ad-interstitial")).toBeTruthy();
    cleanup();
    setup({ interstitialAd: true });
    await open();
    await open();
    expect(screen.queryByTestId("ad-interstitial")).toBeNull();
  });
  it("켜지 않으면 띄우지 않는다", async () => {
    vi.useFakeTimers();
    setup();
    await open();
    await open();
    expect(screen.queryByTestId("ad-interstitial")).toBeNull();
  });
});
