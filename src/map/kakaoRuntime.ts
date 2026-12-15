// 카카오 지도·로드뷰 런타임. 웹은 페이지에서 바로, 앱은 WebView 안에서 같은 코드를 실행한다.
// 앱 WebView에 문자열로 넣어야 해서 일반 JS 문자열로 둔다 (백틱과 "${"는 쓰지 않는다)
import { USER_LOCATION_COLOR } from "./userLocation";
import { HOSPITAL_COLOR } from "../state/hospital";
import { SCHOOL_ZONE_COLOR } from "../state/school";
import { SELECTION_COLOR } from "./selection";
import { REDEVELOPMENT_COLOR } from "../state/redevelopment";
import { C } from "../theme/tokens";

export const KAKAO_KEY = process.env.EXPO_PUBLIC_KAKAO_JS_KEY ?? "";
export const HAS_KAKAO = KAKAO_KEY.length > 0;
// 앱 WebView 문서의 주소. 카카오 개발자 콘솔의 JavaScript SDK 도메인에 등록한 https 주소여야 지도가 뜬다
export const KAKAO_APP_URL =
  process.env.EXPO_PUBLIC_KAKAO_APP_URL || "https://localhost";
export const ROADVIEW_RADIUS = 100;

// bbox가 있으면 처음 화면을 그 범위에 맞춘다 (화면 폭과 상관없이 전국이 들어오게)
export type KakaoMapConfig = { key: string; lat: number; lng: number; zoom: number; bbox?: number[] };
export type RoadviewConfig = { key: string; lat: number; lng: number; radius: number };
export type RoadviewStatus = "ready" | "none" | "error";

