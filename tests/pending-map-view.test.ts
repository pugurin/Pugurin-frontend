import { describe, expect, it } from "vitest";
import {
  clearMapView,
  keepMapView,
  PENDING_MAP_VIEW_KEY,
  takeMapView,
} from "../src/state/pendingMapView";

function memory() {
  const values: Record<string, string> = {};
  return {
    values,
    storage: {
      getItem: (k: string) => values[k] ?? null,
      setItem: (k: string, v: string) => {
        values[k] = v;
      },
      removeItem: (k: string) => {
        delete values[k];
      },
    },
  };
}

const view = {
  lat: 35.16,
  lng: 129.16,
  zoom: 16,
  selected: { kind: "complex" as const, id: "c1" },
};

describe("로그인 전 지도 화면 기억", () => {
  it("남겨 둔 화면을 꺼내면 돌려주고 지운다", () => {
    const { storage, values } = memory();
    keepMapView({ storage }, view, 1000);
    expect(takeMapView({ storage }, 2000)).toEqual(view);
    expect(values[PENDING_MAP_VIEW_KEY]).toBeUndefined();
    expect(takeMapView({ storage }, 2000)).toBeNull();
  });

  it("고른 시트가 없어도 지도 위치만 돌려준다", () => {
    const { storage } = memory();
    keepMapView({ storage }, { lat: 35.1, lng: 129.1, zoom: 14 }, 1000);
    expect(takeMapView({ storage }, 2000)).toEqual({
      lat: 35.1,
      lng: 129.1,
      zoom: 14,
    });
  });

  it("10분이 지난 화면은 버린다", () => {
    const { storage, values } = memory();
    keepMapView({ storage }, view, 0);
    expect(takeMapView({ storage }, 10 * 60 * 1000 + 1)).toBeNull();
    expect(values[PENDING_MAP_VIEW_KEY]).toBeUndefined();
  });

  it("깨진 값은 버린다", () => {
    const { storage, values } = memory();
    values[PENDING_MAP_VIEW_KEY] = "{oops";
    expect(takeMapView({ storage })).toBeNull();
    values[PENDING_MAP_VIEW_KEY] = JSON.stringify({ lat: "x", savedAt: 0 });
    expect(takeMapView({ storage }, 0)).toBeNull();
  });

  it("로그인하지 않고 닫으면 지운다", () => {
    const { storage, values } = memory();
    keepMapView({ storage }, view);
    clearMapView({ storage });
    expect(values[PENDING_MAP_VIEW_KEY]).toBeUndefined();
  });
});
