// Reads public GitHub data with the GraphQL API and saves profile/data/github.json.
// Without GITHUB_TOKEN it prints a message and exits cleanly.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set. Skipping fetch; the cards will use sample data.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data;
}

const login = config.username;

try {
  const base = await gql(
    `query($login:String!){
      user(login:$login){
        createdAt
        followers{totalCount}
        pullRequests{totalCount}
        issues{totalCount}
        contributionsCollection{
          contributionCalendar{
            totalContributions
            weeks{contributionDays{date contributionCount}}
          }
        }
      }
    }`,
    { login },
  );
  const user = base.user;
  if (!user) throw new Error(`User ${login} not found`);

  // Commits: GitHub limits each contributionsCollection to one year, so add up year by year.
  const startYear = new Date(user.createdAt).getUTCFullYear();
  const nowYear = new Date().getUTCFullYear();
  let commits = 0;
  for (let y = startYear; y <= nowYear; y++) {
    const d = await gql(
      `query($login:String!,$from:DateTime!,$to:DateTime!){
        user(login:$login){contributionsCollection(from:$from,to:$to){totalCommitContributions}}
      }`,
      { login, from: `${y}-01-01T00:00:00Z`, to: `${y}-12-31T23:59:59Z` },
    );
    commits += d.user.contributionsCollection.totalCommitContributions;
  }

  // Public repos the user owns: count, stars and language sizes.
  let repos = 0;
  let stars = 0;
  const langs = new Map();
  let after = null;
  for (;;) {
    const d = await gql(
      `query($login:String!,$after:String){
        user(login:$login){
          repositories(first:100, after:$after, ownerAffiliations:OWNER, privacy:PUBLIC, isFork:false){
            totalCount
            pageInfo{hasNextPage endCursor}
            nodes{stargazerCount languages(first:20, orderBy:{field:SIZE, direction:DESC}){edges{size node{name}}}}
          }
        }
      }`,
      { login, after },
    );
    const r = d.user.repositories;
    repos = r.totalCount;
    for (const n of r.nodes) {
      stars += n.stargazerCount;
      for (const e of n.languages.edges) langs.set(e.node.name, (langs.get(e.node.name) || 0) + e.size);
    }
    if (!r.pageInfo.hasNextPage) break;
    after = r.pageInfo.endCursor;
  }

  const cal = user.contributionsCollection.contributionCalendar;
  const out = {
    login,
    fetchedFor: new Date().toISOString().slice(0, 10),
    calendar: {
      total: cal.totalContributions,
      weeks: cal.weeks.map((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount }))),
    },
    commits,
    prs: user.pullRequests.totalCount,
    issues: user.issues.totalCount,
    stars,
    repos,
    followers: user.followers.totalCount,
    languages: [...langs].map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size),
  };

  fs.mkdirSync(path.join(here, 'data'), { recursive: true });
  fs.writeFileSync(path.join(here, 'data', 'github.json'), JSON.stringify(out, null, 2));
  console.log(`Saved profile/data/github.json for ${login}.`);
} catch (err) {
  console.error('Fetch failed:', err.message);
  process.exit(1);
}
