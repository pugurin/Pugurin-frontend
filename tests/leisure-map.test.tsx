import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Linking } from "react-native";
import { MapHome } from "../src/screens/MapHome";
import { DEFAULT_FILTERS } from "../src/state/market";
import type { Repository } from "../src/api/repository";
import type { LeisurePlace } from "../src/api/types";
import type { MapProps } from "../src/map/types";

vi.mock("expo-location", () => ({}));
vi.mock("../src/screens/MarketSheets", () => ({
  ComplexContent: () => null,
  RegionContent: () => null,
}));
// MapCanvas 목: 받은 놀거리 핀·고른 마커·이동 명령을 글로 보이고, 버튼으로 지도 이동·핀 누르기를 흉내 낸다
vi.mock("../src/map/MapCanvas", () => ({
  default: (p: MapProps) => (
    <div>
      <p data-testid="canvas-leisure">
        {(p.leisure ?? []).map((x) => x.id).join(",")}
      </p>
      <p data-testid="canvas-selected">{p.selected ?? ""}</p>
      <p data-testid="canvas-command">{JSON.stringify(p.command ?? null)}</p>
      <button
        onClick={() =>
          p.onEvent({
            type: "camera",
            lat: 35.16,
            lng: 129.16,
            zoom: 16,
            bbox: [129.15, 35.15, 129.17, 35.17],
          })
        }
      >
        지도 이동
      </button>
      <button onClick={() => p.onEvent({ type: "marker", id: "leisure:p0" })}>
        놀거리 핀 누르기
      </button>
    </div>
  ),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const place = (i: number): LeisurePlace => ({
  id: `p${i}`,
  kind: "karaoke",
  name: `노래방${i}`,
  category: "코인노래방",
  address: "부산 해운대구 구남로 1",
  phone: null,
  lat: 35.16 + i * 0.001,
  lng: 129.16,
  place_url: `http://place.map.kakao.com/${i}`,
  image: null,
});

function setup() {
  const repo = {
    mode: "api",
    markers: async () => ({ data: { markers: [] }, meta: {} }),
    auctions: async () => ({ data: [], meta: {} }),
    leisurePlaces: async () => ({
      data: {
        items: [place(0), place(1)],
        total: 2,
        offset: 0,
        capped: [],
        unavailable_kinds: [],
        unavailable_reason: null,
      },
      meta: { source_attribution: "카카오 로컬" },
    }),
  } as unknown as Repository;
  render(
    <MapHome
      repo={repo}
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

async function openLeisure() {
  fireEvent.click(screen.getByText("지도 이동"));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "놀거리 보기" }));
  });
  await screen.findByText("이 지역 놀거리 2곳");
}

describe("놀거리 지도 핀", () => {
  it("놀거리 목록을 열면 목록에 나온 곳을 지도 핀으로 올리고, 닫으면 내린다", async () => {
    setup();
    await openLeisure();
    expect(screen.getByTestId("canvas-leisure").textContent).toBe("p0,p1");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "놀거리 보기" }));
    });
    expect(screen.getByTestId("canvas-leisure").textContent).toBe("");
  });

  it("카드를 누르면 카카오맵으로 나가지 않고 우리 지도를 그 놀거리로 옮겨 핀을 고른다", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    setup();
    await openLeisure();
    fireEvent.click(
      screen.getByRole("button", { name: /노래방1, 코인노래방/ }),
    );
    expect(openURL).not.toHaveBeenCalled();
    expect(screen.getByTestId("canvas-selected").textContent).toBe(
      "leisure:p1",
    );
    const cmd = JSON.parse(screen.getByTestId("canvas-command").textContent!);
    expect(cmd.type).toBe("move");
    expect(cmd.lat).toBeCloseTo(35.161);
    expect(cmd.lng).toBeCloseTo(129.16);
  });

  it("지도에서 핀을 누르면 목록에서 그 카드를 고른다", async () => {
    setup();
    await openLeisure();
    fireEvent.click(screen.getByText("놀거리 핀 누르기"));
    expect(screen.getByTestId("canvas-selected").textContent).toBe(
      "leisure:p0",
    );
    expect(
      screen
        .getByRole("button", { name: /노래방0, 코인노래방/ })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });
});
