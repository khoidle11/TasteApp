"use client";

import { useEffect, useState } from "react";

// Keep the server-rendered silhouette until a permitted image actually loads.
export function HeroImage({ alt, base }: { alt: string; base: string }) {
  const [format, setFormat] = useState<"picture" | "png" | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    if (!connection?.saveData && !window.matchMedia("(prefers-reduced-data: reduce)").matches) {
      setFormat("picture");
    }
  }, []);

  if (!format) return null;

  return (
    <picture className="hero-image" key={format} hidden={!loaded}>
      {format === "picture" ? (
        <>
          <source media="(max-width: 800px)" type="image/webp" srcSet={`${base}-640.webp`} />
          <source type="image/webp" srcSet={`${base}.webp`} />
        </>
      ) : null}
      <img
        alt={alt}
        height={640}
        width={640}
        src={`${base}.png`}
        onLoad={() => {
          setLoaded(true);
        }}
        onError={(event) => {
          setLoaded(false);
          setFormat(event.currentTarget.currentSrc.endsWith(".webp") ? "png" : null);
        }}
      />
    </picture>
  );
}
