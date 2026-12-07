export type Property = "apartment" | "officetel" | "villa" | "land";
export type Deal = "sale" | "jeonse" | "monthly";
export type BBox = [number, number, number, number];
export type Sort = "contract_date_desc" | "price_asc" | "price_desc";
export type Filters = {
  property_type: Property;
  deal_type: Deal;
  period_months: number;
  exclude_direct: boolean;
  // 전세·월세 갱신 계약 포함 (서버 기본은 신규 계약만). 켰을 때만 true로 둔다
  include_renewals?: boolean;
  price_min?: number;
  price_max?: number;
  deposit_min?: number;
  deposit_max?: number;
  rent_min?: number;
  rent_max?: number;
  exclusive_area_pyeong_min?: number;
  exclusive_area_pyeong_max?: number;
  land_area_pyeong_min?: number;
  land_area_pyeong_max?: number;
};
export type UnavailableReason =
  "no_parcel" | "out_of_service_area" | "source_unavailable";
export type Meta = {
  data_as_of?: string;
  // 토지 조회(/parcels/*)에서 정보를 줄 수 없는 이유
  unavailable_reason?: UnavailableReason | null;
  reporting_lag_notice?: boolean;
  page?: number;
  page_size?: number;
  total?: number;
  total_pages?: number;
  data_mode?: string;
  method?: string;
  // 경매·공매·학교 응답의 출처. 화면에 표시해야 한다(학교는 여러 곳이라 배열)
  source_attribution?: string | string[];
  source_url?: string;
  // 학교 응답의 안내 문구(직선거리 기준이며 학군이 아님)
  school_notice?: string;
  // 배정 초등학교 안내 문구(학구도는 참고용이며 실제 배정은 교육청 확인)
  assignment_notice?: string;
  // 앱에 넣어 둔 참고용 통학구역이면 true. 공식 학구도가 아니라 배정된다고 말하지 않는다
  reference_only?: boolean;
};
export type Envelope<T> = { data: T; meta?: Meta };
export type Latest = {
  deal_type: Deal;
  price: number | null;
  deposit?: number | null;
  monthly_rent?: number | null;
  exclusive_area_pyeong?: number | null;
  supply_area_pyeong?: number | null;
  land_area_pyeong?: number | null;
  floor?: number | null;
  contract_date: string;
};
export type RegionMarker = {
  kind: "region";
  region_code: string;
  name: string;
  lat: number;
  lng: number;
  transaction_count: number;
  summary: {
    median_price_per_pyeong?: number | null;
    median_deposit_per_pyeong?: number | null;
    median_deposit?: number | null;
    median_monthly_rent?: number | null;
  };
};
// 같은 필터에서 거래가 가장 많은 평형과 그 평균가. 매매는 avg_price, 전세는 avg_deposit,
// 월세는 avg_deposit + avg_monthly_rent만 채워진다
export type TypicalArea = {
  exclusive_area_m2: number;
  exclusive_area_pyeong: number;
  supply_area_pyeong: number | null;
  transaction_count: number;
  avg_price: number | null;
  avg_deposit: number | null;
  avg_monthly_rent: number | null;
};
export type ComplexMarker = {
  kind: "complex";
  complex_id: string;
  name: string;
  lat: number;
  lng: number;
  transaction_count: number;
  latest: Latest;
  // 서버가 오래된 버전이면 없다
  typical?: TypicalArea | null;
};
export type ParcelMarker = {
  kind: "parcel";
  transaction_id: string;
  pnu: string;
  lat: number;
  lng: number;
  latest: Latest;
};
export type Marker = RegionMarker | ComplexMarker | ParcelMarker;
export type MarkerData = {
  level: "sigungu" | "dong" | "complex";
  markers: Marker[];
};
export type Area = {
  exclusive_area_m2: number;
  exclusive_area_pyeong: number;
  supply_area_pyeong: number | null;
};
export type Complex = {
  id: string;
  property_type: Property;
  name: string;
  address: string;
  region_code: string;
  pnu: string | null;
  lat: number;
  lng: number;
  build_year: number | null;
  household_count: number | null;
  area_types: Area[];
};
export type Transaction = Latest & {
  id: string;
  property_type: Property;
  complex_id: string | null;
  // 단지 거래면 단지명. 단지가 아닌 거래(빌라·토지 등)는 null이라 주소를 대신 보여준다
  complex_name?: string | null;
  address: string;
  region_code: string;
  lat: number;
  lng: number;
  exclusive_area_m2: number | null;
  price_per_pyeong: number | null;
  trade_method: "broker" | "direct" | null;
  is_cancelled: boolean;
  cancelled_at: string | null;
  // 전세·월세 갱신 계약. 매매는 항상 false
  is_renewal?: boolean;
};
export type Term = {
  id: string;
  term: string;
  category: "trade" | "land" | "building" | "tax";
  is_popular: boolean;
  display_order: number;
  short_definition: string;
  long_definition: string;
  example: string;
};
export type SearchResult = {
  type: "complex" | "region" | "address" | "school" | "station";
  name?: string;
  // type이 station일 때: 카카오 장소 ID와 노선(예: "부산도시철도 2호선")
  station_id?: string;
  line?: string | null;
  address?: string;
  complex_id?: string;
  region_code?: string;
  region_level?: "sigungu" | "dong";
  pnu?: string;
  lat: number;
  lng: number;
  bbox?: BBox;
  // type이 school이면 그 학교. 백엔드 통합 검색이 주고, 옛 백엔드면 앱이 학교 목록에서 찾아 붙인다
  school?: School;
};
export type Metrics = {
  median_price_per_pyeong?: number | null;
  median_deposit_per_pyeong?: number | null;
  median_deposit?: number | null;
  median_monthly_rent?: number | null;
};
export type Trend = Metrics & { month: string; count: number };
export type Stats = Metrics & {
  transaction_count: number;
  trend: Trend[];
  area_types?: (Area &
    Metrics & { transaction_count: number; trend: Trend[] })[];
};
export type Analysis = {
  region?: { region_code: string; name: string };
  complex_stats?: Stats;
  region_stats?: Stats;
  comparison?: { summary: string; difference_percent: number } | null;
  zonings: NonNullable<Parcel["zonings"]> | null;
  disclaimer?: string;
};

