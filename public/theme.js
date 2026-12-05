try {
  document.documentElement.dataset.theme =
    localStorage.getItem("pw-theme") || "dark";
} catch {}