export const KAKAO_RUNTIME = String.raw`(function () {
if (window.pugurinKakaoMap) return;
var SDK_ERROR = '카카오 지도를 불러올 수 없어요. 네트워크와 지도 키의 등록 도메인을 확인해 주세요.';
var NO_KEY = '카카오 지도 키(EXPO_PUBLIC_KAKAO_JS_KEY)가 설정되지 않았어요.';
var SELECTION_COLOR = ${JSON.stringify(SELECTION_COLOR)};
var USER_COLOR = ${JSON.stringify(USER_LOCATION_COLOR)};
var HOSPITAL_COLOR = ${JSON.stringify(HOSPITAL_COLOR)};
var ZONE_COLOR = ${JSON.stringify(SCHOOL_ZONE_COLOR)};
var REDEV_ZONE_COLOR = ${JSON.stringify(REDEVELOPMENT_COLOR)};
var INK = ${JSON.stringify(C.ink)};
var PAPER = ${JSON.stringify(C.bg)};
var ACCENT = ${JSON.stringify(C.accent)};
var MUTED = ${JSON.stringify(C.muted)};
var MINT = ${JSON.stringify(C.mint)};
var waiting = null;

// SDK는 한 번만 넣고, 동시에 부른 쪽은 같은 결과를 기다린다
function loadSdk(key, done, fail) {
  if (!key) return fail(NO_KEY);
  if (window.kakao && kakao.maps && kakao.maps.Map) return done();
  if (waiting) return waiting.push([done, fail]);
  waiting = [[done, fail]];
  function finish(error) {
    var list = waiting || [];
    waiting = null;
    clearTimeout(timer);
    list.forEach(function (w) { error ? w[1](error) : w[0](); });
  }
  var timer = setTimeout(function () { finish(SDK_ERROR); }, 12000);
  var script = document.createElement('script');
  script.src = 'https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&appkey=' + encodeURIComponent(key);
  script.onerror = function () { script.remove(); finish(SDK_ERROR); };
  script.onload = function () {
    try { kakao.maps.load(function () { finish(); }); } catch (e) { finish(SDK_ERROR); }
  };
  document.head.appendChild(script);
}

function addStyle() {
  if (document.getElementById('pugurin-map-style')) return;
  var style = document.createElement('style');
  style.id = 'pugurin-map-style';
  style.textContent =
    // 단지 가격: 파랑으로 채운 칸 + 흰 글자. 흰 칸인 학교·경매·재개발과 한눈에 갈리게 한다
    // 선택(.sel)과 구·동(.region)은 회남색으로 채운다
    '.pg-marker{position:relative;border-radius:11px;border:1.5px solid ' + ACCENT + ';padding:3px 9px 4px;background:' + ACCENT + ';box-shadow:0 2px 6px rgba(70,75,113,.22);white-space:nowrap;cursor:pointer;font:600 13px/1.35 Pretendard,-apple-system,sans-serif;color:' + PAPER + ';text-align:center}' +
    '.pg-marker .amount{font-size:15px;font-weight:800;letter-spacing:-.2px}' +
    '.pg-marker .sub{font-size:11px;color:#DDF1F8}' +
    '.pg-marker:after{content:"";position:absolute;bottom:-5.5px;left:calc(50% - 4.5px);width:9px;height:9px;box-sizing:border-box;background:' + ACCENT + ';border-right:1.5px solid ' + ACCENT + ';border-bottom:1.5px solid ' + ACCENT + ';transform:rotate(45deg)}' +
    '.pg-marker.sel,.pg-marker.sel:after,.pg-marker.region,.pg-marker.region:after{background:' + INK + ';border-color:' + INK + ';color:' + PAPER + '}' +
    '.pg-marker.sel .sub,.pg-marker.region .sub{color:#E3F6F2}' +
    '.pg-marker.sel{transform:scale(1.08);z-index:2}' +
    '.pg-marker.region{border-radius:12px;padding:5px 11px 6px}' +
    '.pg-marker.region:after{display:none}.pg-marker.region .amount{padding:1px 0}' +
    '.pg-marker.auction{border-color:var(--color);color:var(--color);background:' + PAPER + '}' +
    '.pg-marker.auction:after{border-color:var(--color);background:' + PAPER + '}' +
    '.pg-marker.auction .sub{color:' + MUTED + '}' +
    // AI 추천: 가격 말풍선과 헷갈리지 않게 꼬리 없는 번호 원(민트, 퍼지는 링) + 회남색 이름표로 그린다
    '.pg-pick{display:flex;align-items:center;padding:0;border:0;background:none;cursor:pointer;white-space:nowrap;font:600 12px/1.25 Pretendard,-apple-system,sans-serif}' +
    '.pg-pick .num{position:relative;z-index:1;flex:none;width:30px;height:30px;box-sizing:border-box;border-radius:50%;border:2.5px solid ' + INK + ';background:' + MINT + ';color:' + INK + ';display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:800;animation:pg-pulse 1.8s ease-out infinite}' +
    '.pg-pick .label{margin-left:-8px;padding:5px 11px 5px 14px;border-radius:0 999px 999px 0;background:' + INK + ';color:#fff;box-shadow:0 3px 8px rgba(70,75,113,.35)}' +
    '.pg-pick .label b{color:' + MINT + ';font-weight:800}' +
    '@media (prefers-reduced-motion:reduce){.pg-pick .num{animation:none}}' +
    '@keyframes pg-pulse{0%{box-shadow:0 0 0 0 rgba(124,213,199,.65),0 3px 8px rgba(70,75,113,.35)}100%{box-shadow:0 0 0 12px rgba(124,213,199,0),0 3px 8px rgba(70,75,113,.35)}}' +
    '.pg-marker.auction.sel,.pg-marker.auction.sel:after{background:var(--color);color:#fff}' +
    // 재개발: 점선 테두리. 경계가 아니라 구역 대표 지점이라 점선으로 구분한다
    '.pg-marker.redev{border:1.5px dashed var(--color);color:var(--color);background:' + PAPER + '}' +
    '.pg-marker.redev:after{display:none}' +
    '.pg-marker.redev .sub{color:' + INK + '}' +
    // 학교: 꼬리 없는 흰 칸. 20×20 배지 자리 가운데에 학교급 도형을 두고, 오른쪽에 줄인 이름을 쓴다
    '.pg-marker.school{display:flex;align-items:center;gap:4px;height:26px;box-sizing:border-box;padding:0 8px 0 3px;border-radius:999px;border:1.5px solid var(--color);background:' + PAPER + ';color:' + INK + '}' +
    '.pg-marker.school:after{display:none}' +
    '.pg-marker.school .badge{width:20px;height:20px;display:flex;align-items:center;justify-content:center}' +
    '.pg-marker.school .shape{display:flex;align-items:center;justify-content:center;box-sizing:border-box;background:var(--color);color:#fff;font-size:10px;font-weight:700;line-height:1}' +
    '.pg-marker.school .shape.circle{width:18px;height:18px;border-radius:50%}' +
    '.pg-marker.school .shape.square{width:16px;height:16px;border-radius:3px}' +
    '.pg-marker.school .shape.diamond{width:13px;height:13px;border-radius:2px;transform:rotate(45deg);font-size:9.5px}' +
    '.pg-marker.school .shape.diamond>span{transform:rotate(-45deg)}' +
    '.pg-marker.school .name{font-size:11px;font-weight:700}' +
    // 겹친 학교는 점 대신 이름 없는 작은 배지로 그린다. 칸 테두리와 도형 사이 여백은 그대로 둔다
    '.pg-marker.school.compact{padding:0 1px;gap:0}' +
    // 놀거리: 꼬리 없는 흰 칸. 업종 바탕색 원 안에 업종 그림, 오른쪽에 가게 이름. 고르면 회남색으로 채운다
    '.pg-marker.leisure{display:flex;align-items:center;gap:4px;height:28px;box-sizing:border-box;padding:0 9px 0 3px;border-radius:999px;border:1.5px solid ' + INK + ';background:' + PAPER + ';color:' + INK + '}' +
    '.pg-marker.leisure:after{display:none}' +
    '.pg-marker.leisure .badge{flex:none;width:22px;height:22px;border-radius:50%;background:var(--color);color:' + INK + ';display:flex;align-items:center;justify-content:center}' +
    '.pg-marker.leisure svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.pg-marker.leisure .name{font-size:11px;font-weight:700;max-width:110px;overflow:hidden;text-overflow:ellipsis}' +
    '.pg-marker.leisure.compact{padding:0 1.5px;gap:0}' +
    '.pg-marker.leisure.sel{background:' + INK + ';color:' + PAPER + ';transform:scale(1.12)}' +
    '.pg-area{border:1.5px solid ' + HOSPITAL_COLOR + ';border-radius:999px;background:#fff;color:' + HOSPITAL_COLOR + ';padding:1px 7px;font:700 11px/1.4 Pretendard,-apple-system,sans-serif;white-space:nowrap;cursor:pointer}' +
    // 단지 마커 오른쪽 위 모서리의 경매 배지. 겹침 계산에는 넣지 않는다
    '.pg-marker .pg-tag{position:absolute;top:-10px;right:-10px;border:1.5px solid var(--tag);border-radius:999px;background:' + PAPER + ';color:var(--tag);padding:1px 5px;font:700 11px/1.3 Pretendard,-apple-system,sans-serif;cursor:pointer}' +
    '.pg-marker .pg-tag.on{background:var(--tag);color:#fff}' +
    '.pg-marker.dot{width:14px;height:14px;padding:0;border:2px solid ' + PAPER + ';border-radius:50%;background:' + ACCENT + ';box-shadow:0 1px 3px #0004}.pg-marker.dot:after{display:none}' +
    '.pg-measure{position:absolute;left:0;top:0;visibility:hidden;pointer-events:none}';
  document.head.appendChild(style);
}

function circle(size, color, extra) {
  var d = document.createElement('div');
  d.style.cssText = 'width:' + size + 'px;height:' + size + 'px;border-radius:50%;box-sizing:border-box;background:' + color + ';' + (extra || '');
  return d;
}

function paths(coords) {
  return coords.map(function (ring) {
    return ring.map(function (c) { return new kakao.maps.LatLng(c[1], c[0]); });
  });
}

window.pugurinKakaoMap = function (el, config, send) {
  var SCHOOL_BADGE_X = 14.5;
  // AI 추천 번호 원(30px) 가운데. 이 점을 좌표에 맞춘다
  var PICK_NUM_X = 15;
  // 놀거리 칸에서 업종 원 가운데까지(테두리 1.5 + 왼쪽 여백 3 + 원 반 11). 원 가운데를 좌표에 둔다
  var LEISURE_BADGE_X = 15.5;
  // 꼬리 높이. 꼬리는 상자 밖(bottom:-7px)에 그려져 offsetHeight에 들어가지 않는다
  var TAIL = 6;
  var map = null, destroyed = false, overlays = [], shapes = [], zones = [], pending = null, markerClick = 0;
  var state = { items: [], base: 'normal', cadastral: false, roadview: false, selection: null, user: null };
  var overlaysOn = {};
  addStyle();

  var toLevel = function (zoom) { return Math.max(1, Math.min(14, Math.round(18 - zoom))); };
  var latLng = function (lat, lng) { return new kakao.maps.LatLng(lat, lng); };

  function camera() {
    var c = map.getCenter(), b = map.getBounds(), sw = b.getSouthWest(), ne = b.getNorthEast();
    send({ type: 'camera', lat: c.getLat(), lng: c.getLng(), zoom: 18 - map.getLevel(), bbox: [sw.getLng(), sw.getLat(), ne.getLng(), ne.getLat()] });
  }

  // 학교: <badge><shape><글자/></shape></badge><name/>
  function schoolButton(button, m) {
    button.className = 'pg-marker school lv-' + m.school;
    button.setAttribute('aria-label', m.amount);
    var badge = document.createElement('span'), shape = document.createElement('span'), letter = document.createElement('span'), name = document.createElement('span');
    badge.className = 'badge';
    shape.className = 'shape ' + m.shape;
    letter.textContent = m.badge;
    name.className = 'name';
    name.textContent = m.amount;
    shape.appendChild(letter);
    badge.appendChild(shape);
    button.appendChild(badge);
    button.appendChild(name);
    return button;
  }

  // 놀거리: <badge><svg/></badge><name/>. glyph는 앱이 정한 업종 그림(SVG 안쪽)만 온다
  function leisureButton(button, m) {
    button.className = 'pg-marker leisure' + (m.rank === 0 ? ' sel' : '');
    button.setAttribute('aria-label', m.amount + ' 지도에서 보기');
    var badge = document.createElement('span'), name = document.createElement('span');
    badge.className = 'badge';
    badge.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (m.glyph || '') + '</svg>';
    name.className = 'name';
    name.textContent = m.amount;
    button.appendChild(badge);
    button.appendChild(name);
    return button;
  }

  function pickButton(button, m) {
    button.className = 'pg-pick';
    button.setAttribute('aria-label', [m.title, m.amount, m.sub].filter(Boolean).join(' '));
    var num = document.createElement('span'), label = document.createElement('span'), price = document.createElement('b');
    num.className = 'num';
    num.textContent = m.badge;
    label.className = 'label';
    price.textContent = m.amount;
    label.appendChild(price);
    label.appendChild(document.createTextNode(' ' + m.sub));
    button.appendChild(num);
    button.appendChild(label);
    return button;
  }

  function markerButton(m) {
    var button = document.createElement('button');
    button.type = 'button';
    button.style.setProperty('--color', m.color);
    if (m.pick) return pickButton(button, m);
    if (m.school) return schoolButton(button, m);
    if (m.leisure) return leisureButton(button, m);
    button.className = 'pg-marker' + (m.region ? ' region' : '') + (m.auction ? ' auction' : '') + (m.redev ? ' redev' : '') + (m.rank === 0 ? ' sel' : '');
    button.setAttribute('aria-label', [m.title, m.amount, m.sub].filter(Boolean).join(' '));
    [[m.title, 'sub'], [m.amount, 'amount'], [m.sub, 'sub']].forEach(function (line) {
      if (!line[0]) return;
      var d = document.createElement('div');
      d.className = line[1];
      d.textContent = line[0];
      button.appendChild(d);
    });
    return button;
  }

  // 단지 마커 모서리에 경매 배지를 붙인다. 배지를 누르면 단지가 아니라 그 경매를 연다
  function addTag(host, m) {
    var tag = document.createElement('span');
    tag.className = 'pg-tag' + (m.rank === 0 ? ' on' : '');
    tag.style.setProperty('--tag', m.color);
    tag.textContent = m.tag;
    tag.setAttribute('role', 'button');
    tag.setAttribute('aria-label', '경매 ' + m.tag.replace(/[^0-9]/g, '') + '건 보기');
    tag.onclick = function (e) {
      e.stopPropagation();
      markerClick = Date.now();
      send({ type: 'hover', id: null });
      send({ type: 'marker', id: m.id });
    };
    host.appendChild(tag);
  }

  // 마커를 다시 그린다. 겹치는 마커는 rank가 큰 쪽을 점으로 줄인다.
  // 단지에 속한 경매(attach)는 단지를 먼저 자리 잡은 뒤 그 단지 마커 모서리에 배지로 붙인다.
  // 단지가 점이면 배지도 그리지 않는다(확대하면 보인다).
  // 학교·재개발은 경매 배지보다도 뒤에 자리를 잡아, 가격·경매 마커를 점으로 밀어내지 않게 한다
  function renderMarkers() {
    overlays.forEach(function (o) { o.setMap(null); });
    overlays = [];
    if (!map) return;
    var proj = map.getProjection(), w = el.clientWidth, h = el.clientHeight, rects = [], placed = {};
    var measure = document.createElement('div');
    measure.className = 'pg-measure';
    el.appendChild(measure);
    var byRank = function (a, b) { return a.rank - b.rank; };
    var stage = function (m) { return m.school || m.redev ? 2 : m.attach ? 1 : 0; };
    var items = state.items.slice().sort(function (a, b) { return stage(a) - stage(b) || byRank(a, b); });
    items.forEach(function (m) {
      // 단지에 붙는 경매는 따로 그리지 않고 단지 마커에 배지로 단다. 단지가 점이면 건너뛴다
      if (m.attach) {
        var host = placed[m.attach];
        if (host && m.tag) addTag(host, m);
        return;
      }
      var pos = latLng(m.lat, m.lng), p = proj.containerPointFromCoords(pos);
      if (p.x < -150 || p.x > w + 150 || p.y < -150 || p.y > h + 150) return;
      var button = markerButton(m);
      measure.appendChild(button);
      var bw = button.offsetWidth, bh = button.offsetHeight;
      // 지역·학교 마커는 꼬리가 없어 세로 가운데를 좌표에 맞춘다.
      // 학교는 칸 가운데가 아니라 도형 배지 가운데(테두리 1.5 + 왼쪽 여백 3 + 배지 반 10 = 14.5px)를 좌표에 둔다
      var centered = m.region || !!m.school || !!m.pick || !!m.leisure;
      var ax = m.school && bw ? SCHOOL_BADGE_X / bw : m.pick && bw ? PICK_NUM_X / bw : m.leisure && bw ? LEISURE_BADGE_X / bw : 0.5;
      var r = { left: p.x - ax * bw, right: p.x - ax * bw + bw, top: centered ? p.y - bh / 2 : p.y - bh - TAIL, bottom: centered ? p.y + bh / 2 : p.y };
      var dot = m.rank > 0 && !m.pick && rects.some(function (a) { return r.left < a.right + 3 && r.right > a.left - 3 && r.top < a.bottom + 3 && r.bottom > a.top - 3; });
      // 학교·놀거리는 점으로 줄이지 않고 학교급 도형·업종 그림만 남긴다. 점이면 무엇인지 알아볼 수 없다
      var compact = dot && (!!m.school || !!m.leisure);
      if (compact) {
        button.classList.add('compact');
        button.querySelector('.name').remove();
        if (m.school) button.setAttribute('aria-label', m.amount + ' 학교 보기');
      } else if (dot) {
        button.className = 'pg-marker dot';
        button.replaceChildren();
        button.setAttribute('aria-label', m.auction ? '경매 물건 보기' : m.redev ? m.sub + ' 재개발 구역 보기' : (m.title || '마커') + ' 확대');
      } else {
        rects.push(r);
        if (!m.auction && !m.redev) placed[m.id] = button;
      }
      button.onclick = function () {
        markerClick = Date.now();
        send({ type: 'hover', id: null });
        // 경매·재개발 점과 작은 학교·놀거리 배지는 확대하지 않고 바로 시트를 연다
        if (dot && !m.auction && !m.school && !m.redev && !m.leisure) {
          map.setCenter(pos);
          map.setLevel(Math.max(1, map.getLevel() - 1), { animate: { duration: 260 } });
        } else send({ type: 'marker', id: m.id });
      };
      button.onmouseenter = function (e) {
        var b = el.getBoundingClientRect();
        send({ type: 'hover', id: m.id, x: e.clientX - b.left, y: e.clientY - b.top });
      };
      button.onmouseleave = function () { send({ type: 'hover', id: null }); };
      // 꼬리 있는 마커는 꼬리 끝(상자 아래 + TAIL)을 좌표에 맞춘다
      var yAnchor = dot || centered ? 0.5 : bh ? (bh + TAIL) / bh : 1;
      var o = new kakao.maps.CustomOverlay({ position: pos, content: button, xAnchor: compact ? 0.5 : ax, yAnchor: yAnchor, zIndex: m.rank === 0 ? 100 : m.pick ? 50 : compact ? 11 : dot ? 5 : 10, clickable: true });
      o.setMap(map);
      overlays.push(o);
    });
    measure.remove();
  }

  // 필지 경계·선택 지점·내 위치·병원 원
  function renderShapes() {
    shapes.forEach(function (s) { s.setMap(null); });
    shapes = [];
    if (!map) return;
    var features = [].concat(state.selection ? state.selection.features : [], state.user ? state.user.features : []);
    features.forEach(function (f) {
      var g = f.geometry, kind = f.properties && f.properties.kind;
      if (g.type === 'Point') {
        var dot = kind === 'user'
          ? circle(44, USER_COLOR + '29', 'display:flex;align-items:center;justify-content:center')
          : circle(20, '#ffffffe6', 'border:3px solid ' + SELECTION_COLOR);
        if (kind === 'user') dot.appendChild(circle(16, USER_COLOR, 'border:3px solid #fff'));
        shapes.push(new kakao.maps.CustomOverlay({ position: latLng(g.coordinates[1], g.coordinates[0]), content: dot, xAnchor: 0.5, yAnchor: 0.5, zIndex: kind === 'user' ? 200 : 3 }));
      }
      var line = { strokeColor: SELECTION_COLOR, strokeWeight: 2.5, strokeOpacity: 1 };
      var polygons = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      polygons.forEach(function (poly) {
        shapes.push(new kakao.maps.Polygon(Object.assign({ path: paths(poly), fillColor: SELECTION_COLOR, fillOpacity: 0.1 }, line)));
      });
      if (g.type === 'LineString') shapes.push(new kakao.maps.Polyline(Object.assign({ path: paths([g.coordinates])[0] }, line)));
    });
    // 초등학교 통학구역. 학교 색 굵은 테두리와 반투명 채움으로 마커·필지 아래에 그린다
    var zone = state.zone;
    var zonePolys = !zone ? [] : zone.type === 'Polygon' ? [zone.coordinates] : zone.type === 'MultiPolygon' ? zone.coordinates : [];
    zonePolys.forEach(function (poly) {
      shapes.push(new kakao.maps.Polygon({ path: paths(poly), strokeColor: ZONE_COLOR, strokeWeight: 3.5, strokeOpacity: 1, fillColor: ZONE_COLOR, fillOpacity: 0.24, zIndex: 0 }));
    });
    // 병원 원과 개수 라벨. 마커 겹침 계산에는 넣지 않는다
    (state.areas || []).forEach(function (a) {
      var pos = latLng(a.lat, a.lng);
      shapes.push(new kakao.maps.Circle({ center: pos, radius: a.radius_m, fillColor: HOSPITAL_COLOR, fillOpacity: 0.12, strokeColor: HOSPITAL_COLOR, strokeWeight: 1, strokeOpacity: 0.5, zIndex: 1 }));
      var label = document.createElement('button');
      label.type = 'button';
      label.className = 'pg-area';
      label.textContent = '병원 ' + a.count;
      label.setAttribute('aria-label', '병원 ' + a.count + '곳 보기');
      label.onclick = function () {
        markerClick = Date.now();
        send({ type: 'marker', id: a.id });
      };
      shapes.push(new kakao.maps.CustomOverlay({ position: pos, content: label, xAnchor: 0.5, yAnchor: 0.5, zIndex: 4, clickable: true }));
    });
    shapes.forEach(function (s) { s.setMap(map); });
  }

  // 정비구역 경계. 재개발 색 테두리·옅은 채움에 45° 빗금(미리 잘라 둔 사선)을 얹어 학구도(빗금 없음)와 구분한다.
  // 면·빗금 어디를 눌러도 그 구역 id로 알린다(지도 클릭으로는 넘기지 않는다).
  // 빗금 도형이 많아 경계가 바뀔 때만 다시 만들고, 고르기는 applyZoneSelection이 옵션만 바꾼다.
  // 지도를 옮길 때마다 목록이 새로 오므로 key(경계ID·줌·빗금 수)가 같은 경계는 그대로 두고 바뀐 것만 더하고 뺀다
  function renderZones() {
    var next = map ? (state.redevZones || []) : [];
    var wanted = {};
    next.forEach(function (z) { if (z.key) wanted[z.key] = true; });
    var drawn = {};
    zones = zones.filter(function (z) {
      if (z.key && wanted[z.key] && !drawn[z.key]) { drawn[z.key] = true; return true; }
      z.faces.concat(z.lines).forEach(function (s) { s.setMap(null); });
      return false;
    });
    next.forEach(function (z) {
      if (z.key && drawn[z.key]) return;
      // 누른 좌표도 같이 보낸다(시트의 "이 위치의 땅 보기"가 그 자리 필지를 연다)
      var pick = function (e) {
        markerClick = Date.now();
        var m = { type: 'marker', id: z.id };
        if (e && e.latLng) { m.lat = e.latLng.getLat(); m.lng = e.latLng.getLng(); }
        send(m);
      };
      var entry = { id: z.id, key: z.key, faces: [], lines: [] };
      // 경계는 늦게 받아 나중에 setMap되므로 zIndex를 -1로 내려 학구도·고른 필지 아래에 깐다
      z.polygons.forEach(function (poly) {
        // 정비예정구역(아직 지정 전)은 점선 테두리로 구분한다
        var face = new kakao.maps.Polygon({ path: paths(poly), strokeColor: REDEV_ZONE_COLOR, strokeWeight: 2, strokeOpacity: 0.9, strokeStyle: z.dashed ? 'shortdash' : 'solid', fillColor: REDEV_ZONE_COLOR, fillOpacity: 0.07, zIndex: -1 });
        kakao.maps.event.addListener(face, 'click', pick);
        entry.faces.push(face);
      });
      z.hatch.forEach(function (seg) {
        var line = new kakao.maps.Polyline({ path: [latLng(seg[0][1], seg[0][0]), latLng(seg[1][1], seg[1][0])], strokeColor: REDEV_ZONE_COLOR, strokeWeight: 1, strokeOpacity: 0.45, zIndex: -1 });
        kakao.maps.event.addListener(line, 'click', pick);
        entry.lines.push(line);
      });
      entry.faces.concat(entry.lines).forEach(function (s) { s.setMap(map); });
      zones.push(entry);
    });
    applyZoneSelection();
  }

  function applyZoneSelection() {
    zones.forEach(function (z) {
      var on = (state.redevZoneSelected || []).indexOf(z.id) >= 0;
      if (z.on === on) return;
      z.on = on;
      z.faces.forEach(function (f) { f.setOptions({ strokeWeight: on ? 3.5 : 2, fillOpacity: on ? 0.16 : 0.07 }); });
      z.lines.forEach(function (l) { l.setOptions({ strokeOpacity: on ? 0.75 : 0.45 }); });
    });
  }

  function applyLayers() {
    var type = state.base === 'satellite' ? kakao.maps.MapTypeId.HYBRID : kakao.maps.MapTypeId.ROADMAP;
    if (map.getMapTypeId() !== type) map.setMapTypeId(type);
    overlay('USE_DISTRICT', state.cadastral);
    // 로드뷰가 있는 길을 파란 선으로 그린다
    overlay('ROADVIEW', state.roadview);
  }

  function overlay(name, on) {
    if (!!overlaysOn[name] === !!on) return;
    if (on) map.addOverlayMapTypeId(kakao.maps.MapTypeId[name]);
    else map.removeOverlayMapTypeId(kakao.maps.MapTypeId[name]);
    overlaysOn[name] = !!on;
  }

  function move(c) {
    if (c.bbox) {
      var b = c.bbox;
      var bounds = new kakao.maps.LatLngBounds(latLng(b[1], b[0]), latLng(b[3], b[2])), pad = c.padding;
      return pad ? map.setBounds(bounds, pad[0], pad[1], pad[2], pad[3]) : map.setBounds(bounds);
    }
    var center = c.lat != null && c.lng != null ? latLng(c.lat, c.lng) : null;
    var level = c.zoom != null ? toLevel(c.zoom) : map.getLevel();
    if (level !== map.getLevel()) {
      // 애니메이션 확대는 화면 가운데 기준이라, 크게 확대하면 목적지에서 어긋난다. 목적지를 기준점으로 준다
      if (center) map.setCenter(center);
      map.setLevel(level, center ? { animate: { duration: 320 }, anchor: center } : { animate: { duration: 320 } });
    } else if (center) map.panTo(center);
  }

  function receive(m) {
    if (destroyed || !m) return;
    if (m.type === 'state') {
      for (var k in m) if (k !== 'type') state[k] = m[k];
      if (!map) return;
      applyLayers();
      if ('items' in m) renderMarkers();
      if ('selection' in m || 'user' in m || 'areas' in m || 'zone' in m) renderShapes();
      if ('redevZones' in m) renderZones();
      else if ('redevZoneSelected' in m) applyZoneSelection();
    } else if (m.type === 'move' || m.type === 'zoom') {
      if (!map) { pending = m; return; }
      if (m.type === 'move') move(m);
      else map.setLevel(Math.max(1, Math.min(14, map.getLevel() - Math.sign(m.delta))), { animate: { duration: 260 } });
    } else if (m.type === 'resize') {
      if (map) { map.relayout(); renderMarkers(); }
    } else if (m.type === 'destroy') {
      destroyed = true;
      overlays.concat(shapes).forEach(function (o) { o.setMap(null); });
      zones.forEach(function (z) { z.faces.concat(z.lines).forEach(function (o) { o.setMap(null); }); });
    }
  }

  loadSdk(config.key, function () {
    if (destroyed) return;
    map = new kakao.maps.Map(el, { center: latLng(config.lat, config.lng), level: toLevel(config.zoom) });
    if (config.bbox) move({ bbox: config.bbox });
    kakao.maps.event.addListener(map, 'idle', function () { camera(); renderMarkers(); });
    kakao.maps.event.addListener(map, 'dragstart', function () { send({ type: 'hover', id: null }); });
    kakao.maps.event.addListener(map, 'zoom_start', function () { send({ type: 'hover', id: null }); });
    // 마커 클릭이 지도 클릭으로도 전달될 수 있어, 바로 앞에 마커를 눌렀으면 지도 클릭은 버린다
    kakao.maps.event.addListener(map, 'click', function (e) {
      var at = e.latLng;
      setTimeout(function () {
        if (Date.now() - markerClick < 400) return;
        send({ type: 'mapClick', lat: at.getLat(), lng: at.getLng() });
      }, 0);
    });
    applyLayers();
    renderMarkers();
    renderShapes();
    renderZones();
    send({ type: 'ready' });
    camera();
    if (pending) { var p = pending; pending = null; receive(p); }
  }, function (message) {
    if (!destroyed) send({ type: 'error', message: message });
  });
  return receive;
};

// 좌표에서 가장 가까운 로드뷰를 띄운다. 반경 안에 없으면 none
window.pugurinKakaoRoadview = function (el, config, send) {
  var destroyed = false, view = null;
  loadSdk(config.key, function () {
    if (destroyed) return;
    var pos = new kakao.maps.LatLng(config.lat, config.lng);
    new kakao.maps.RoadviewClient().getNearestPanoId(pos, config.radius, function (id) {
      if (destroyed) return;
      if (id == null) return send({ type: 'roadview', status: 'none' });
      view = new kakao.maps.Roadview(el);
      kakao.maps.event.addListener(view, 'init', function () { send({ type: 'roadview', status: 'ready' }); });
      view.setPanoId(id, pos);
    });
  }, function () {
    if (!destroyed) send({ type: 'roadview', status: 'error' });
  });
  return function (m) {
    if (m && m.type === 'resize' && view) view.relayout();
    if (m && m.type === 'destroy') destroyed = true;
  };
};
})();`;

