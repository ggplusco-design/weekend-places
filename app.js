const regionButtons = document.querySelector("#regions");
const placesList = document.querySelector("#places");
const placesTitle = document.querySelector("#places-title");
const statusText = document.querySelector("#status");
const emptyMessage = document.querySelector("#empty");
const cardTemplate = document.querySelector("#place-card");

async function loadPlaces() {
  if (location.protocol === "file:") {
    return JSON.parse(document.querySelector("#local-data").textContent);
  }

  const response = await fetch("./data/places.json");
  if (!response.ok) throw new Error("여행지 데이터를 불러오지 못했습니다.");
  return response.json();
}

function createCard(place) {
  const card = cardTemplate.content.cloneNode(true);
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
  return card;
}

function showRegion(region, places) {
  for (const button of regionButtons.children) {
    button.setAttribute("aria-pressed", String(button.textContent === region));
  }

  const matches = places.filter((place) => place.region === region);
  placesTitle.textContent = `${region} 여행지`;
  statusText.textContent = `${region} · ${matches.length}곳`;
  placesList.replaceChildren(...matches.map(createCard));
  emptyMessage.hidden = matches.length > 0;
  emptyMessage.textContent = `${region}에 등록된 여행지가 아직 없어요.`;
}

async function start() {
  try {
    const { regions, places } = await loadPlaces();
    for (const region of regions) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = region;
      button.addEventListener("click", () => showRegion(region, places));
      regionButtons.append(button);
    }
    if (regions.length) {
      showRegion(regions[0], places);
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
