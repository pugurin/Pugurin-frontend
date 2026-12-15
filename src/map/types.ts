import type { Geometry } from "geojson";
import type { SelectionPoint } from "./selection";
import type { HospitalArea } from "../state/hospital";
import type { RedevelopmentZoneShape } from "../state/redevelopment";
import type { UserLocation } from "./userLocation";
import type { AgentPick } from "../api/agent";
import type {
  Auction,
  BBox,
  LeisurePlace,
  Marker,
  Property,
  Redevelopment,
  School,
} from "../api/types";
export type Camera = { lat: number; lng: number; zoom: number; bbox: BBox };
export type MapCommand =
  | {
      type: "move";
      lat?: number;
      lng?: number;
      zoom?: number;
      bbox?: BBox;
      // bbox를 맞출 때 지도 가장자리에 남길 px [위, 오른쪽, 아래, 왼쪽]. 시트·버튼에 가리지 않게 한다
      padding?: [number, number, number, number];
    }
  | { type: "zoom"; delta: number };
export type MapEvent =
  | { type: "camera"; lat: number; lng: number; zoom: number; bbox: BBox }
  // 정비구역 경계는 누른 좌표(lat·lng)도 같이 온다
  | { type: "marker"; id: string; lat?: number; lng?: number }
  | { type: "ready" }
  | { type: "mapClick"; lat: number; lng: number }
  | { type: "error"; message: string };
export type MapProps = {
  markers: Marker[];
  // AI 추천 장소. 다른 마커보다 먼저 자리를 잡고 점으로 줄이지 않는다. 누르면 { type: "marker", id: "pick:<kind>:<id>" }
  picks?: AgentPick[];
  // 지도에 올릴 경매 물건. 좌표 없는 물건은 그리지 않는다
  auctions?: Auction[];
  // 지도에 올릴 학교. 좌표 없는 학교는 그리지 않는다
  schools?: School[];
  // 지도에 올릴 재개발 구역. 좌표 없는 구역은 그리지 않는다
  redevelopments?: Redevelopment[];
  // 놀거리 목록을 보는 동안 지도에 올릴 놀거리. 누르면 { type: "marker", id: "leisure:<id>" }
  leisure?: LeisurePlace[];
  property: Property;
  selected: string | null;
  selectionPoint?: SelectionPoint;
  parcelGeometry?: Geometry | null;
  // 고른 초등학교의 통학구역 경계. 있으면 학교 색으로 칠한다
  schoolZone?: Geometry | null;
  // 정비구역 경계(재개발 색 + 빗금). 누르면 { type: "marker", id: "redevzone:…" }
  redevelopmentZones?: RedevelopmentZoneShape[];
  // 고른 정비구역 id들(redevzone:…). 한 구역의 여러 조각을 함께 굵고 진하게 칠한다. 도형을 다시 만들지 않고 옵션만 바꾼다
  redevelopmentZoneSelected?: string[] | null;
  // 지도에 그릴 병원 원. 없으면 그리지 않는다
  hospitalAreas?: HospitalArea[];
  // 위치 권한을 받아 확인한 내 위치. 없으면 표시하지 않는다
  userLocation?: UserLocation | null;
  unit: "평" | "㎡";
  base: "normal" | "satellite";
  cadastral: boolean;
  // 로드뷰 모드. 로드뷰가 있는 길을 파란 선으로 보여 준다
  roadview?: boolean;
  initial: Camera;
  command?: MapCommand & { nonce: number };
  onEvent: (e: MapEvent) => void;
  onMarkerHover?: (
    marker: Marker | null,
    point?: { x: number; y: number },
  ) => void;
};
