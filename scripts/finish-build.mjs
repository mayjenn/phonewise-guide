import fs from "node:fs";
for (const f of ["experiment.json", "health.json", "latest-report.json"])
  if (fs.existsSync("data/" + f)) fs.copyFileSync("data/" + f, "dist/" + f);
if (
  process.env.GOOGLE_CMP_PUBLISHED === "yes" &&
  fs.existsSync("config/google-cmp.html")
) {
  const snippet = fs.readFileSync("config/google-cmp.html", "utf8");
  for (const f of fs
    .readdirSync("dist", { recursive: true })
    .filter((f) => f.endsWith(".html"))) {
    const path = "dist/" + f;
    fs.writeFileSync(
      path,
      fs.readFileSync(path, "utf8").replace("</head>", snippet + "</head>"),
    );
  }
}
