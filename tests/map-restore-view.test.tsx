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
import { MapHome } from "../src/screens/MapHome";
import { DEFAULT_FILTERS } from "../src/state/market";
import type { Repository } from "../src/api/repository";

// 로그인하러 나갔다 돌아왔을 때 지도: 내 위치 대신 보던 자리로 가고, 보던 단지 시트를 다시 연다
vi.mock("react-native", async () => ({
  ...(await vi.importActual("react-native")),
  useWindowDimensions: () => ({
    width: 390,
    height: 800,
    scale: 1,
    fontScale: 1,
  }),
}));
// 위치 권한이 이미 있어 그냥 열면 내 위치(서울)로 간다
vi.mock("expo-location", () => ({
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: async () => ({ status: "granted" }),
  getCurrentPositionAsync: async () => ({
    coords: { latitude: 37.5, longitude: 127.0 },
  }),
}));
vi.mock("../src/state/location", () => ({
  initialLocationStart: async () => "locate",
  markLocationAsked: async () => {},
}));
vi.mock("../src/components/Sheet", () => ({
  Sheet: ({ children }: any) => <aside>{children}</aside>,
}));
vi.mock("../src/screens/MarketSheets", () => ({
  ComplexContent: ({ id }: { id: string }) => <div>단지 시트 {id}</div>,
  RegionContent: () => null,
}));
const map = vi.hoisted(() => ({ props: null as any }));
vi.mock("../src/map/MapCanvas", () => ({
  default: (props: any) => {
    map.props = props;
    return (
      <button
        onClick={() =>
          props.onEvent({
            type: "camera",
            lat: 35.17,
            lng: 129.17,
            zoom: 17,
            bbox: [129.16, 35.16, 129.18, 35.18],
          })
        }
      >
        지도 이동
      </button>
    );
  },
}));
afterEach(() => {
  cleanup();
  map.props = null;
});
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function draw(extra: Partial<React.ComponentProps<typeof MapHome>> = {}) {
  const repo = {
    mode: "api",
    markers: vi.fn(async () => ({ data: { markers: [] }, meta: {} })),
  } as unknown as Repository;
  return render(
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
      {...extra}
    />,
  );
}

describe("로그인에서 돌아온 지도", () => {
  it("남겨 둔 화면이 있으면 내 위치 대신 그 자리로 가고 보던 단지 시트를 연다", async () => {
    draw({
      restoreView: {
        lat: 35.16,
        lng: 129.16,
        zoom: 16,
        selected: { kind: "complex", id: "c1" },
      },
    });
    expect(await screen.findByText("단지 시트 c1")).toBeTruthy();
    await waitFor(() =>
      expect(map.props.command).toMatchObject({
        type: "move",
        lat: 35.16,
        lng: 129.16,
        zoom: 16,
      }),
    );
    // 내 위치로 옮기지 않는다
    await act(() => wait(50));
    expect(map.props.command).toMatchObject({ lat: 35.16, lng: 129.16 });
  });

  it("남겨 둔 화면이 없으면 지금처럼 내 위치로 간다", async () => {
    draw();
    await waitFor(() =>
      expect(map.props.command).toMatchObject({
        type: "move",
        lat: 37.5,
        lng: 127.0,
      }),
    );
  });

  it("지도 위치와 고른 단지를 알린다", async () => {
    const onView = vi.fn();
    draw({
      onView,
      restoreView: {
        lat: 35.16,
        lng: 129.16,
        zoom: 16,
        selected: { kind: "complex", id: "c1" },
      },
    });
    await screen.findByText("단지 시트 c1");
    fireEvent.click(screen.getByText("지도 이동"));
    await waitFor(() =>
      expect(onView).toHaveBeenLastCalledWith({
        lat: 35.17,
        lng: 129.17,
        zoom: 17,
        selected: { kind: "complex", id: "c1" },
      }),
    );
  });
});
