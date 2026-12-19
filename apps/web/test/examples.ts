export const examples = [
  {
    name: "Kizuki Ramen & Izakaya",
    zip: "98103",
    place: "Fremont",
    count: 3,
    price: "$$",
    veg: false,
    open: true,
    distances: [1.4, 0.3, 1.7]
  },
  {
    name: "Menya Musashi",
    zip: "98107",
    place: "Ballard",
    count: 12,
    price: "$",
    veg: true,
    open: true,
    distances: [0.8, 2.3, 0.4]
  },
  {
    name: "Bowl House",
    zip: "98103",
    place: "Wallingford",
    count: 7,
    price: "$$",
    veg: true,
    open: null,
    distances: []
  },
  {
    name: "Noodle Bar",
    zip: "98103",
    place: "Fremont",
    count: 0,
    price: "$",
    veg: false,
    open: false,
    distances: [1, 0.7, 2.2]
  }
];
export function entries(
  area: string,
  origin: string,
  convenience: boolean,
  filters: string[] = [],
  dish = "Tonkotsu ramen"
) {
  const measured = examples.map((item) => ({
    ...item,
    miles: !origin
      ? undefined
      : item.distances[origin === "Fremont" ? 0 : origin === "98103 center" ? 1 : 2]
  }));
  const eligible = measured.filter(
    (row) =>
      area === "King County" ||
      area === row.zip ||
      (area === "Map · Ballard" && row.zip === "98107") ||
      (area === "Map · Fremont" && row.place === "Fremont") ||
      (area === "2 mi radius" && row.miles !== undefined && row.miles <= 2)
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
