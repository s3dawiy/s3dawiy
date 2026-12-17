import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_DIR = path.join(__dirname, "data");
const OUT_PATH = path.join(DATA_DIR, "github.json");

const QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      totalPullRequestContributions
      totalIssueContributions
      totalRepositoryContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        forkCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    pullRequests(states: [OPEN, CLOSED, MERGED]) { totalCount }
    issues(states: [OPEN, CLOSED]) { totalCount }
  }
}
`;

async function main() {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
  if (!token) {
    console.log("[fetch] No GITHUB_TOKEN set — skipping live fetch (render.mjs will use cached or sample data).");
    return;
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": `${config.username}-profile-cards`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login: config.username } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${await res.text()}`);
  }

  const payload = await res.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const u = payload.data?.user;
  if (!u) {
    throw new Error(`User '${config.username}' not found via GraphQL.`);
  }

  const cc = u.contributionsCollection;
  const repoNodes = u.repositories?.nodes || [];
  const totalStars = repoNodes.reduce((s, r) => s + (r.stargazerCount || 0), 0);

  const langMap = new Map();
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = langMap.get(name) || { name, color: edge.node?.color || "#E1141A", size: 0 };
      prev.size += edge.size || 0;
      langMap.set(name, prev);
    }
  }

  const languages = [...langMap.values()].sort((a, b) => b.size - a.size);
  const totalLangBytes = languages.reduce((s, l) => s + l.size, 0);

  const days = (cc.contributionCalendar?.weeks || []).flatMap((w) => w.contributionDays || []);
  const { currentStreak, currentStart, currentEnd, longestStreak, longestStart, longestEnd, longestDates } =
    computeStreaks(days);

  const output = {
    fetchedAt: new Date().toISOString(),
    isSample: false,
    username: u.login,
    followers: u.followers?.totalCount || 0,
    stats: {
      commits: (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0),
      prs: Math.max(cc.totalPullRequestContributions || 0, u.pullRequests?.totalCount || 0),
      issues: Math.max(cc.totalIssueContributions || 0, u.issues?.totalCount || 0),
      stars: totalStars,
      repos: u.repositories?.totalCount || repoNodes.length,
    },
    languages: languages.slice(0, 8).map((l) => ({
      name: l.name,
      color: l.color,
      size: l.size,
      percent: totalLangBytes > 0 ? +(l.size * 100 / totalLangBytes).toFixed(2) : 0,
    })),
    calendar: {
      totalContributions: cc.contributionCalendar?.totalContributions || 0,
      weeks: cc.contributionCalendar?.weeks || [],
      currentStreak,
      currentStart,
      currentEnd,
      longestStreak,
      longestStart,
      longestEnd,
      longestDates,
    },
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUT_PATH, JSON.stringify(output, null, 2), "utf8");
  console.log(
    `[fetch] Saved real GitHub data for @${u.login}: commits=${output.stats.commits}, repos=${output.stats.repos}, langs=${output.languages.length}, totalContribs=${output.calendar.totalContributions}, longestStreak=${longestStreak}`
  );
}

function computeStreaks(days) {
  let longestStreak = 0;
  let longestStart = "";
  let longestEnd = "";
  let longestDates = [];

  let runLen = 0;
  let runStart = "";
  let runDates = [];

  for (const d of days) {
    if ((d.contributionCount || 0) > 0) {
      if (runLen === 0) runStart = d.date;
      runLen += 1;
      runDates.push(d.date);
      if (runLen >= longestStreak) {
        longestStreak = runLen;
        longestStart = runStart;
        longestEnd = d.date;
        longestDates = [...runDates];
      }
    } else {
      runLen = 0;
      runStart = "";
      runDates = [];
    }
  }

  // Current streak counting backwards from latest active day (today or yesterday)
  let currentStreak = 0;
  let currentStart = "";
  let currentEnd = "";
  if (days.length > 0) {
    let idx = days.length - 1;
    if ((days[idx].contributionCount || 0) === 0 && idx > 0 && (days[idx - 1].contributionCount || 0) > 0) {
      idx -= 1;
    }
    if ((days[idx].contributionCount || 0) > 0) {
      currentEnd = days[idx].date;
      while (idx >= 0 && (days[idx].contributionCount || 0) > 0) {
        currentStreak += 1;
        currentStart = days[idx].date;
        idx -= 1;
      }
    }
  }

  return { currentStreak, currentStart, currentEnd, longestStreak, longestStart, longestEnd, longestDates };
}

main().catch((err) => {
  console.error("[fetch] Error:", err);
  process.exit(1);
});
