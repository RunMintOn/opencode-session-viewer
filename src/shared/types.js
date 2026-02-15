/**
 * @typedef {Object} Project
 * @property {string} id - Unique identifier (usually git root commit hash)
 * @property {string} worktree - Absolute path to the project root
 * @property {string} vcs - Version control system (e.g., "git")
 * @property {Object} [time] - Timestamps
 * @property {number} [time.created] - Creation timestamp in ms
 * @property {number} [time.updated] - Last update timestamp in ms
 */

/**
 * @typedef {Object} Session
 * @property {string} id - Unique identifier (e.g., "ses_...")
 * @property {string} projectID - ID of the parent project
 * @property {string} [slug] - URL-friendly identifier
 * @property {string} [directory] - Working directory for this session
 * @property {string|null} [parentID] - ID of the parent session (for hierarchy)
 * @property {string} title - Human-readable title or task description
 * @property {Object} [time] - Timestamps
 * @property {number} [time.created] - Creation timestamp in ms
 * @property {number} [time.updated] - Last update timestamp in ms
 * @property {Object} [summary] - Session statistics
 * @property {number} [summary.additions] - Total lines added
 * @property {number} [summary.deletions] - Total lines removed
 * @property {number} [summary.files] - Number of files changed
 * @property {string[]} [children] - IDs of child sessions (populated by scanner)
 */

/**
 * @typedef {Object} Message
 * @property {string} id - Unique identifier (e.g., "msg_...")
 * @property {string} sessionID - ID of the parent session
 * @property {string} role - Role of the message sender ("user", "assistant", "system")
 * @property {Object} [time] - Timestamps
 * @property {number} [time.created] - Creation timestamp in ms
 * @property {string} [agent] - Name of the agent (if role is assistant)
 * @property {Object} [model] - Model information
 * @property {string} [model.providerID] - Model provider (e.g., "google")
 * @property {string} [model.modelID] - Specific model ID
 * @property {Object} [summary] - Message summary
 * @property {string} [summary.title] - Brief title of the message content
 * @property {Diff[]} [summary.diffs] - Code changes included in this message
 * @property {string} [system] - System prompt used (if applicable)
 * @property {string} [content] - Raw message content (if available)
 */

/**
 * @typedef {Object} Diff
 * @property {string} file - Path to the modified file
 * @property {string} before - Content before changes
 * @property {string} after - Content after changes
 */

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
    summary: { additions: 103, deletions: 54, files: 2 },
    children: []
  },
  message: {
    id: "msg_bd84946a5001E2zPJL1cnMV9Ed",
    sessionID: "ses_427b6b95cffeGCzFiMTELWd6J0",
    role: "user",
    time: { created: 1768860239525 },
    summary: {
      title: "Quadrant UI activation for card buttons",
      diffs: [{ 
        file: "src/ui/Button.js", 
        before: "export const Button = () => <button>Click</button>;", 
        after: "export const Button = () => <button className=\"quadrant-active\">Click</button>;" 
      }]
    },
    agent: "Sisyphus-Junior",
    model: { providerID: "google", modelID: "gemini-3-pro-preview" },
    system: "# Role: Designer-Turned-Developer...",
    content: "I need to implement the quadrant UI activation for the card buttons."
  }
};

export const helpers = {
  formatDate: (ms) => new Date(ms).toLocaleString(),
  getDurationSec: (start, end) => Math.floor((end - start) / 1000),
  shortId: (id) => id ? id.substring(0, 8) : ''
};