// 앱 WebView에 넣을 문서. body 전체를 지도(또는 로드뷰) 영역으로 쓰고 메시지는 ReactNativeWebView로 보낸다
function webViewDocument(start: string, config: object) {
  const json = JSON.stringify(config).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>html,body,#root{height:100%;width:100%;margin:0;overflow:hidden;background:#EDEDE8}</style></head><body><div id="root"></div><script>
${KAKAO_RUNTIME}
(function(){function send(m){window.ReactNativeWebView.postMessage(JSON.stringify(m));}
var receive=window.${start}(document.getElementById('root'),${json},send);
window.pugurinReceive=receive;
window.addEventListener('resize',function(){receive({type:'resize'});});
send({type:'boot'});})();
</script></body></html>`;
}

export const kakaoMapDocument = (config: KakaoMapConfig) =>
  webViewDocument("pugurinKakaoMap", config);
export const roadviewDocument = (config: RoadviewConfig) =>
  webViewDocument("pugurinKakaoRoadview", config);

type Receive = (m: unknown) => void;
type Start = (el: HTMLElement, config: object, send: (m: any) => void) => Receive;

// 웹: 런타임을 현재 페이지에 한 번 설치하고 시작 함수를 돌려준다
export function webRuntime(): {
  map: Start;
  roadview: Start;
} {
  const w = window as any;
  if (!w.pugurinKakaoMap) new Function(KAKAO_RUNTIME)();
  return { map: w.pugurinKakaoMap, roadview: w.pugurinKakaoRoadview };
}
