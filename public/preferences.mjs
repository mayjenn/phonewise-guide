export const displaySize = (p) =>
  Number(
    String(p.display || "").match(
      /(\d+(?:\.\d+)?)\s*[- ]?\s*(?:inch|″|")/i,
    )?.[1],
  ) || null;
export const capacity = (p) =>
  Number(
    String(p.battery || "")
      .match(/([\d,]+)\s*mAh/i)?.[1]
      ?.replaceAll(",", ""),
  ) || null;
export const released = (p) =>
  Number(String(p.release || p.releaseYear || "").slice(0, 4)) || null;
export function fitsExtras(p, n) {
  const size = displaySize(p),
    mah = capacity(p);
  return (
    (!n.brand || p.brand === n.brand) &&
    (!n.size ||
      (size !== null && (n.size === "compact" ? size <= 6.3 : size >= 6.6))) &&
    (!n.mah || (mah !== null && mah >= Number(n.mah))) &&
    (!n.telephoto || p.telephoto === true) &&
    (!n.wireless || p.wireless === true) &&
    (!n.after || released(p) >= Number(n.after))
  );
}
export const activities = [
  ["social", "Calls, messages and social apps"],
  ["photo", "Photos and video"],
  ["games", "Mobile games"],
  ["emu", "Console emulation"],
  ["travel", "Navigation and travel"],
  ["work", "Work and a desktop monitor"],
  ["offline", "Offline music, maps and movies"],
  ["read", "Reading and watching video"],
];
export function derive(d) {
  const has = (k) => d.activities.includes(k);
  const storage =
    d.storage === "auto"
      ? (has("photo") && d.media === "keep") ||
        (has("offline") && d.downloads === "large")
        ? 256
        : d.used === "large"
          ? 256
          : d.used === "small"
            ? 64
            : 128
      : Number(d.storage);
  const hz =
    d.hz === "auto"
      ? has("games") && d.gameType === "competitive"
        ? 120
        : 0
      : Number(d.hz);
  return {
    os: d.os,
    brand: d.brand,
    budget: Number(d.budget),
    condition: d.condition,
    storage,
    hz,
    size: d.size,
    years: Number(d.years),
    mah: has("travel") ? Number(d.mah) : 0,
    dex: has("work") && d.desktop === "yes",
    telephoto: has("photo") && d.camera === "lens",
    wireless: !!d.wireless,
  };
}
export const initial = () => ({
  current: "replace",
  budget: 600,
  os: "",
  brand: "",
  condition: "",
  activities: ["social"],
  used: "medium",
  years: 0,
  size: "",
  media: "cloud",
  downloads: "some",
  gameType: "casual",
  emuType: "retro",
  title: "",
  camera: "moments",
  desktop: "no",
  away: "near",
  mah: 0,
  wireless: false,
  hz: "auto",
  storage: "auto",
});
