import { useState, useRef, useEffect } from "react";
export const modes = ["Still", "Drag", "Scroll", "Combined"] as const;
type Mode = (typeof modes)[number];

export function Bowl({ angle }: { angle: number }) {
  const radians = (angle * Math.PI) / 180;
  return (
    <svg
      width="100%"
      viewBox="0 0 360 288"
      role="img"
      aria-label="Ramen with jammy eggs, chashu and scallions"
    >
      <defs>
        <linearGradient id="clay">
          <stop stopColor="#72241f" />
          <stop offset=".26" stopColor="#fd8461" />
          <stop offset=".65" stopColor="#de4031" />
          <stop offset="1" stopColor="#751a1c" />
        </linearGradient>
        <radialGradient id="broth">
          <stop stopColor="#ffcd72" />
          <stop offset=".9" stopColor="#ed8123" />
          <stop offset="1" stopColor="#ae390c" />
        </radialGradient>
        <radialGradient id="shade">
          <stop stopOpacity=".32" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="180" cy="250" rx="138" ry="32" fill="url(#shade)" />
      <path fill="url(#clay)" d="M22 114 Q32 254 180 257 Q328 254 338 114Z" />
      <ellipse cx="180" cy="114" rx="154" ry="97" fill="#ffead4" stroke="#fff9f2" strokeWidth="7" />
      <ellipse cx="180" cy="118" rx="145" ry="86" fill="url(#broth)" />
      {Array.from({ length: 22 }, (_, i) => {
        const theta = radians + (i * Math.PI) / 11;
        return Math.sin(theta) > 0 ? (
          <circle
            key={i}
            cx={180 + 140 * Math.cos(theta)}
            cy={136 + 89 * Math.sin(theta)}
            r="3"
            fill="#ffd992"
          />
        ) : null;
      })}
      <g transform={`translate(180 118) scale(1 .59) rotate(${String(angle)})`}>
        {Array.from({ length: 17 }, (_, i) => (
          <ellipse
            key={i}
            cx="12"
            rx="112"
            ry={55 + i * 2}
            transform={`rotate(${String(i * 31)})`}
            fill="none"
            stroke={i % 2 ? "#ffd57b" : "#ffe9a5"}
            strokeWidth="5"
          />
        ))}
        {[-64, -8].map((x) => (
          <g key={x} transform={`translate(${String(x)} -61)`}>
            <circle r="47" fill="#ad4823" />
            <circle r="42" fill="#ffbb8c" />
            <path
              stroke="#c96548"
              strokeWidth="11"
              fill="none"
              d="M-30 -14 A33 33 0 1 0 24 -18 Q-15 -49 -19 4 T11 5"
            />
          </g>
        ))}
        {[0, 1].map((i) => (
          <g
            key={i}
            transform={`translate(${String(63 + i * 19)} ${String(52 - i * 76)}) rotate(-25)`}
          >
            <ellipse rx="42" ry="50" fill="#fff6d8" stroke="#cc7826" strokeWidth="4" />
            <circle r="28" fill="#eb650c" stroke="#ffbb26" strokeWidth="6" />
            <ellipse cx="-10" cy="-11" rx="10" ry="5" fill="#ffde7a" />
          </g>
        ))}
        {Array.from({ length: 29 }, (_, i) => (
          <ellipse
            key={i}
            cx={-47 + 44 * Math.cos(i * 5)}
            cy={50 + 39 * Math.sin(i * 13)}
            rx="7"
            ry="6"
            stroke={i % 2 ? "#387332" : "#76ae37"}
            strokeWidth="5"
            fill="#c3dd76"
          />
        ))}
      </g>
    </svg>
  );
}

export function dragAngle(dx: number, dy: number) {
  return Math.abs(dx) > Math.max(6, Math.abs(dy) * 1.35) ? dx : 0;
}
export function scrollOffset(mode: Mode, y: number, reduced: boolean) {
  return !reduced && (mode === "Scroll" || mode === "Combined")
    ? Math.min(Math.max(y, 0) * 0.06, 14)
    : 0;
}

export function Comparison({ mode, reduced = false }: { mode: Mode; reduced?: boolean }) {
  const surface = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => {
      if (surface.current)
        surface.current.style.transform =
          "translateY(" + String(scrollOffset(mode, window.scrollY, reduced)) + "px)";
    };
    update();
    if (!reduced && (mode === "Scroll" || mode === "Combined"))
      window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
    };
  }, [mode, reduced]);
  const [angle, rotate] = useState(0);
  const start = useRef<{ x: number; y: number; angle: number; id: number } | null>(null);
  const drag = !reduced && (mode === "Drag" || mode === "Combined");
  return (
    <main
      style={{ maxWidth: 480, margin: "auto", padding: "24px 18px 120px" }}
      className="stack-list"
    >
      <nav className="chip-row">
        {modes.map((name) => (
          <a
            key={name}
            aria-current={name === mode ? "page" : undefined}
            className={name === mode ? "button button-primary" : "button button-secondary"}
            href={"?mode=" + name}
          >
            {name}
          </a>
        ))}
      </nav>
      <figure style={{ margin: 0 }}>
        <div
          ref={surface}
          style={{
            touchAction: drag ? "pan-y pinch-zoom" : "auto",
            cursor: drag ? "grab" : "auto",
            userSelect: "none"
          }}
          onPointerDown={(event) => {
            if (!drag || !event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            start.current = { id: event.pointerId, x: event.clientX, y: event.clientY, angle };
          }}
          onLostPointerCapture={() => {
            start.current = null;
          }}
          onPointerMove={(event) => {
            const origin = start.current;
            if (!drag || origin?.id !== event.pointerId) return;
            const dx = event.clientX - origin.x,
              dy = event.clientY - origin.y;
            const delta = dragAngle(dx, dy);
            if (delta) rotate(origin.angle + delta);
            else if (Math.abs(dy) > 6) start.current = null;
          }}
        >
          <Bowl angle={drag ? angle : 0} />
        </div>
        {drag && (
          <div className="chip-row">
            {[-30, 30].map((step) => (
              <button
                type="button"
                className="button button-secondary"
                key={step}
                onClick={() => {
                  rotate(angle + step);
                }}
              >
                {step < 0 ? "Rotate left" : "Rotate right"}
              </button>
            ))}
            <span style={{ minWidth: "5ch", fontVariantNumeric: "tabular-nums" }}>
              {Math.round((angle % 360) + 360) % 360}°
            </span>
          </div>
        )}
        <figcaption>Dish illustration · Example only</figcaption>
      </figure>
      <h1>Spicy tonkotsu ramen</h1>
      <p>Menya Musashi · Ballard · $$</p>
      <strong>Food Quality #2 · King County</strong>
      <p>Silky broth, balanced tare and springy noodles.</p>
      <h2>Dish Reviews</h2>
      {[
        "The broth was rich without being too salty.",
        "Springy noodles held up to the last bite.",
        "The egg was jammy and the pork tender."
      ].map((text) => (
        <article className="state-note" key={text}>
          <strong>Sample review</strong>
          <p>{text}</p>
        </article>
      ))}
    </main>
  );
}
