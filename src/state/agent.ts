// AI 추천 대화 상태. 뒤로 닫으면 새 대화로 시작하고, 카드로 지도에 나갔다 오면 snapshot으로 이어 본다
import { useCallback, useEffect, useRef, useState } from "react";
import { agentFailure, type AgentFailure, type AgentReply } from "../api/agent";
import type { Repository } from "../api/repository";

export type ChatTurn =
  | { role: "user"; id: string; text: string }
  | { role: "agent"; id: string; reply: AgentReply };
// 카드를 눌러 지도로 나갔다가 돌아올 때 대화를 이어 보여 주려고 맡겨 두는 값
export type AgentSnapshot = { turns: ChatTurn[]; conversationId: string | null };
export type AgentChat = {
  turns: ChatTurn[];
  loading: boolean;
  // 마지막 요청 실패. failure가 null이면 그 밖의 오류(message만 보여 준다)
  error: { failure: AgentFailure | null; message: string } | null;
  send: (text: string) => void;
  // 마지막 사용자 메시지를 다시 보낸다(말풍선은 늘리지 않는다)
  retry: () => void;
  snapshot: () => AgentSnapshot;
};

export function failureText(e: NonNullable<AgentChat["error"]>): string {
  const f = e.failure;
  if (!f) return e.message;
  if (f.reason === "not_ready") return "AI 추천은 준비 중이에요";
  if (f.reason === "unavailable")
    return "지금은 답을 드릴 수 없어요. 잠시 뒤 다시 시도해 주세요";
  // 백엔드가 한도 종류(기기·오늘 전체·AI 사용량)마다 언제 다시 되는지 문구로 주면 그대로 쓴다
  if (e.message) return e.message;
  const sec = f.retryAfter;
  // 하루 한도는 자정까지 길게 남으므로 12시간이 넘으면 "내일"로 말한다
  if (!sec || sec > 12 * 3600)
    return "질문 한도를 다 썼어요. 내일 다시 시도해 주세요";
  const wait =
    sec >= 3600 ? `${Math.ceil(sec / 3600)}시간` : `${Math.ceil(sec / 60)}분`;
  return `질문 한도를 다 썼어요. ${wait} 뒤 다시 시도해 주세요`;
}

export function useAgentChat(
  repo: Repository,
  initial?: AgentSnapshot | null,
): AgentChat {
  const [turns, setTurns] = useState<ChatTurn[]>(initial?.turns ?? []);
  const turnsRef = useRef(turns);
  turnsRef.current = turns;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<AgentChat["error"]>(null);
  // 같은 렌더 안에서 두 번 눌러도 한 번만 보내도록 ref로 잠근다
  const busy = useRef(false);
  const alive = useRef(true);
  const conversation = useRef<string | null>(initial?.conversationId ?? null);
  const lastText = useRef<string | null>(null);
  // 이어 보는 대화의 턴 ID와 겹치지 않게 그다음 번호부터 쓴다
  const nextId = useRef(
    (initial?.turns ?? []).reduce((m, t) => Math.max(m, Number(t.id) + 1 || 0), 0),
  );
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const ask = useCallback(
    (text: string) => {
      busy.current = true;
      lastText.current = text;
      setLoading(true);
      setError(null);
      repo.chatAgent(text, conversation.current).then(
        ({ data }) => {
          if (!alive.current) return;
          conversation.current = data.conversation_id;
          setTurns((t) => [
            ...t,
            { role: "agent", id: String(nextId.current++), reply: data },
          ]);
          busy.current = false;
          setLoading(false);
        },
        (e: unknown) => {
          if (!alive.current) return;
          setError({
            failure: agentFailure(e),
            message:
              e instanceof Error ? e.message : "요청을 처리할 수 없어요",
          });
          busy.current = false;
          setLoading(false);
        },
      );
    },
    [repo],
  );
  const send = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text || busy.current) return;
      setTurns((t) => [
        ...t,
        { role: "user", id: String(nextId.current++), text },
      ]);
      ask(text);
    },
    [ask],
  );
  const retry = useCallback(() => {
    if (busy.current || !lastText.current) return;
    ask(lastText.current);
  }, [ask]);
  const snapshot = useCallback(
    (): AgentSnapshot => ({
      turns: turnsRef.current,
      conversationId: conversation.current,
    }),
    [],
  );
  return { turns, loading, error, send, retry, snapshot };
}
