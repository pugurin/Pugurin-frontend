import React, { useEffect, useState } from "react";
import { TextInput, View } from "react-native";
import { ApiError } from "../api/client";
import type { Repository } from "../api/repository";
import type { ReportSetting } from "../api/types";
import { Btn, T, s } from "../components/ui";
import { C } from "../theme/tokens";

// 코드를 보낸 뒤 "다시 받기"를 누를 수 있기까지(서버 간격과 같다)
const RESEND_SECONDS = 60;

// "주간 리포트 받기" 아래의 "이메일로도 받기".
// 꺼짐(주소 입력) → 대기(6자리 코드) → 켜짐(주소 표시)
export function EmailReportSetting({
  repo,
  setting,
}: {
  repo: Repository;
  // 처음 상태. 이후는 이 안에서 서버 응답으로 갱신한다(다시 읽어야 하면 부모가 key를 바꾼다)
  setting: ReportSetting;
}) {
  const [verified, setVerified] = useState(setting.email?.address ?? null);
  const [pending, setPending] = useState(setting.pending_email ?? null);
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // 코드를 보낸 시각(ms). 이 화면에서 보낸 적이 없으면 null이라 바로 다시 받을 수 있다(서버가 막으면 메시지)
  const [sentAt, setSentAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const wait =
    sentAt === null
      ? 0
      : Math.max(0, RESEND_SECONDS - Math.floor((now - sentAt) / 1000));
  useEffect(() => {
    if (wait <= 0) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [wait > 0]);

  // 서버 호출 한 번. 실패하면 서버 메시지를 보이고 code를 돌려준다
  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      setError(e instanceof Error ? e.message : "처리하지 못했어요");
      if (e instanceof ApiError && e.code === "EXPIRED") {
        // 만료·횟수 초과: 처음부터 다시
        setPending(null);
        setCode("");
      }
    } finally {
      setBusy(false);
    }
  };
  const send = (to: string) =>
    run(async () => {
      await repo.requestEmailCode(to);
      setPending(to);
      setCode("");
      setSentAt(Date.now());
      setNow(Date.now());
    });
  const verify = () =>
    run(async () => {
      const r = await repo.verifyEmailCode(code);
      setVerified(r.email?.address ?? null);
      setPending(r.pending_email ?? null);
      setCode("");
      setAddress("");
    });
  const remove = () =>
    run(async () => {
      await repo.removeEmail();
      setVerified(null);
      setPending(null);
    });

  const typed = address.trim().toLowerCase();
  return (
    <View
      style={{
        paddingVertical: 12,
        gap: 8,
        borderBottomWidth: 1,
        borderColor: C.rule,
      }}
    >
      <T>이메일로도 받기</T>
      {verified && (
        <T size={14} color={C.muted}>
          {pending ? `지금 받는 주소: ${verified}` : "받는 주소"}
        </T>
      )}
      {verified && !pending ? (
        <View style={[s.between, { gap: 8 }]}>
          <T bold style={{ flex: 1 }}>
            {verified}
          </T>
          <Btn small secondary disabled={busy} onPress={remove}>
            끄기
          </Btn>
        </View>
      ) : pending ? (
        <>
          <T size={14} color={C.muted}>
            {`${pending}로 보낸 6자리 코드를 입력해 주세요`}
          </T>
          <View style={s.row}>
            <TextInput
              value={code}
              onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))}
              maxLength={6}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              accessibilityLabel="인증 코드 6자리"
              style={[s.input, { flex: 1, fontSize: 16, height: 48 }]}
            />
            <Btn
              small
              disabled={code.length !== 6 || busy}
              onPress={verify}
              style={{ height: 48 }}
            >
              확인
            </Btn>
          </View>
          <View style={[s.row, { gap: 8 }]}>
            <Btn
              small
              secondary
              disabled={wait > 0 || busy}
              onPress={() => send(pending)}
            >
              {wait > 0 ? `다시 받기 (${wait}초)` : "다시 받기"}
            </Btn>
            <Btn
              small
              secondary
              disabled={busy}
              onPress={() => {
                setPending(null);
                setError(null);
              }}
            >
              주소 바꾸기
            </Btn>
          </View>
        </>
      ) : (
        <View style={s.row}>
          <TextInput
            value={address}
            onChangeText={setAddress}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            maxLength={254}
            placeholder="이메일 주소"
            accessibilityLabel="이메일 주소"
            style={[s.input, { flex: 1, fontSize: 16, height: 48 }]}
          />
          <Btn
            small
            disabled={typed === "" || busy}
            onPress={() => send(typed)}
            style={{ height: 48 }}
          >
            인증 코드 받기
          </Btn>
        </View>
      )}
      {error && (
        <T size={14} color={C.brown}>
          {error}
        </T>
      )}
    </View>
  );
}
