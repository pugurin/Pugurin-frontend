import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Linking } from "react-native";
import { ApiClient, ApiError } from "../src/api/client";
import { Repository, sampleLeisurePlaces } from "../src/api/repository";
import type { BBox, LeisurePlace, LeisurePlaces } from "../src/api/types";
import { LeisureExploreContent } from "../src/screens/LeisureExploreContent";
import {
  distanceLabel,
  josa,
  movedAway,
  shortAddress,
  tooWide,
} from "../src/state/leisureExplore";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const BOX: BBox = [129.15, 35.15, 129.17, 35.17];

const place = (i: number, over: Partial<LeisurePlace> = {}): LeisurePlace => ({
  id: `p${i}`,
  kind: "karaoke",
  name: `노래방${i}`,
  category: "코인노래방",
  address: "부산 해운대구 구남로 1",
  phone: null,
  lat: 35.16 + i * 0.001,
  lng: 129.16,
  place_url: `http://place.map.kakao.com/${i}`,
  image: {
    url: `https://img/${i}.jpg`,
    thumbnail_url: `https://thumb/${i}.jpg`,
    source_url: `https://blog/${i}`,
  },
  ...over,
});

const page = (items: LeisurePlace[], total = items.length, over: Partial<LeisurePlaces> = {}) => ({
  data: {
    items,
    total,
    offset: 0,
    capped: [],
    unavailable_kinds: [],
    unavailable_reason: null,
    ...over,
  } as LeisurePlaces,
  meta: { source_attribution: "카카오 로컬 · 사진: 카카오 이미지 검색" },
});

function fakeRepo(impl: (...a: any[]) => Promise<any>) {
  const leisurePlaces = vi.fn(impl);
  return { repo: { leisurePlaces } as unknown as Repository, leisurePlaces };
}

describe("놀거리 탐색 계산", () => {
  it("0.2도보다 넓은 화면은 너무 넓다", () => {
    expect(tooWide(BOX)).toBe(false);
    expect(tooWide([129.0, 35.0, 129.3, 35.1])).toBe(true);
  });
  it("가운데가 1/4 넘게 옮겨졌거나 확대·축소하면 다시 찾기를 보인다", () => {
    expect(movedAway(BOX, BOX)).toBe(false);
    expect(movedAway(BOX, [129.152, 35.15, 129.172, 35.17])).toBe(false);
    expect(movedAway(BOX, [129.16, 35.15, 129.18, 35.17])).toBe(true);
    expect(movedAway(BOX, [129.14, 35.14, 129.18, 35.18])).toBe(true);
  });
  it("거리와 짧은 주소", () => {
    const c = { lat: 35.16, lng: 129.16 };
    expect(distanceLabel(place(0, { lat: 35.1631 }), c)).toBe("340m");
    expect(distanceLabel(place(0, { lat: 35.175 }), c)).toBe("1.7km");
    expect(shortAddress("부산광역시 해운대구 우동 1")).toBe("해운대구 우동 1");
  });
});

describe("샘플 모드", () => {
  it("범위 안에서 가까운 순으로 업종을 골라 쪽을 나눠 준다", async () => {
    const all = sampleLeisurePlaces(BOX, [], 0, 100);
    expect(all.total).toBeGreaterThan(10);
    for (const p of all.items) {
      expect(p.lat).toBeGreaterThanOrEqual(BOX[1]);
      expect(p.lat).toBeLessThanOrEqual(BOX[3]);
      expect(p.lng).toBeGreaterThanOrEqual(BOX[0]);
      expect(p.lng).toBeLessThanOrEqual(BOX[2]);
    }
    const bowling = sampleLeisurePlaces(BOX, ["bowling"], 0, 10);
    expect(bowling.items.every((p) => p.kind === "bowling")).toBe(true);
    const second = sampleLeisurePlaces(BOX, [], 10, 10);
    expect(second.items[0].id).toBe(all.items[10].id);
  });
  it("실제 모드에서는 스위치 없이 서버 /leisure/places를 부른다", async () => {
    const body = { data: { items: [], total: 0, offset: 0 }, meta: {} };
    const fetcher = vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));
    const repo = new Repository("api", new ApiClient("http://x/api/v1", "d", fetcher as any));
    expect(await repo.leisurePlaces(BOX, ["bowling"], 0, 10)).not.toBeNull();
    const url = String((fetcher.mock.calls[0] as any[])[0]);
    expect(url).toContain("http://x/api/v1/leisure/places?");
    expect(url).toContain("kind=bowling");
  });
});

