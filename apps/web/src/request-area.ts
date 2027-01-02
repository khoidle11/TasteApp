export async function requestArea<T>(
  location: Pick<Geolocation, "getCurrentPosition"> | undefined,
  send: (input: {
    status: "granted";
    point: { latitude: number; longitude: number };
  }) => Promise<T>,
  signal?: AbortSignal
) {
  if (!location) return null;
  try {
    const { latitude, longitude } = await new Promise<GeolocationCoordinates>((resolve, reject) => {
      location.getCurrentPosition(
        ({ coords }) => {
          resolve(coords);
        },
        reject,
        {
          timeout: 10000,
          enableHighAccuracy: false
        }
      );
    });
    if (signal?.aborted) return null;
    return await send({ status: "granted", point: { latitude, longitude } });
  } catch {
    return null;
  }
}
export async function resolveArea(input: import("@tasteapp/contracts").DeviceAreaInput) {
  const response = await fetch("/dishes/device", {
    method: "POST",
    headers: { "content-type": "application/json" },
    cache: "no-store",
    redirect: "error",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    body: JSON.stringify(input)
  });
  if (!response.ok) return null;
  const result: unknown = await response.json();
  return result && typeof result === "object" && "miles" in result && result.miles === 10
    ? { miles: result.miles }
    : null;
}
