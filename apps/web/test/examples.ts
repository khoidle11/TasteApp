export const examples = [
  {
    name: "Kizuki Ramen & Izakaya",
    zip: "98103",
    place: "Fremont",
    count: 3,
    score: 4.8,
    price: "$$",
    veg: false,
    open: true,
    distances: [1.4, 0.3, 1.7, 3.1, 3.6, 2.4, 1.7, 1.3, 18.4, 94.2]
  },
  {
    name: "Menya Musashi",
    zip: "98107",
    place: "Ballard",
    count: 12,
    score: 4.6,
    price: "$",
    veg: true,
    open: true,
    distances: [0.8, 2.3, 0.4, 4.2, 4.8, 3.9, 3.1, 2.1, 19.2, 96.5]
  },
  {
    name: "Bowl House",
    zip: "98103",
    place: "Wallingford",
    count: 7,
    score: 4.3,
    price: "$$",
    veg: true,
    open: null,
    distances: []
  },
  {
    name: "Cedar Ramen",
    zip: "98102",
    place: "Capitol Hill",
    count: 32,
    score: 4.2,
    price: "$",
    veg: false,
    open: true,
    distances: [2.5, 3.4, 4.6, 1.1, 1.4, 0.4, 2.2, 2.5, 16.4, 91.8]
  },
  {
    name: "Umami House",
    zip: "98105",
    place: "University District",
    count: 18,
    score: 4.1,
    price: "$$",
    veg: false,
    open: false,
    distances: [3.2, 2.7, 4.1, 3.8, 3.9, 2.6, 0.5, 3.3, 15.9, 90.6]
  },
  {
    name: "Juniper Noodles",
    zip: "98101",
    place: "Downtown",
    count: 21,
    score: 4.0,
    price: "$",
    veg: false,
    open: true,
    distances: [4.2, 3.8, 5.1, 0.6, 0.2, 1.3, 3.5, 1.9, 17.2, 92.4]
  },
  {
    name: "Rain City Ramen",
    zip: "98109",
    place: "Queen Anne",
    count: 8,
    score: 3.9,
    price: "$$",
    veg: false,
    open: true,
    distances: [1.9, 1.3, 2.6, 2.1, 2.3, 2.2, 2.9, 0.4, 18.1, 94.6]
  },
  {
    name: "Noodle Bar",
    zip: "98103",
    place: "Fremont",
    count: 0,
    score: null,
    price: "$",
    veg: false,
    open: false,
    distances: [1, 0.7, 2.2, 2.9, 3.4, 2.9, 2.2, 1.8, 18.3, 94.1]
  }
];
export function entries(
  area: string,
  origin: string,
  convenience: boolean,
  filters: string[] = [],
  dish = "Tonkotsu ramen",
  radiusCenter = origin
) {
  const column = (point: string) =>
    [
      "Fremont",
      "98103",
      "98107",
      "Seattle",
      "98101",
      "98102",
      "98105",
      "98109",
      "King County",
      "Washington"
    ].indexOf(point === "Ballard" ? "98107" : point);
  const measured = examples.map((item) => ({
    ...item,
    miles: item.distances[column(origin)],
    radiusMiles: item.distances[column(radiusCenter)]
  }));
  const eligible = measured.filter(
    (row) =>
      ["King County", "Seattle", "Washington"].includes(area) ||
      area === row.zip ||
      (area === "Map · Ballard" && row.zip === "98107") ||
      (area === "Map · Fremont" && row.place === "Fremont") ||
      (area.endsWith(" mi radius") &&
        row.radiusMiles !== undefined &&
        row.radiusMiles <= Number.parseInt(area, 10))
  );
  const ranked = eligible
    .filter((row) => dish !== "Miso ramen" || row.name !== "Kizuki Ramen & Izakaya")
    .filter((row) =>
      filters.every((label) =>
        label === "Vegetarian"
          ? row.veg
          : label === "Open now"
            ? row.open === true
            : row.price === "$$"
      )
    )
    .map((row, i) => ({ ...row, quality: row.count ? i + 1 : null }));
  if (convenience && origin)
    ranked.sort(
      (a, b) => Number(!a.count) - Number(!b.count) || (a.miles ?? Infinity) - (b.miles ?? Infinity)
    );
  return ranked;
}

const areas = [
  "98101",
  "98102",
  "98105",
  "98109",
  "98103",
  "98107",
  "98199",
  "Seattle",
  "King County",
  "Washington",
  "Tacoma",
  "Pierce County",
  "Oregon",
  "Portland",
  "97201",
  "98402"
];
export function resolveArea(input: string) {
  const key = input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/,? (wa|washington|or|oregon)$/, "");
  if (key === "wa") return "Washington";
  if (key === "or") return "Oregon";
  return areas.find((area) => area.toLowerCase() === key);
}
export function implicitOrigin(area: string) {
  return area.startsWith("Map · ") ? area.slice(6) : area;
}