// 토지 조회 결과 (/parcels/*). 공급처가 응답한 값만 화면에 사용한다
export type Parcel = {
  pnu: string;
  jibun_address: string;
  land_category?: string | null;
  land_area_pyeong?: number | null;
  land_area_m2?: number | null;
  official_land_price_per_m2?: number | null;
  official_land_price_year?: number | null;
  road_side?: string | null;
  shape?: string | null;
  geometry?: Record<string, unknown> | null;
  zonings?:
    | {
        zone_type: string;
        area_ratio: number | null;
        inclusion: string;
        max_building_coverage_ratio: number | null;
        max_floor_area_ratio: number | null;
      }[]
    | null;
  ratio_source?: string | null;
  restrictions?:
    | {
        name: string;
        plain_explanation: string;
        glossary_term_id: string | null;
      }[]
    | null;
  glossary?: Record<string, string>;
};
// 학교급. 백엔드 SchoolOut.level과 같다
export type SchoolLevel =
  "elementary" | "middle" | "high" | "special" | "other";
export type School = {
  id: string;
  name: string;
  kind: string | null;
  level: SchoolLevel;
  foundation: string | null;
  coed: string | null;
  address: string;
  lat: number | null;
  lng: number | null;
  tel: string | null;
  homepage: string | null;
  opened_on: string | null;
  distance_m: number | null;
};
// 병원 종별. 백엔드 HospitalOut.tier와 같다
export type HospitalTier =
  | "general"
  | "hospital"
  | "clinic"
  | "dental"
  | "oriental"
  | "public"
  | "other";
