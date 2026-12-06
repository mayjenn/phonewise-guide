const icon = "/assets/mark.svg";

export function scalePreview(
  model,
  { open = false, platform = "web", origin } = {},
) {
  const name = model.id + (open ? "-open" : "");
  const android = "/shop/ar/android/" + name + ".glb";
  const ios = "/shop/ar/ios/" + name + ".usdz";
  if (platform === "ios")
    return {
      href: ios + "#allowsContentScaling=0",
      label: "Place on your desk",
      native: true,
    };
  if (platform === "android" && origin?.startsWith("https://")) {
    const query = new URLSearchParams({
      file: new URL(android, origin).href,
      mode: "ar_preferred",
      resizable: "false",
      enable_vertical_placement: "false",
      title: model.name,
    });
    const fallback = new URL(
      "/shop/?phone=" + model.id + (open ? "&pose=open" : ""),
      origin,
    );
    const intent =
      "intent://arvr.google.com/scene-viewer/1.0?" +
      query +
      "#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=" +
      encodeURIComponent(fallback.href) +
      ";end;";
    return { href: intent, label: "Place on your desk" };
  }
  return { href: android, label: "Download scale model (GLB)", download: true };
}

export function scalePreviewLink(model, open) {
  const anchor = document.createElement("a");
  const platform = anchor.relList.supports("ar")
    ? "ios"
    : /Android/i.test(navigator.userAgent)
      ? "android"
      : "web";
  const preview = scalePreview(model, {
    open,
    platform,
    origin: location.origin,
  });
  anchor.href = preview.href;
  anchor.className = "scale-preview";
  anchor.setAttribute("aria-label", preview.label + " on " + model.name);
  if (preview.download) anchor.download = "";
  if (preview.native) {
    // Safari requires the AR anchor to wrap a single image.
    anchor.rel = "ar";
    const img = document.createElement("img");
    img.src = icon;
    img.alt = "";
    anchor.append(img);
    anchor.dataset.label = preview.label;
  } else {
    anchor.textContent = preview.label;
  }
  return anchor;
}
