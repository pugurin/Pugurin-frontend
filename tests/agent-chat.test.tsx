import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { ApiError } from "../src/api/client";
import type { AgentReply } from "../src/api/agent";
import type { Repository } from "../src/api/repository";
import {
  CONVERSATION_RESET,
  canRetry,
  failureText,
  useAgentChat,
} from "../src/state/agent";

afterEach(cleanup);

const reply = (id: string, text = "찾았어요"): AgentReply => ({
  conversation_id: id,
  reply: text,
  recommendations: [],
  needs_more_info: false,
  applied_conditions: null,
});
type Chat = (m: string, c: string | null) => Promise<{ data: AgentReply }>;
const repoOf = (chatAgent: Chat) => ({ chatAgent }) as unknown as Repository;
// 응답을 붙잡아 두었다가 원할 때 돌려준다
function held() {
  let resolve!: (v: { data: AgentReply }) => void;
  const p = new Promise<{ data: AgentReply }>((r) => (resolve = r));
  return { p, resolve };
}

describe("useAgentChat", () => {
  it("sends trimmed text and appends turns", async () => {
    const chat = vi.fn<Chat>(async () => ({ data: reply("c1") }));
    const { result } = renderHook(() => useAgentChat(repoOf(chat)));
    act(() => result.current.send("  해운대  "));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(chat).toHaveBeenCalledWith("해운대", null);
    expect(result.current.turns.map((t) => t.role)).toEqual(["user", "agent"]);
    expect(result.current.turns[0]).toMatchObject({ text: "해운대" });
  });

  it("reuses conversation id", async () => {
    const chat = vi.fn<Chat>(async () => ({ data: reply("c1") }));
    const { result } = renderHook(() => useAgentChat(repoOf(chat)));
    act(() => result.current.send("해운대"));
    await waitFor(() => expect(result.current.turns).toHaveLength(2));
    act(() => result.current.send("더 싼 거"));
    await waitFor(() => expect(result.current.turns).toHaveLength(4));
    expect(chat).toHaveBeenLastCalledWith("더 싼 거", "c1");
  });

  it("ignores empty text", () => {
    const chat = vi.fn<Chat>(async () => ({ data: reply("c1") }));
    const { result } = renderHook(() => useAgentChat(repoOf(chat)));
    act(() => result.current.send("   "));
    expect(chat).not.toHaveBeenCalled();
    expect(result.current.turns).toHaveLength(0);
  });

  it("ignores send while loading", async () => {
    const h = held();
    const chat = vi.fn<Chat>(() => h.p);
    const { result } = renderHook(() => useAgentChat(repoOf(chat)));
    act(() => {
      result.current.send("해운대");
    });
    act(() => {
      result.current.send("수영구");
    });
    expect(chat).toHaveBeenCalledTimes(1);
    expect(result.current.loading).toBe(true);
    await act(async () => h.resolve({ data: reply("c1") }));
    expect(result.current.turns).toHaveLength(2);
  });

  it("keeps history on error", async () => {
    const chat = vi
      .fn<Chat>()
      .mockResolvedValueOnce({ data: reply("c1") })
      .mockRejectedValueOnce(new ApiError("한도", "RATE_LIMITED"));
    const { result } = renderHook(() => useAgentChat(repoOf(chat)));
    act(() => result.current.send("해운대"));
    await waitFor(() => expect(result.current.turns).toHaveLength(2));
    act(() => result.current.send("수영구"));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.turns.map((t) => t.role)).toEqual([
      "user",
      "agent",
      "user",
    ]);
    expect(result.current.error?.failure?.reason).toBe("rate_limited");
    expect(result.current.loading).toBe(false);
  });

  it("retry resends last message", async () => {
    const chat = vi
      .fn<Chat>()
      .mockResolvedValueOnce({ data: reply("c1") })
      .mockRejectedValueOnce(new ApiError("장애", "SOURCE_UNAVAILABLE"))
      .mockResolvedValueOnce({ data: reply("c1", "다시 찾았어요") });
    const { result } = renderHook(() => useAgentChat(repoOf(chat)));
    act(() => result.current.send("해운대"));
    await waitFor(() => expect(result.current.turns).toHaveLength(2));
    act(() => result.current.send("수영구"));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.turns).toHaveLength(4));
    expect(chat).toHaveBeenLastCalledWith("수영구", "c1");
    expect(result.current.error).toBeNull();
    expect(result.current.turns.filter((t) => t.role === "user")).toHaveLength(
      2,
    );
  });

  it("ignores response after unmount", async () => {
    const h = held();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { result, unmount } = renderHook(() =>
      useAgentChat(repoOf(() => h.p)),
    );
    act(() => result.current.send("해운대"));
    unmount();
    await act(async () => h.resolve({ data: reply("c1") }));
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe("useAgentChat 리뷰 반영", () => {
  it("marks a new conversation when the server forgot the old one", async () => {
    const ids = ["c1", "c2"];
    const chat = vi.fn<Chat>(async () => ({ data: reply(ids.shift()!) }));
    const { result } = renderHook(() => useAgentChat(repoOf(chat)));
    act(() => result.current.send("해운대"));
    await waitFor(() => expect(result.current.turns).toHaveLength(2));
    act(() => result.current.send("첫 번째 거"));
    await waitFor(() => expect(result.current.turns).toHaveLength(5));
    expect(chat).toHaveBeenLastCalledWith("첫 번째 거", "c1");
    expect(result.current.turns.map((t) => t.role)).toEqual([
      "user",
      "agent",
      "user",
      "notice",
      "agent",
    ]);
    expect(result.current.turns[3]).toMatchObject({ text: CONVERSATION_RESET });
  });

  it("reset starts a new conversation", async () => {
    const chat = vi.fn<Chat>(async () => ({ data: reply("c1") }));
    const { result } = renderHook(() => useAgentChat(repoOf(chat)));
    act(() => result.current.send("해운대"));
    await waitFor(() => expect(result.current.turns).toHaveLength(2));
    act(() => result.current.reset());
    expect(result.current.turns).toEqual([]);
    act(() => result.current.send("수영구"));
    await waitFor(() => expect(result.current.turns).toHaveLength(2));
    expect(chat).toHaveBeenLastCalledWith("수영구", null);
    expect(result.current.turns.some((t) => t.role === "notice")).toBe(false);
  });

  it("an answer that arrives after closing is kept, not dropped", async () => {
    const h = held();
    const onLate = vi.fn();
    const { result, unmount } = renderHook(() =>
      useAgentChat(
        repoOf(() => h.p),
        null,
        onLate,
      ),
    );
    act(() => result.current.send("해운대"));
    unmount();
    await act(async () => h.resolve({ data: reply("c1", "늦은 답") }));
    expect(onLate).toHaveBeenCalledTimes(1);
    const kept = onLate.mock.calls[0][0];
    expect(kept.conversationId).toBe("c1");
    expect(kept.turns.map((t: { role: string }) => t.role)).toEqual([
      "user",
      "agent",
    ]);
  });

  it("hides retry for long waits", () => {
    const limited = (retryAfter?: number) => ({
      failure: { reason: "rate_limited" as const, retryAfter },
      message: "",
    });
    expect(canRetry(limited(40))).toBe(true);
    expect(canRetry(limited(5 * 3600))).toBe(false);
    expect(canRetry(limited())).toBe(false);
    expect(canRetry({ failure: { reason: "not_ready" }, message: "" })).toBe(
      false,
    );
    expect(canRetry({ failure: { reason: "unavailable" }, message: "" })).toBe(
      true,
    );
  });
});

describe("useAgentChat 이어 보기", () => {
  it("restores saved turns and conversation", async () => {
    const chat = vi.fn<Chat>(async () => ({ data: reply("c1") }));
    const first = renderHook(() => useAgentChat(repoOf(chat)));
    act(() => first.result.current.send("해운대"));
    await waitFor(() => expect(first.result.current.turns).toHaveLength(2));
    const saved = first.result.current.snapshot();
    first.unmount();
    const { result } = renderHook(() => useAgentChat(repoOf(chat), saved));
    expect(result.current.turns).toHaveLength(2);
    act(() => result.current.send("더 싼 거"));
    await waitFor(() => expect(result.current.turns).toHaveLength(4));
    expect(chat).toHaveBeenLastCalledWith("더 싼 거", "c1");
    expect(new Set(result.current.turns.map((t) => t.id)).size).toBe(4);
  });
});

describe("failureText", () => {
  it("explains each failure", () => {
    expect(failureText({ failure: { reason: "not_ready" }, message: "" })).toBe(
      "AI 추천은 준비 중이에요",
    );
    expect(
      failureText({ failure: { reason: "unavailable" }, message: "" }),
    ).toBe("지금은 답을 드릴 수 없어요. 잠시 뒤 다시 시도해 주세요");
    expect(
      failureText({
        failure: { reason: "rate_limited", retryAfter: 120 },
        message: "",
      }),
    ).toBe("질문 한도를 다 썼어요. 2분 뒤 다시 시도해 주세요");
    expect(
      failureText({ failure: { reason: "rate_limited" }, message: "" }),
    ).toBe("질문 한도를 다 썼어요. 내일 다시 시도해 주세요");
    expect(
      failureText({
        failure: { reason: "rate_limited", retryAfter: 3 * 3600 },
        message: "",
      }),
    ).toBe("질문 한도를 다 썼어요. 3시간 뒤 다시 시도해 주세요");
    expect(
      failureText({
        failure: { reason: "rate_limited", retryAfter: 20 * 3600 },
        message: "",
      }),
    ).toBe("질문 한도를 다 썼어요. 내일 다시 시도해 주세요");
    // 백엔드가 한도 종류(기기·오늘 전체·AI 사용량)마다 문구를 주면 그대로 보여 준다
    expect(
      failureText({
        failure: { reason: "rate_limited", retryAfter: 37 },
        message: "AI 사용량이 많아 잠시 쉬고 있어요. 1분 뒤 다시 시도해 주세요",
      }),
    ).toBe("AI 사용량이 많아 잠시 쉬고 있어요. 1분 뒤 다시 시도해 주세요");
    expect(failureText({ failure: null, message: "요청 값이 이상해요" })).toBe(
      "요청 값이 이상해요",
    );
  });
});
