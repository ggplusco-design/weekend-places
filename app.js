const regionButtons = document.querySelector("#regions");
const placesList = document.querySelector("#places");
const placesTitle = document.querySelector("#places-title");
const statusText = document.querySelector("#status");
const emptyMessage = document.querySelector("#empty");
const cardTemplate = document.querySelector("#place-card");
const mapPanel = document.querySelector("#map-panel");
const mapElement = document.querySelector("#travel-map");
const mapStatus = document.querySelector("#map-status");
const petOptions = document.querySelector("#pet-options");
const petFilter = document.querySelector("#pet-filter");
const petNote = document.querySelector("#pet-note");
let map;
let markers = [];

async function loadPlaces() {
  if (location.protocol === "file:") {
    return JSON.parse(document.querySelector("#local-data").textContent);
  }

  const response = await fetch("./data/places.json");
  if (!response.ok) throw new Error("여행지 데이터를 불러오지 못했습니다.");
  return response.json();
}

function coordinatesOf(place) {
  const point = place.coordinates;
  if (Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)
      && Math.abs(point[0]) <= 90 && Math.abs(point[1]) <= 180) {
    return point;
  }
  return null;
}

function showMap(places) {
  for (const marker of markers) marker?.remove();
  markers = [];
  const points = places.map(coordinatesOf);
  mapPanel.hidden = !points.some(Boolean);
  if (mapPanel.hidden) return markers;

  const maplibre = window.maplibregl;
  if (!map && maplibre) {
    try {
      map = new maplibre.Map({
        container: mapElement,
        style: "https://tiles.openfreemap.org/styles/positron",
        scrollZoom: false,
        dragRotate: false,
        maxPitch: 0,
      });
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-left");
      let styleLoaded = false;
      map.on("load", () => {
        styleLoaded = true;
        mapStatus.hidden = true;
      });
      map.on("error", () => {
        if (styleLoaded) return;
        mapStatus.hidden = false;
        mapStatus.textContent = "지도 배경을 불러오지 못했어요.";
      });
    } catch {
      map = null;
    }
  }

  if (!map) {
    mapElement.hidden = true;
    mapStatus.hidden = false;
    mapStatus.textContent = "지도를 불러오지 못했어요. 카드에서 위치를 열 수 있어요.";
    return markers;
  }

  map.resize();
  const bounds = new maplibre.LngLatBounds();
  markers = points.map((point, index) => {
    if (!point) return null;
    const [lat, lon] = point;
    const position = [lon, lat];
    bounds.extend(position);
    const name = places[index].name;
    const pin = document.createElement("button");
    pin.type = "button";
    pin.className = "map-pin";
    pin.textContent = index + 1;
    pin.setAttribute("aria-label", name);
    const popup = new maplibre.Popup({ offset: 18, focusAfterOpen: false }).setText(name);
    return new maplibre.Marker({ element: pin }).setLngLat(position).setPopup(popup).addTo(map);
  });
  map.fitBounds(bounds, { padding: 34, maxZoom: 15, duration: 0 });
  return markers;
}

function createCard(place, index, marker) {
  const card = cardTemplate.content.cloneNode(true);
  card.querySelector(".card-number").textContent = index + 1;
  card.querySelector(".kind").textContent = place.kind;
  card.querySelector("h3").textContent = place.name;
  card.querySelector(".description").textContent = place.desc;

  const source = card.querySelector(".source");
  if (/^https?:\/\//i.test(place.source)) {
    source.href = place.source;
    source.setAttribute("aria-label", `${place.name} 출처 보기 (새 탭)`);
  } else {
    source.remove();
  }

  const mapLink = card.querySelector(".map-link");
  const point = coordinatesOf(place);
  if (!point) {
    mapLink.remove();
  } else {
    const [lat, lon] = point;
    mapLink.href = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`;
    mapLink.setAttribute("aria-label", `${place.name} 지도에서 보기`);
    if (marker) {
      mapLink.addEventListener("click", (event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        for (const other of markers) {
          if (other && other !== marker && other.getPopup().isOpen()) other.togglePopup();
        }
        if (!map.getBounds().contains(marker.getLngLat())) {
          map.jumpTo({ center: marker.getLngLat() });
        }
        if (!marker.getPopup().isOpen()) marker.togglePopup();
        mapElement.scrollIntoView({ block: "nearest" });
        const pin = marker.getElement();
        if (pin) pin.focus({ preventScroll: true });
      });
    }
  }
  return card;
}

function showRegion(region, places, petOnly) {
  for (const button of regionButtons.children) {
    button.setAttribute("aria-pressed", String(button.textContent === region));
  }

  const matches = places?.filter((place) => place.region === region) ?? [];
  placesTitle.textContent = `${region} ${petOnly ? "반려동물 동반 여행지" : "여행지"}`;
  statusText.textContent = places ? `${region} · ${matches.length}곳` : "불러오기 실패";
  petNote.hidden = !petOnly;
  const regionMarkers = showMap(matches);
  placesList.replaceChildren(...matches.map((place, index) => createCard(place, index, regionMarkers[index])));
  emptyMessage.hidden = matches.length > 0;
  emptyMessage.textContent = places
    ? `${region}에 등록된 ${petOnly ? "반려동물 동반 " : ""}여행지가 아직 없어요.`
    : "반려동물 동반 여행지 데이터를 불러오지 못했어요.";
}

async function start() {
  try {
    const { regions, places } = await loadPlaces();
    const petPlaces = Array.isArray(globalThis.weekendPetPlaces) ? globalThis.weekendPetPlaces : null;
    let activeRegion = regions[0];
    let petOnly = false;
    function render() {
      petFilter.setAttribute("aria-pressed", String(petOnly));
      showRegion(activeRegion, petOnly ? petPlaces : places, petOnly);
    }
    for (const region of regions) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = region;
      button.addEventListener("click", () => {
        activeRegion = region;
        render();
      });
      regionButtons.append(button);
    }
    if (regions.length) {
      petOptions.hidden = false;
      petFilter.addEventListener("click", () => {
        petOnly = !petOnly;
        render();
      });
      render();
    } else {
      emptyMessage.hidden = false;
      emptyMessage.textContent = "등록된 지역이 아직 없어요.";
    }
  } catch {
    emptyMessage.hidden = false;
    emptyMessage.textContent = "여행지 데이터를 불러오지 못했어요.";
    statusText.textContent = "불러오기 실패";
  }
}

start();
