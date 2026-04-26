// GitHub REST API utilities

export interface GitHubRepo {
  owner: string;
  repo: string;
}

export interface GitHubTreeItem {
  path: string;
  type: "blob" | "tree";
  size?: number;
  sha: string;
  url: string;
}

interface GitHubTreeResponse {
  sha: string;
  tree: GitHubTreeItem[];
  truncated: boolean;
}

/** Parse a GitHub URL and extract owner/repo. Returns null if not a GitHub repo URL. */
export function parseGitHubUrl(url: string): GitHubRepo | null {
  try {
    const u = new URL(url);
    if (!u.hostname.endsWith("github.com")) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    // Ignore special paths like github.com/settings, github.com/explore, etc.
    const reserved = new Set(["settings", "explore", "marketplace", "topics", "login", "join", "notifications", "issues", "pulls", "codespaces"]);
    if (reserved.has(parts[0]!)) return null;
    return { owner: parts[0]!, repo: parts[1]! };
  } catch {
    return null;
  }
}

function authHeaders(pat?: string): HeadersInit {
  const headers: HeadersInit = { Accept: "application/vnd.github+json" };
  if (pat) (headers as Record<string, string>)["Authorization"] = `Bearer ${pat}`;
  return headers;
}

/** Fetch the full recursive file tree for a repo. */
export async function fetchRepoTree(
  owner: string,
  repo: string,
  pat?: string,
): Promise<GitHubTreeItem[]> {
  // Get default branch from repo metadata
  const repoRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    { headers: authHeaders(pat) },
  );
  if (!repoRes.ok) {
    if (repoRes.status === 403 || repoRes.status === 429) {
      throw new Error("GitHub rate limit exceeded. Add a Personal Access Token to continue.");
    }
    if (repoRes.status === 404) {
      throw new Error("Repository not found or is private. Add a PAT with repo access.");
    }
    throw new Error(`GitHub API error: ${repoRes.status} ${repoRes.statusText}`);
  }
  const repoData = (await repoRes.json()) as { default_branch: string };
  const branch = repoData.default_branch;

  // Fetch the full recursive tree
  const treeRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
    { headers: authHeaders(pat) },
  );
  if (!treeRes.ok) {
    throw new Error(`GitHub API error: ${treeRes.status} ${treeRes.statusText}`);
  }
  const treeData = (await treeRes.json()) as GitHubTreeResponse;
  return treeData.tree;
}

/** Fetch raw text content of a single file via raw.githubusercontent.com. */
export async function fetchFileContent(
  owner: string,
  repo: string,
  path: string,
  pat?: string,
): Promise<string> {
  const headers: HeadersInit = pat
    ? { Authorization: `Bearer ${pat}` }
    : {};
  const res = await fetch(
    `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/HEAD/${path}`,
    { headers },
  );
  if (!res.ok) throw new Error(`Failed to fetch ${path}: ${res.status}`);
  return res.text();
}