describe("놀거리 탐색 시트", () => {
  it("사진 카드를 보이고, 누르면 카카오맵이 아니라 우리 지도에서 그 놀거리를 고른다", async () => {
    const { repo, leisurePlaces } = fakeRepo(async () =>
      page([place(0), place(1, { image: null, kind: "bowling", name: "볼링장1", category: "볼링장" })], 2),
    );
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    const onSelect = vi.fn();
    render(
      <LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} onSelect={onSelect} />,
    );
    expect(await screen.findByText("이 지역 놀거리 2곳")).toBeTruthy();
    expect(leisurePlaces).toHaveBeenCalledWith(BOX, [], 0, 10, expect.anything());
    expect(screen.getByLabelText("노래방0 사진")).toBeTruthy();
    // 사진이 없으면 업종 그림
    expect(screen.getByText("사진이 없어요")).toBeTruthy();
    expect(screen.queryByText("이 지역에서 다시 찾기")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /노래방0, 코인노래방/ }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: "p0" }));
    expect(openURL).not.toHaveBeenCalled();
  });

  it("지도에서 고른 놀거리 카드는 고른 상태로 보인다", async () => {
    const { repo } = fakeRepo(async () => page([place(0), place(1)], 2));
    render(
      <LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} selectedId="p1" />,
    );
    const card = await screen.findByRole("button", { name: /노래방1, 코인노래방/ });
    expect(card.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("button", { name: /노래방0, 코인노래방/ }).getAttribute("aria-selected")).not.toBe("true");
  });

  it("불러온 놀거리 목록을 지도에 알린다(더 보기까지 이어서)", async () => {
    const { repo } = fakeRepo(async (_b, _k, offset) =>
      offset === 0 ? page([place(0)], 2, { capped: ["karaoke"] }) : page([place(1)], 2),
    );
    const onItems = vi.fn();
    render(
      <LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} onItems={onItems} />,
    );
    await screen.findByText("노래방0");
    expect(onItems).toHaveBeenLastCalledWith([expect.objectContaining({ id: "p0" })]);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    });
    expect(onItems).toHaveBeenLastCalledWith([
      expect.objectContaining({ id: "p0" }),
      expect.objectContaining({ id: "p1" }),
    ]);
  });

  it("업종 칩을 고르면 그 업종만 다시 찾는다", async () => {
    const { repo, leisurePlaces } = fakeRepo(async () => page([]));
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("이 지역엔 놀거리가 없어요")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "방탈출카페" }));
    });
    expect(leisurePlaces).toHaveBeenLastCalledWith(BOX, ["escape_room"], 0, 10, expect.anything());
    expect(await screen.findByText("이 지역엔 방탈출카페가 없어요")).toBeTruthy();
  });

  it("더 보기는 다음 쪽을 이어 붙인다", async () => {
    const { repo, leisurePlaces } = fakeRepo(async (_b, _k, offset) =>
      offset === 0 ? page([place(0)], 2, { capped: ["karaoke"] }) : page([place(1)], 2),
    );
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("이 지역 놀거리 2곳 이상")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    });
    expect(leisurePlaces).toHaveBeenLastCalledWith(BOX, [], 1, 10, expect.anything());
    expect(screen.getByText("노래방1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "더 보기" })).toBeNull();
  });

  it("지도를 옮기면 이 지역에서 다시 찾기", async () => {
    const { repo } = fakeRepo(async () => page([place(0)]));
    const again = vi.fn();
    render(
      <LeisureExploreContent
        repo={repo}
        bbox={BOX}
        mapBBox={[129.17, 35.15, 129.19, 35.17]}
        onSearchHere={again}
      />,
    );
    fireEvent.click(await screen.findByRole("button", { name: /이 지역에서 다시 찾기/ }));
    expect(again).toHaveBeenCalled();
  });

  it("준비 중·실패를 알린다", async () => {
    const { repo } = fakeRepo(async () => null);
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("놀거리 탐색은 준비 중이에요")).toBeTruthy();
    cleanup();
    const failing = fakeRepo(async () => page([], 0, { unavailable_reason: "source_unavailable" }));
    render(<LeisureExploreContent repo={failing.repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("놀거리를 불러오지 못했어요")).toBeTruthy();
  });
});

