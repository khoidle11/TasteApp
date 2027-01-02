import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import { z } from "zod";
import type { AreaProvider, GeographicArea, AreaPoint } from "./area-resolution.js";

type BoundaryFetch = (url: URL, options: RequestInit) => Promise<Response>;
const base = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb";
const layers = {
  zcta: "PUMA_TAD_TAZ_UGA_ZCTA/MapServer/1",
  state: "State_County/MapServer/0",
  county: "State_County/MapServer/1",
  place: "Places_CouSub_ConCity_SubMCD/MapServer/4",
  cdp: "Places_CouSub_ConCity_SubMCD/MapServer/5"
};
type Layer = keyof typeof layers;
const attributes = z.object({
  GEOID: z.string().regex(/^\d{2,7}$/),
  NAME: z.string().min(1),
  STUSAB: z.string().optional(),
  STATE: z.string().optional(),
  CENTLAT: z.string().nullish(),
  CENTLON: z.string().nullish()
});
const rows = z.object({
  features: z.array(z.object({ attributes })),
  exceededTransferLimit: z.literal(false).optional()
});
const position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
const ring = z
  .array(position)
  .min(4)
  .refine((points) => {
    const first = points[0],
      last = points.at(-1);
    return first?.[0] === last?.[0] && first?.[1] === last?.[1];
  });
const polygon = z.array(ring).min(1);
const geometry = z.discriminatedUnion("type", [
  z.object({ type: z.literal("Polygon"), coordinates: polygon }),
  z.object({ type: z.literal("MultiPolygon"), coordinates: z.array(polygon).min(1) })
]);

async function query(layer: Layer, params: Record<string, string>, send: BoundaryFetch) {
  const url = new URL(base + "/" + layers[layer] + "/query");
  url.search = new URLSearchParams(params).toString();
  const response = await send(url, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
    redirect: "error"
  });
  if (!response.ok) throw new Error("Boundary service unavailable");
  return response.json() as Promise<unknown>;
}

async function lookup(layer: Layer, where: string, send: BoundaryFetch) {
  const fields = ["GEOID", "NAME", "CENTLAT", "CENTLON"];
  if (layer === "state") fields.push("STUSAB");
  else if (layer !== "zcta") fields.push("STATE");
  const data = await query(
    layer,
    { where, outFields: fields.join(","), returnGeometry: "false", f: "json" },
    send
  );
  return rows.parse(data).features.map((row) => row.attributes);
}

function area(layer: Layer, row: z.infer<typeof attributes>, state?: string): GeographicArea {
  const center =
    row.CENTLAT?.trim() && row.CENTLON?.trim()
      ? { latitude: Number(row.CENTLAT), longitude: Number(row.CENTLON) }
      : null;
  return {
    id: layer + ":" + row.GEOID,
    kind: layer === "zcta" ? "zip" : layer === "place" || layer === "cdp" ? "city" : layer,
    label: layer === "zcta" ? row.GEOID : state ? row.NAME + ", " + state : row.NAME,
    center
  };
}

function selection(id: string) {
  const [layer, code, extra] = id.split(":");
  if (
    !layer ||
    !Object.hasOwn(layers, layer) ||
    !code ||
    extra !== undefined ||
    !/^\d{2,7}$/.test(code)
  )
    return null;
  return { layer: layer as Layer, code };
}

function match(areas: GeographicArea[]) {
  const found = areas[0];
  if (!found) return { status: "invalid" as const };
  if (areas.length === 1) return { status: "resolved" as const, area: found };
  return {
    status: "ambiguous" as const,
    candidates: areas
      .map(({ id, label }) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  };
}

// One provider per request. Only public geography names and IDs go to TIGERweb.
export function censusAreas(send: BoundaryFetch = fetch) {
  let boundary: Promise<z.infer<typeof geometry>> | undefined;
  let selected: string | undefined;
  const provider: AreaProvider = {
    id: "tigerweb-zcta2020",
    async resolve(input) {
      const value = "query" in input ? input.query.replace(/\s+/g, " ") : "";
      const choice = "candidateId" in input ? selection(input.candidateId) : null;
      if ("candidateId" in input && !choice) return { status: "invalid" };
      if (/^\d{5}$/.test(value) || choice?.layer === "zcta") {
        const zip = choice?.code ?? value;
        const hits = await lookup("zcta", "GEOID='" + zip + "'", send);
        if (!hits.length) return { status: "unsupported" };
        return match(hits.map((row) => area("zcta", row)));
      }
      if (!choice && !/^[\p{L}][\p{L}\p{M} .’'-]*(?:, *[\p{L}][\p{L} .'-]*)?$/u.test(value))
        return { status: "invalid" };
      const states = await lookup("state", "1=1", send);
      if (!states.length || states.some((row) => !row.STUSAB)) return { status: "unavailable" };
      const stateFor = (name: string) =>
        states.find((row) =>
          [row.NAME, row.STUSAB].some((v) => v?.toUpperCase() === name.toUpperCase())
        );
      const local = (layer: Layer, row: z.infer<typeof attributes>) => {
        const state = states.find((s) => s.GEOID === row.STATE);
        if (!state?.STUSAB) throw new Error("Missing state");
        return area(layer, row, state.STUSAB);
      };
      if (choice) {
        const hits = await lookup(choice.layer, "GEOID='" + choice.code + "'", send);
        return match(
          hits.map((row) =>
            choice.layer === "state" ? area("state", row) : local(choice.layer, row)
          )
        );
      }
      const [name = "", qualifier] = value.split(",").map((v) => v.trim());
      const state = qualifier ? stateFor(qualifier) : undefined;
      if (qualifier && !state) return { status: "invalid" };
      const stateMatch = !qualifier && stateFor(name);
      if (stateMatch && stateMatch.STUSAB?.toUpperCase() === name.toUpperCase())
        return match([area("state", stateMatch)]);
      const county = / county$/i.test(name);
      const term = name
        .replace(/ county$/i, "")
        .replaceAll("’", "'")
        .replaceAll("'", "''")
        .toUpperCase();
      const where =
        "UPPER(BASENAME)='" + term + "'" + (state ? " AND STATE='" + state.GEOID + "'" : "");
      const options: Layer[] = county ? ["county"] : ["place", "cdp", "county"];
      const matches = (
        await Promise.all(
          options.map(async (layer) =>
            (await lookup(layer, where, send)).map((row) => local(layer, row))
          )
        )
      ).flat();
      if (stateMatch) matches.push(area("state", stateMatch));
      return match(matches);
    }
  };
  return {
    ...provider,
    async contains(id: string, point: AreaPoint) {
      const choice = selection(id);
      if (!choice) return "unknown" as const;
      if (!boundary || selected !== id) {
        selected = id;
        boundary = query(
          choice.layer,
          { where: "GEOID='" + choice.code + "'", outFields: "GEOID", outSR: "4326", f: "geojson" },
          send
        ).then(
          (data) =>
            z
              .object({
                features: z.tuple([
                  z.object({ properties: z.object({ GEOID: z.literal(choice.code) }), geometry })
                ])
              })
              .parse(data).features[0].geometry
        );
      }
      return booleanPointInPolygon([point.longitude, point.latitude], await boundary)
        ? ("inside" as const)
        : ("outside" as const);
    }
  };
}
