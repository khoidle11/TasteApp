import { z } from "zod";

const webUrl = z.url({ protocol: /^https?$/ }).max(2048);
const mapsUrl = webUrl.pipe(
  z.string().refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      ((["google.com", "www.google.com"].includes(url.hostname) &&
        (url.pathname === "/maps" || url.pathname.startsWith("/maps/"))) ||
        url.hostname === "maps.google.com" ||
        url.hostname === "maps.app.goo.gl")
    );
  })
);
export const MissingPlaceInputSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    googleMapsUrl: mapsUrl,
    websiteUrl: webUrl.optional()
  })
  .strict();
export type MissingPlaceInput = z.infer<typeof MissingPlaceInputSchema>;
