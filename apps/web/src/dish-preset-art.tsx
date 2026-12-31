const presets = [
  { name: "Tonkotsu ramen", image: "ramen" },
  { name: "Gyoza", image: "gyoza" },
  { name: "Chicken karaage", image: "karaage" },
  { name: "Katsu curry", image: "katsu" },
  { name: "Miso ramen", image: "miso" },
  { name: "Matcha ice cream", image: "matcha" }
];
export const dishPresets = presets;
export function DishPresetArt({ name }: { name: string }) {
  const image = presets.find((preset) => preset.name.toLowerCase() === name.toLowerCase())?.image;
  if (!image)
    return (
      <div className="preset-art fallback" aria-hidden="true">
        🍽
      </div>
    );
  if (image === "ramen" || image === "gyoza")
    return <div className={`preset-art ${image}`} role="img" aria-label={`Illustrative ${name}`} />;
  return (
    <div className={`preset-art sprite ${image}`} role="img" aria-label={`Illustrative ${name}`} />
  );
}
