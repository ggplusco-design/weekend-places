const endpoint = "https://apis.data.go.kr/B551011/KorPetTourService2/areaBasedList2";
const source = "https://www.data.go.kr/data/15135102/openapi.do";
const limit = 10;
const characters = new Intl.Segmenter("ko", { granularity: "grapheme" });
class ImportError extends Error {}
const targets = [
  { region: "서울", province: "11" },
  { region: "부산", province: "26" },
  { region: "강릉", province: "51", district: "150" },
  { region: "전주시", province: "52", district: "111" },
  { region: "전주시", province: "52", district: "113" },
  { region: "제주도", province: "50" },
];

async function requestPlaces({ region, province, district }, key) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams({
    serviceKey: key,
    MobileOS: "ETC",
    MobileApp: "WeekendPlaces",
    _type: "json",
    numOfRows: "30",
    pageNo: "1",
    arrange: "A",
    contentTypeId: "12",
    lDongRegnCd: province,
  });
  if (district) url.searchParams.set("lDongSignguCd", district);

  let response;
  try {
    response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new ImportError(`${region} API에 연결하지 못했습니다.`);
  }
  if (!response.ok) throw new ImportError(`${region} API 응답 오류 (HTTP ${response.status}).`);
  const payload = await response.json().catch(() => null);
  if (payload?.response?.header?.resultCode !== "0000") {
    throw new ImportError(`${region} API 요청을 완료하지 못했습니다. 활용 승인과 인증키를 확인해 주세요.`);
  }

  const { items, totalCount } = payload.response.body;
  if (Number(totalCount) === 0) return [];
  if (!Array.isArray(items?.item)) throw new ImportError(`${region} API 목록 형식이 예상과 다릅니다.`);
  return items.item;
}

async function main() {
  const storedKey = process.env.TOUR_API_KEY?.trim();
  if (!storedKey) throw new ImportError(".env에 TOUR_API_KEY를 입력해 주세요.");
  let key;
  try {
    key = decodeURIComponent(storedKey);
  } catch {
    throw new ImportError("TOUR_API_KEY 형식을 확인해 주세요.");
  }

  const grouped = new Map();
  const responses = await Promise.all(targets.map((target) => requestPlaces(target, key)));
  for (const [index, { region }] of targets.entries()) {
    const regionalPlaces = grouped.get(region) ?? new Map();
    grouped.set(region, regionalPlaces);
    for (const row of responses[index]) {
      if (regionalPlaces.size >= limit) break;
      const name = typeof row.title === "string" ? row.title.replace(/\s+/gu, " ").trim() : "";
      const lat = Number(row.mapy);
      const lon = Number(row.mapx);
      if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)
          || lat < 32 || lat > 39 || lon < 124 || lon > 132) continue;

      const address = typeof row.addr1 === "string" ? row.addr1.replace(/\s+/gu, " ").trim() : "";
      const parts = [...characters.segment(address)];
      const desc = parts.length > 30
        ? parts.slice(0, 29).map(({ segment }) => segment).join("") + "…"
        : address || "반려동물 동반 관광지";
      const place = { region, name, desc, kind: "관광지", source, coordinates: [lat, lon] };
      regionalPlaces.set(String(row.contentid ?? name), place);
    }
  }

  const places = [...grouped.values()].flatMap((region) => [...region.values()]);
  if (!places.length) throw new ImportError("공개할 여행지와 좌표가 없습니다.");
  const rows = places.map((place) => "  " + JSON.stringify(place)).join(",\n");
  if (rows.includes(storedKey) || rows.includes(key)) throw new ImportError("출력 데이터에 비밀값이 포함되어 중단했습니다.");
  console.log(`// Generated from the Korea Tourism Organization pet travel dataset.
globalThis.weekendPetPlaces = [
${rows}
];`);
}

main().catch((error) => {
  console.error(error instanceof ImportError
    ? error.message
    : "반려동물 동반 여행지 데이터를 가져오지 못했습니다.");
  process.exitCode = 1;
});
