const { readFileSync } = require("node:fs");

const maxLength = 30;
const inputPath = process.argv[2] ?? "data/places.json";
const { places } = JSON.parse(readFileSync(inputPath, "utf8"));
const characters = new Intl.Segmenter("ko", { granularity: "grapheme" });

if (!Array.isArray(places)) {
  console.error("여행지 데이터의 places 항목은 배열이어야 합니다.");
  process.exit(1);
}

let violationCount = 0;
for (const [index, place] of places.entries()) {
  const label = typeof place?.name === "string"
    ? JSON.stringify(place.name)
    : `places[${index}]`;

  if (typeof place?.desc !== "string") {
    console.error(`${label}: 설명(desc)은 문자열이어야 합니다.`);
    violationCount += 1;
    continue;
  }

  const length = [...characters.segment(place.desc)].length;
  if (length > maxLength) {
    console.error(`${label}: 설명 ${length}자 (공백 포함, 최대 ${maxLength}자)`);
    violationCount += 1;
  }
}

if (violationCount > 0) {
  process.exitCode = 1;
} else {
  console.log(`여행지 ${places.length}곳의 설명이 모두 공백 포함 ${maxLength}자 이하입니다.`);
}
