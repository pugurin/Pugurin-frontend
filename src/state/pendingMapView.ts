// 로그인하지 않고 관심 별을 눌러 로그인할 때 보던 지도 화면(위치·열린 단지·경매 시트)을 기억한다.
// 웹 소셜 로그인은 페이지를 떠났다 /auth/callback으로 돌아와 앱이 처음부터 다시 열리므로,
// 나가기 전에 세션 저장소에 두고 돌아와서 꺼낸 뒤 지운다(pendingReport와 같은 방식)
type Env = { storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> };

export type MapView = {
  lat: number;
  lng: number;
  zoom: number;
  // 열려 있던 시트. 단지·경매만 되살린다
  selected?: { kind: "complex" | "auction"; id: string };
};

export const PENDING_MAP_VIEW_KEY = "pugurin.pendingMapView";
// 로그인하러 나갔다 이보다 늦게 돌아오면(같은 탭을 한참 뒤 새로 고침 등) 되살리지 않는다
const MAX_AGE_MS = 10 * 60 * 1000;

export function keepMapView(env: Env, view: MapView, now = Date.now()) {
  env.storage.setItem(
    PENDING_MAP_VIEW_KEY,
    JSON.stringify({ ...view, savedAt: now }),
  );
}

export function clearMapView(env: Env) {
  env.storage.removeItem(PENDING_MAP_VIEW_KEY);
}

// 남겨 둔 화면을 꺼내고 지운다. 없거나 깨졌거나 오래됐으면 null
export function takeMapView(env: Env, now = Date.now()): MapView | null {
  const raw = env.storage.getItem(PENDING_MAP_VIEW_KEY);
  if (raw === null) return null;
  clearMapView(env);
  try {
    const v = JSON.parse(raw);
    const num = (n: unknown): n is number =>
      typeof n === "number" && Number.isFinite(n);
    if (!num(v?.lat) || !num(v.lng) || !num(v.zoom) || !num(v.savedAt))
      return null;
    if (now - v.savedAt > MAX_AGE_MS) return null;
    const view: MapView = { lat: v.lat, lng: v.lng, zoom: v.zoom };
    const s = v.selected;
    if (
      s &&
      (s.kind === "complex" || s.kind === "auction") &&
      typeof s.id === "string" &&
      s.id
    )
      view.selected = { kind: s.kind, id: s.id };
    return view;
  } catch {
    return null;
  }
}
