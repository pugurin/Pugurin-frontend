import { describe, expect, it } from "vitest";
import { ApiClient } from "../src/api/client";
import { Repository } from "../src/api/repository";
import { COMPLEXES } from "../src/api/fixtures";
import { DEFAULT_FILTERS } from "../src/state/market";
import {
  agentFilters,
  agentFailure,
  sampleAgentReply,
  type AgentReply,
} from "../src/api/agent";

const REPLY: AgentReply = {
  conversation_id: "c2",
  reply: "찾았어요",
  recommendations: [],
  needs_more_info: false,
  applied_conditions: null,
};

type Call = { url: string; init: RequestInit };
const api = (calls: Call[], data: unknown = REPLY) =>
  new Repository(
    "api",
    new ApiClient("http://api", "d", async (url, init) => {
      calls.push({ url: String(url), init: init ?? {} });
      return new Response(JSON.stringify({ data }));
    }),
  );
const failing = (status: number, code?: string, headers?: HeadersInit) =>
  new Repository(
    "api",
    new ApiClient(
      "http://api",
      "d",
      async () =>
        new Response(
          JSON.stringify(code ? { error: { code, message: "안 돼요" } } : {}),
          { status, headers },
        ),
    ),
  );
const caught = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e) => e,
  );

describe("채팅 에이전트 API", () => {
  it("posts message and conversation id", async () => {
    const calls: Call[] = [];
    const result = await api(calls).chatAgent("해운대 5억 아파트", "c1");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("http://api/agent/chat");
    expect(calls[0].init.method).toBe("POST");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers["X-Device-Id"]).toBe("d");
    expect(JSON.parse(String(calls[0].init.body))).toEqual({
      conversation_id: "c1",
      message: "해운대 5억 아파트",
    });
    expect(result.data).toEqual(REPLY);
  });

  it("first message sends null conversation id", async () => {
    const calls: Call[] = [];
    await api(calls).chatAgent("해운대", null);
    expect(JSON.parse(String(calls[0].init.body)).conversation_id).toBeNull();
  });

  it("maps 404 to not_ready", async () => {
    const e = await caught(failing(404).chatAgent("해운대", null));
    expect(agentFailure(e)).toEqual({ reason: "not_ready" });
  });

  it("maps 503 to unavailable", async () => {
    const e = await caught(
      failing(503, "SOURCE_UNAVAILABLE").chatAgent("해운대", null),
    );
    expect(agentFailure(e)).toEqual({ reason: "unavailable" });
  });

  it("maps 429", async () => {
    const e = await caught(
      failing(429, "RATE_LIMITED", { "Retry-After": "120" }).chatAgent(
        "해운대",
        null,
      ),
    );
    expect(agentFailure(e)).toEqual({
      reason: "rate_limited",
      retryAfter: 120,
    });
  });

  it("validation error is not a failure reason", async () => {
    const e = await caught(
      failing(400, "VALIDATION_ERROR").chatAgent("해운대", null),
    );
    expect(e).toMatchObject({ code: "VALIDATION_ERROR" });
    expect(agentFailure(e)).toBeNull();
  });

  it("sample asks back without region", () => {
    const { data } = sampleAgentReply("집 사고 싶어", null);
    expect(data.needs_more_info).toBe(true);
    expect(data.recommendations).toHaveLength(0);
    expect(data.conversation_id).not.toBe("");
  });

  it("sample recommends complex and auction", () => {
    const { data } = sampleAgentReply("해운대 5억 이하 아파트", null);
    const kinds = data.recommendations.map((r) => r.kind);
    expect(kinds).toContain("complex");
    expect(kinds).toContain("auction");
    const ids = COMPLEXES.map((c) => c.id);
    for (const r of data.recommendations)
      if (r.kind === "complex") expect(ids).toContain(r.complex_id);
    expect(data.reply.startsWith("샘플 응답이에요.")).toBe(true);
  });

  it("sample keeps conversation id", () => {
    expect(sampleAgentReply("더 싼 거", "c9").data.conversation_id).toBe("c9");
  });

  it("sample declines land", () => {
    const { data } = sampleAgentReply("해운대 땅 사고 싶어", null);
    expect(data.recommendations).toHaveLength(0);
    expect(data.reply).toContain("준비 중");
  });

  it("sample mode does not call the network", async () => {
    const repo = new Repository(
      "sample",
      new ApiClient("http://api", "d", async () => {
        throw new Error("네트워크를 부르면 안 돼요");
      }),
    );
    const { data } = await repo.chatAgent("해운대 아파트", null);
    expect(data.recommendations.length).toBeGreaterThan(0);
  });

  it("agentFilters switches the map tab to the deal and type the AI searched", () => {
    const f = { ...DEFAULT_FILTERS, price_max: 1 };
    expect(
      agentFilters(f, {
        region: "수영구",
        property_type: "officetel",
        deal_type: "monthly",
        price_max: null,
      }),
    ).toEqual({
      ...DEFAULT_FILTERS,
      property_type: "officetel",
      deal_type: "monthly",
    });
  });

  it("agentFilters keeps the map as is when nothing differs or the search was auctions only", () => {
    expect(
      agentFilters(DEFAULT_FILTERS, {
        region: "해운대구",
        property_type: "apartment",
        deal_type: "sale",
      }),
    ).toBeNull();
    expect(
      agentFilters(DEFAULT_FILTERS, {
        region: "해운대구",
        property_type: null,
        deal_type: null,
      }),
    ).toBeNull();
    expect(agentFilters(DEFAULT_FILTERS, null)).toBeNull();
    expect(
      agentFilters(DEFAULT_FILTERS, {
        region: "x",
        property_type: "castle",
        deal_type: "rent",
      }),
    ).toBeNull();
  });
});