describe("리뷰 반영(#193)", () => {
  it("조사는 받침을 보고 고른다", () => {
    expect(josa("PC방", "이", "가")).toBe("PC방이");
    expect(josa("방탈출카페", "은", "는")).toBe("방탈출카페는");
    expect(josa("노래방·보드게임카페", "은", "는")).toBe("노래방·보드게임카페는");
    expect(josa("PC", "은", "는")).toBe("PC는");
  });

  it("샘플 가게가 겹치지 않고 모두 범위 안에 있다", () => {
    const all = sampleLeisurePlaces(BOX, [], 0, 100).items;
    const spots = new Set(all.map((p) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`));
    expect(spots.size).toBe(all.length);
  });

  it("더 보기에서 카카오가 전부 실패하면 지금 목록·개수를 두고 안내한다", async () => {
    const { repo } = fakeRepo(async (_b, _k, offset) =>
      offset === 0
        ? page([place(0)], 2)
        : page([], 0, { unavailable_reason: "source_unavailable" }),
    );
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("이 지역 놀거리 2곳")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    });
    expect(screen.getByText("이 지역 놀거리 2곳")).toBeTruthy();
    expect(screen.getByText("노래방0")).toBeTruthy();
    expect(screen.getByText("더 불러오지 못했어요. 다시 눌러 주세요")).toBeTruthy();
    expect(screen.getByRole("button", { name: "더 보기" })).toBeTruthy();
  });

  it("더 보기가 네트워크 오류면 안내하고 다시 누를 수 있다", async () => {
    const { repo } = fakeRepo(async (_b, _k, offset) => {
      if (offset > 0) throw new ApiError("네트워크에 연결할 수 없어요");
      return page([place(0)], 2);
    });
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    await screen.findByText("노래방0");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    });
    expect(screen.getByText("네트워크에 연결할 수 없어요")).toBeTruthy();
  });

  it("둘째 쪽에서 받은 업종은 '불러오지 못했어요' 안내에서 빠진다", async () => {
    const { repo } = fakeRepo(async (_b, _k, offset) =>
      offset === 0
        ? page([place(0)], 2, { unavailable_kinds: ["karaoke", "escape_room"] })
        : page([place(1)], 2, { unavailable_kinds: ["escape_room"], capped: ["karaoke"] }),
    );
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("노래방·방탈출카페는 불러오지 못했어요")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    });
    expect(screen.getByText("방탈출카페는 불러오지 못했어요")).toBeTruthy();
    expect(screen.getByText("이 지역 놀거리 2곳 이상")).toBeTruthy();
  });

  it("업종을 바꾸면 이전 요청이 끝나도 로딩이 꺼지지 않는다", async () => {
    let finishFirst: (v: unknown) => void = () => {};
    const { repo } = fakeRepo((_b, kinds) =>
      kinds.length === 0
        ? new Promise((res) => {
            finishFirst = res;
          })
        : new Promise(() => {}), // 둘째 요청은 아직 안 끝남
    );
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "볼링장" }));
    });
    await act(async () => {
      finishFirst(page([place(0)]));
    });
    expect(screen.getByText("정보를 불러오는 중…")).toBeTruthy();
    expect(screen.queryByText("노래방0")).toBeNull();
  });

  it("서버에 API가 아직 없으면(404) 준비 중으로 보인다", async () => {
    const { repo } = fakeRepo(async () => {
      throw new ApiError("요청한 경로를 찾을 수 없습니다", "RESOURCE_NOT_FOUND");
    });
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    expect(await screen.findByText("놀거리 탐색은 준비 중이에요")).toBeTruthy();
    expect(screen.queryByText("요청한 경로를 찾을 수 없습니다")).toBeNull();
  });

  it("다시 찾기로 범위가 바뀌어도 고른 업종이 남는다", async () => {
    const { repo, leisurePlaces } = fakeRepo(async () => page([place(0)]));
    const view = render(
      <LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />,
    );
    await screen.findByText("노래방0");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "당구장" }));
    });
    const moved: BBox = [129.17, 35.15, 129.19, 35.17];
    await act(async () => {
      view.rerender(
        <LeisureExploreContent repo={repo} bbox={moved} mapBBox={moved} onSearchHere={() => {}} />,
      );
    });
    expect(leisurePlaces).toHaveBeenLastCalledWith(moved, ["billiards"], 0, 10, expect.anything());
  });

  it("사진 출처 링크는 가게 이름을 붙이고, http(s)가 아니면 열지 않는다", async () => {
    const openURL = vi.spyOn(Linking, "openURL").mockResolvedValue(true);
    const { repo } = fakeRepo(async () =>
      page([
        place(0, {
          place_url: "javascript:alert(1)",
          image: { url: "https://img/0.jpg", thumbnail_url: "https://thumb/0.jpg", source_url: "https://blog/0" },
        }),
      ]),
    );
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    fireEvent.click(await screen.findByLabelText("노래방0 사진 출처"));
    expect(openURL).toHaveBeenCalledWith("https://blog/0");
    openURL.mockClear();
    fireEvent.click(screen.getByLabelText(/노래방0, 코인노래방/));
    expect(openURL).not.toHaveBeenCalled();
  });
});

describe("재리뷰 반영(#193)", () => {
  it("더 보기를 불러오는 중에 업종을 바꿔도 더 보기 버튼이 막히지 않는다", async () => {
    const { repo } = fakeRepo((_b, kinds, offset) =>
      offset > 0
        ? new Promise(() => {}) // 더 보기 응답은 오지 않은 채 취소된다
        : Promise.resolve(
            kinds.length ? page([place(2)], 5) : page([place(0)], 5),
          ),
    );
    render(<LeisureExploreContent repo={repo} bbox={BOX} mapBBox={BOX} onSearchHere={() => {}} />);
    await screen.findByText("노래방0");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "더 보기" }));
    });
    expect(screen.getByRole("button", { name: "불러오는 중…" })).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "노래방" }));
    });
    expect(await screen.findByText("노래방2")).toBeTruthy();
    expect(screen.getByRole("button", { name: "더 보기" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "불러오는 중…" })).toBeNull();
  });
});


describe("노래방 그림", () => {
  it("노래방은 녹음 마이크가 아니라 손에 드는 노래방 마이크(mic-vocal)다", async () => {
    const { ICONS } = await import("../src/components/ui");
    const { MicVocal } = await import("lucide-react-native");
    expect(ICONS.karaoke).toBe(MicVocal);
  });
});