export type Hospital = {
  id: string;
  name: string;
  class_name: string | null;
  tier: HospitalTier;
  address: string;
  lat: number | null;
  lng: number | null;
  tel: string | null;
  homepage: string | null;
  doctors: number | null;
  distance_m: number | null;
};
// 초등학교 통학구역(학구도) 경계(`/schools/{id}/zone`). geometry는 WGS84 GeoJSON이다
export type SchoolZone = {
  school_id: string;
  kind: string;
  geometry: import("geojson").Polygon | import("geojson").MultiPolygon;
};
// 단지 주변 학교 요약(`/complexes/{id}/nearby`). 학교급별 반경 안 가까운 순 최대 3곳이다
export type NearbySchools = {
  radius_m: number;
  // 학구도(통학구역) 기준 배정 초등학교. 서버가 학구도를 아직 싣지 않았으면 키가 없고,
  // 통학구역 밖이면 null이다
  assigned_elementary?: School | null;
  elementary: School[];
  middle: School[];
  high: School[];
};
// 단지 주변 병원 요약(`/complexes/{id}/nearby`의 hospitals). counts는 반경 안 종별 개수
export type NearbyHospitals = {
  radius_m: number;
  total: number;
  counts: Partial<Record<HospitalTier, number>>;
  // 가장 가까운 종합병원. 반경과 상관없이 찾는다. 없으면 null
  nearest_general: Hospital | null;
  nearest: Hospital[];
};
// 단지 주변 학원 요약(`/complexes/{id}/nearby`의 academies)
export type AcademyKind =
  "tutoring" | "arts" | "language" | "reading_room" | "other";
export type NearbyAcademies = {
  radius_m: number;
  total: number;
  counts: Partial<Record<AcademyKind, number>>;
};
export type Nearby = {
  schools: NearbySchools;
  // 옛 서버는 학교만 준다
  hospitals?: NearbyHospitals;
  academies?: NearbyAcademies;
};
// 단지에서 가까운 지하철역·버스정류장(`/complexes/{id}/stations`, 백엔드에 요청함 · 아직 없음).
// 배열이 비면 반경 안에 없음, null이면 그쪽 외부 API 실패
export type NearbyStation = {
  id: string;
  name: string;
  line: string | null;
  lat: number;
  lng: number;
  distance_m: number;
};
export type NearbyBusStop = {
  id: string;
  name: string;
  ars_id: string | null;
  lat: number;
  lng: number;
  distance_m: number;
};
export type Stations = {
  subway: { radius_m: number; stations: NearbyStation[] } | null;
  bus: { radius_m: number; stops: NearbyBusStop[] } | null;
};
// 단지 주변 놀거리 개수(`/complexes/{id}/leisure`, 카카오 키워드 검색)
export type LeisureKind =
  | "pc_room"
  | "karaoke"
  | "board_game"
  | "escape_room"
  | "billiards"
  | "bowling";
export type Leisure = {
  radius_m: number;
  // 그 업종을 카카오에서 못 받았으면 null
  counts: Record<LeisureKind, number | null>;
  // 카카오가 45개까지만 줘서 실제로는 더 있을 수 있는 업종
  capped: LeisureKind[];
  // 전부 못 받았거나 서버에 카카오 키가 없으면 source_unavailable
  unavailable_reason: "source_unavailable" | null;
};
// 지도 화면 안 놀거리 목록(`/leisure/places`, 볼거리 탐색). 화면 가운데에서 가까운 순
export type LeisurePlace = {
  id: string; // 카카오 장소 ID
  kind: LeisureKind;
  name: string;
  category: string; // 카카오 분류 마지막 단계(예: "코인노래방")
  address: string;
  phone: string | null;
  lat: number;
  lng: number;
  place_url: string | null; // 카카오맵 장소 페이지
  // 카카오 이미지 검색 사진. url은 가로 656, thumbnail_url은 130×130(url이 안 열리면 대신 쓴다).
  // 못 구하면 null(업종 그림으로 대신한다)
  image: { url: string; thumbnail_url: string; source_url: string | null } | null;
};
export type LeisurePlaces = {
  items: LeisurePlace[];
  total: number; // offset + items 수 < total이면 더 있다
  offset: number;
  capped: LeisureKind[];
  unavailable_kinds: LeisureKind[];
  unavailable_reason: "source_unavailable" | null;
};
// 정비사업 유형. 백엔드 RedevelopmentOut.kind와 같다
export type RedevelopmentKind =
  | "redevelopment"
  | "reconstruction"
  | "small_reconstruction"
  | "small_redevelopment"
  | "street_housing"
  | "residential_improvement"
  | "urban_environment"
  | "other";
