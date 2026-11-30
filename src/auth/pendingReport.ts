// 메일의 리포트 링크(/?report=<id>)로 연 웹 첫 로드를 다룬다.
// 로그인이 없으면 소셜 로그인으로 나갔다 /auth/callback으로 돌아오는데, 돌아올 때 webOAuth가 주소를 /로 지운다.
// 그래서 나가기 전에 리포트 id를 세션 저장소에 두고, 돌아와서 꺼낸 뒤 지운다
type Env = {
  location: { pathname: string; search: string; hash: string };
  history: { replaceState(data: unknown, unused: string, url: string): void };
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
};

export const PENDING_REPORT_KEY = "pugurin.pendingReport";

// 주소의 ?report=를 읽고 주소창에서 지운다. 없으면 로그인 전에 남겨 둔 id를 본다
export function takeReportLink(env: Env): string | null {
  const params = new URLSearchParams(env.location.search);
  const id = params.get("report");
  if (id === null) return env.storage.getItem(PENDING_REPORT_KEY) || null;
  params.delete("report");
  const rest = params.toString();
  env.history.replaceState(
    null,
    "",
    `${env.location.pathname}${rest ? `?${rest}` : ""}${env.location.hash}`,
  );
  return id || null;
}

export function keepPendingReport(env: Pick<Env, "storage">, id: string) {
  env.storage.setItem(PENDING_REPORT_KEY, id);
}

export function clearPendingReport(env: Pick<Env, "storage">) {
  env.storage.removeItem(PENDING_REPORT_KEY);
}
