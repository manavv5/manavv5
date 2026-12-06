import { readFile, writeFile } from "node:fs/promises";

const username = "manavv5";
const api = `https://api.github.com/users/${username}`;
const headers = { Accept: "application/vnd.github+json", "User-Agent": "profile-readme-cards" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function getJson(url) {
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`GitHub API ${response.status}: ${url}`);
  return response.json();
}

function escapeXml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[char]);
}

const colors = {
  C: "#A8B9CC", "C++": "#659AD2", Python: "#3572A5", MATLAB: "#E16737",
  Verilog: "#B2B7F8", VHDL: "#ADB2CB", JavaScript: "#F1E05A", TypeScript: "#3178C6",
  HTML: "#E34C26", CSS: "#663399", Java: "#B07219", Shell: "#89E051",
  Makefile: "#427819", Rust: "#DEA584", Go: "#00ADD8", Jupyter: "#DA5B0B",
};
const fallbackColors = ["#00D9FF", "#F1E05A", "#B2B7F8", "#E16737", "#89E051", "#C9D1D9"];
let profile;
let repos;
if (process.env.PROFILE_DATA_FILE) {
  const fixture = JSON.parse(await readFile(process.env.PROFILE_DATA_FILE, "utf8"));
  ({ profile, repos } = fixture);
} else {
  profile = await getJson(api);
  repos = (await getJson(`${api}/repos?per_page=100&type=owner&sort=updated`)).filter((repo) => !repo.fork);
}
const stars = repos.reduce((sum, repo) => sum + repo.stargazers_count, 0);
const forks = repos.reduce((sum, repo) => sum + repo.forks_count, 0);

const now = new Date().toISOString().slice(0, 10);
const stats = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="495" height="165" viewBox="0 0 495 165" role="img" aria-labelledby="title desc">
<title id="title">GitHub stats for ${username}</title><desc id="desc">Public repositories, stars, forks, and followers. Updated ${now}.</desc>
<rect x=".5" y=".5" width="494" height="164" rx="10" fill="#0D1117" stroke="#30363D"/>
<text x="22" y="31" fill="#00D9FF" font-family="Segoe UI,Arial,sans-serif" font-size="15" font-weight="700">GitHub Stats</text>
<path d="M22 45H473" stroke="#30363D"/>
${[
  ["${profile.public_repos}", "PUBLIC REPOS"],
  ["${stars}", "STARS"],
  ["${forks}", "FORKS"],
  ["${profile.followers}", "FOLLOWERS"],
].map(([value, label], index) => `<g transform="translate(${25 + index * 116},0)"><text x="0" y="88" fill="#F0F6FC" font-family="Segoe UI,Arial,sans-serif" font-size="26" font-weight="700">${value}</text><text x="0" y="110" fill="#8B949E" font-family="Segoe UI,Arial,sans-serif" font-size="10" letter-spacing=".7">${label}</text></g>`).join("\n")}
<text x="22" y="146" fill="#8B949E" font-family="Segoe UI,Arial,sans-serif" font-size="10">Refreshed daily from public GitHub data · ${now}</text>
</svg>`;

const languageTotals = new Map();
for (const repo of repos) {
  if (!repo.size) continue;
  const languages = repo.languages || await getJson(repo.languages_url);
  for (const [language, bytes] of Object.entries(languages)) languageTotals.set(language, (languageTotals.get(language) || 0) + bytes);
}
const totalBytes = [...languageTotals.values()].reduce((sum, bytes) => sum + bytes, 0);
const topLanguages = [...languageTotals.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
const rows = topLanguages.map(([name, bytes], index) => {
  const percent = totalBytes ? (bytes / totalBytes) * 100 : 0;
  const y = 68 + index * 19;
  const color = colors[name] || fallbackColors[index % fallbackColors.length];
  return `<g><circle cx="28" cy="${y - 3}" r="4" fill="${color}"/><text x="42" y="${y}" fill="#C9D1D9" font-family="Segoe UI,Arial,sans-serif" font-size="11">${escapeXml(name)}</text><rect x="150" y="${y - 10}" width="250" height="7" rx="3.5" fill="#21262D"/><rect x="150" y="${y - 10}" width="${Math.max(2, 250 * percent / 100)}" height="7" rx="3.5" fill="${color}"/><text x="458" y="${y}" text-anchor="end" fill="#8B949E" font-family="Segoe UI,Arial,sans-serif" font-size="10">${percent.toFixed(1)}%</text></g>`;
}).join("\n");
const langs = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="495" height="165" viewBox="0 0 495 165" role="img" aria-labelledby="title desc">
<title id="title">Most-used languages for ${username}</title><desc id="desc">Language distribution across public repositories. Updated ${now}.</desc>
<rect x=".5" y=".5" width="494" height="164" rx="10" fill="#0D1117" stroke="#30363D"/>
<text x="22" y="31" fill="#00D9FF" font-family="Segoe UI,Arial,sans-serif" font-size="15" font-weight="700">Most Used Languages</text>
<path d="M22 45H473" stroke="#30363D"/>
${rows || '<text x="22" y="76" fill="#8B949E" font-family="Segoe UI,Arial,sans-serif" font-size="12">No language data available yet.</text>'}
<text x="22" y="151" fill="#8B949E" font-family="Segoe UI,Arial,sans-serif" font-size="10">Across public repositories · refreshed ${now}</text>
</svg>`;

await writeFile("assets/github-stats.svg", stats, "utf8");
await writeFile("assets/top-languages.svg", langs, "utf8");