// 사업추진단계. 표에 없는 원문은 unknown이고 step_raw를 그대로 보여 준다
export type RedevelopmentStage =
  | "cancelled"
  | "planned"
  | "designated"
  | "committee"
  | "association"
  | "review"
  | "project_approved"
  | "disposal_approved"
  | "construction"
  | "completed"
  | "transferred"
  | "dissolved"
  | "unknown";
// 정비사업 구역(`/redevelopments`). 좌표는 지번을 지오코딩한 점이고, 없으면 이어진 정비구역 경계의 대표점이다
export type Redevelopment = {
  id: string;
  area_name: string;
  kind: RedevelopmentKind;
  step_raw: string | null;
  stage: RedevelopmentStage;
  stage_order: number | null;
  location: string | null;
  // lot: 구역 지번, office: 조합 사무실 주소(좌표 없음), none: 비었음
  location_kind: "lot" | "office" | "none";
  lat: number | null;
  lng: number | null;
  // false면 지번이 아니라 법정동 중심점(또는 정비구역 경계의 대표점)이다
  location_precise: boolean;
  // 위치 출처: lot(지번 좌표) / zone(이어진 정비구역 경계의 대표점) / none. 옛 서버는 보내지 않는다
  position_source?: "lot" | "zone" | "none";
  // 이어진 정비구역 경계(`/redevelopment-zones`의 zone_id)
  zone_id?: string | null;
  area_m2: number | null;
  area_pyeong: number | null;
  households: number | null;
  buildings: number | null;
  union_members: number | null;
  floor_area_ratio: number | null;
  building_coverage_ratio: number | null;
  scale: string | null;
  business_entity: string | null;
  contractor: string | null;
  engineer: string | null;
  architect: string | null;
  specialists: string | null;
  tel: string | null;
  images: {
    view: string | null;
    location: string | null;
    panorama: string | null;
    layout: string | null;
  } | null;
  source_url: string | null;
  is_closed: boolean;
};
// 정비구역 경계(`/redevelopment-zones`, 브이월드 정비구역 SHP). 우리 구역과 이어지면 그 이름·종류·단계가 있다
export type RedevelopmentZone = {
  zone_id: string;
  // zone: 정비구역, promotion: 재정비촉진구역, planned: 정비예정구역(아직 구역 지정 전). 옛 서버는 보내지 않는다
  layer?: "zone" | "promotion" | "planned";
  // 원천 이름. 비었거나 안내 문구면 null
  name: string | null;
  // 이름 대신 고시 번호만 있을 때(예: 부산광역시 고시 제2016-415호)
  notice: string | null;
  designated_on: string | null;
  geometry: { type: "MultiPolygon"; coordinates: [number, number][][][] };
  redevelopment_id: string | null;
  area_name: string | null;
  kind: RedevelopmentKind | null;
  stage: RedevelopmentStage | null;
};
export type AuctionSource = "court" | "public";
export type AuctionGroup =
  "apartment" | "officetel" | "villa" | "land" | "other";
