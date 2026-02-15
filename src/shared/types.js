export const examples = {
  project: {
    id: "e9a91e1ba9ed75c3ff3b56679c21b8bdc0a2928c",
    worktree: "/home/lee/11MyProjrct/12canvas_BroswerPlugin",
    vcs: "git",
    time: { created: 1768765295471, updated: 1769002402807 }
  },
  session: {
    id: "ses_427b6b95cffeGCzFiMTELWd6J0",
    slug: "quick-star",
    projectID: "e9a91e1ba9ed75c3ff3b56679c21b8bdc0a2928c",
    directory: "/home/lee/11MyProjrct/12canvas_BroswerPlugin",
    parentID: "ses_42d50748cffeskAj8MV0wvAwBG",
    title: "Task: Implement Quadrant-Activated UI...",
    time: { created: 1768860239523, updated: 1768860485180 },
    summary: { additions: 103, deletions: 54, files: 2 }
  },
  message: {
    id: "msg_bd84946a5001E2zPJL1cnMV9Ed",
    sessionID: "ses_427b6b95cffeGCzFiMTELWd6J0",
    role: "user",
    time: { created: 1768860239525 },
    summary: {
      title: "Quadrant UI activation for card buttons",
      diffs: [{ file: "...", before: "...", after: "..." }]
    },
    agent: "Sisyphus-Junior",
    model: { providerID: "google", modelID: "gemini-3-pro-preview" },
    system: "# Role: Designer-Turned-Developer..."
  }
};

export const helpers = {
  formatDate: (ms) => new Date(ms).toLocaleString(),
  getDurationSec: (start, end) => Math.floor((end - start) / 1000),
  shortId: (id) => id ? id.substring(0, 8) : ''
};

