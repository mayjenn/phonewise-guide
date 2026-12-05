const source =
  "https://raw.githubusercontent.com/mayjenn/phonewise-guide/observations/";
export async function currentFile(name, local) {
  if (location.hostname !== "phonewise-guide.pages.dev") return local;
  try {
    const response = await fetch(source + name, {
      signal: AbortSignal.timeout(2200),
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) return local;
    return await response.json();
  } catch {
    return local;
  }
}
export const rssRoot = source + "feeds/";