export type Auction = {
  id: string;
  source: AuctionSource;
  case_no: string;
  court_name: string | null;
  title: string | null;
  usage: string | null;
  property_group: AuctionGroup;
  address: string;
  lat: number | null;
  lng: number | null;
  location_precise: boolean;
  complex_id: string | null;
  appraisal_price: number | null;
  min_price: number | null;
  min_price_ratio: number | null;
  deposit: number | null;
  fail_count: number | null;
  sale_date: string | null;
  bid_start_at: string | null;
  bid_end_at: string | null;
  land_area_m2: number | null;
  land_area_pyeong: number | null;
  building_area_m2: number | null;
  building_area_pyeong: number | null;
  is_share: boolean;
  status: string | null;
  is_closed: boolean;
  // 백엔드 추가 예정. 없을 수 있다
  recent_trade_price?: number | null;
  recent_trade_date?: string | null;
  recent_trade_area_m2?: number | null;
  recent_trade_count?: number | null;
  // 같은 평형 최근 12개월 매매 평균가와 그 평형의 공급 평형. 오래된 서버는 보내지 않는다
  recent_trade_avg_price?: number | null;
  recent_trade_supply_area_pyeong?: number | null;
};
export type AuctionSchedule = {
  date: string | null;
  kind: string | null;
  min_price: number | null;
  result: string | null;
  sale_price: number | null;
};
export type AuctionResult = {
  date: string | null;
  result: string | null;
  bidders: number | null;
  top_price: number | null;
};
export type AuctionDetail = Auction & {
  schedule: AuctionSchedule[];
  results: AuctionResult[];
};
export type AuctionQuery = {
  bbox?: BBox;
  complexId?: string;
  source?: AuctionSource;
  groups?: AuctionGroup[];
  includeClosed?: boolean;
  page?: number;
  pageSize?: number;
  sort?:
    "sale_date" | "min_price_ratio" | "min_price" | "recent_trade_discount";
  excludeShare?: boolean;
};
// 관심 등록(기기별, X-Device-Id). 목록은 최근에 등록한 것부터 온다
export type InterestIds = { complexes: string[]; auctions: string[] };
export type ComplexInterest = {
  complex: Complex;
  // 해제 거래를 뺀 가장 최근 매매. 매매가 없으면 null
  latest_sale: Transaction | null;
  added_at: string;
};
export type AuctionInterest = { auction: Auction; added_at: string };
export type InterestKind = "complex" | "auction";
// 알림(GET /notifications). 지금은 관심 단지 주간 리포트 하나뿐이다
export type AppNotification = {
  id: string;
  kind: "interest_report";
  // 리포트가 다루는 주의 월요일(YYYY-MM-DD)
  period_start: string;
  title: string;
  summary: string;
  read_at: string | null;
  created_at: string;
};
export type NotificationMeta = Meta & { unread_count?: number };
// 리포트 속 평형 하나(건수 많은 순 → 같으면 area_bucket 큰 순, 최대 3개)
export type InterestReportArea = {
  area_bucket: number;
  area_label: string;
  count: number;
  latest: { price: number; contract_date: string };
  // 직전 같은 평형 거래와의 차이(원). 직전 거래가 없으면 null
  prev_diff: number | null;
};
// 리포트 속 소식 있는 단지 하나. 필드 이름은 백엔드 payload 그대로다
export type InterestReportComplex = {
  id: string;
  name: string;
  sigungu_name: string | null;
  // 모르면 null
  dong_name: string | null;
  lat: number | null;
  lng: number | null;
  // 화면에 그대로 보여 줄 문장들(새 실거래 → 평형 줄 → 외 N개 평형 → 경매 → 정비사업 순)
  lines: string[];
  sales: {
    count: number;
    areas: InterestReportArea[];
    // 3개를 넘은 평형 수(없으면 0)
    more_areas: number;
  };
  auctions: {
    id: string;
    area_label: string | null;
    min_price: number | null;
    date: string | null;
    source: AuctionSource;
  }[];
  redevelopments: {
    id: string;
    area_name: string;
    kind: RedevelopmentKind;
    // 이전 단계를 모르면 null
    previous_stage: RedevelopmentStage | null;
    stage: RedevelopmentStage;
  }[];
};
export type InterestReportPayload = {
  period: { start: string; end: string };
  headline: string;
  // 관심 단지 수와 그중 소식 있는 단지 수
  total: number;
  with_news: number;
  // 소식 있는 단지만, 이름순
  complexes: InterestReportComplex[];
  // 소식 없는 단지, 이름순
  quiet: { id: string; name: string }[];
  sources: string[];
  lag_notice: string;
};
export type InterestReport = AppNotification & {
  payload: InterestReportPayload;
};
// 주간 리포트 받기 설정(GET·PUT /notifications/settings). 기본 true.
// 이메일 칸: email_available이 false면(메일 발송 꺼짐·샘플) 숨긴다.
// email은 인증을 마친 주소, pending_email은 코드를 보내고 기다리는 새 주소
export type ReportSetting = {
  weekly_report: boolean;
  email_available?: boolean;
  email?: { address: string; verified: boolean } | null;
  pending_email?: string | null;
};
