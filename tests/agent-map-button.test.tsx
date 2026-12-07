import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MapHome } from "../src/screens/MapHome";
import { DEFAULT_FILTERS } from "../src/state/market";
import type { Repository } from "../src/api/repository";

vi.mock("expo-location", () => ({}));
vi.mock("../src/screens/MarketSheets", () => ({
  ComplexContent: () => null,
  RegionContent: () => null,
}));
vi.mock("../src/map/MapCanvas", () => ({ default: () => null }));
afterEach(cleanup);

function setup(onAgent?: () => void) {
  render(
    <MapHome
      repo={
        {
          mode: "api",
          markers: async () => ({ data: { markers: [] }, meta: {} }),
          auctions: async () => ({ data: [], meta: {} }),
        } as unknown as Repository
      }
      filters={DEFAULT_FILTERS}
      onFilters={() => {}}
      onSearch={() => {}}
      onAgent={onAgent}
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

describe("지도의 AI 버튼", () => {
  it("renders AI button only with onAgent", () => {
    setup();
    expect(screen.queryByLabelText("AI 추천")).toBeNull();
  });

  it("calls onAgent when pressed", () => {
    const onAgent = vi.fn();
    setup(onAgent);
    fireEvent.click(screen.getByLabelText("AI 추천"));
    expect(onAgent).toHaveBeenCalledTimes(1);
  });
});
