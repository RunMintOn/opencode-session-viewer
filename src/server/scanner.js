import { readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const STORAGE_ROOT = path.join(os.homedir(), ".local", "share", "opencode", "storage");
const PROJECT_DIR = path.join(STORAGE_ROOT, "project");
const SESSION_DIR = path.join(STORAGE_ROOT, "session");
const MESSAGE_DIR = path.join(STORAGE_ROOT, "message");
const PART_DIR = path.join(STORAGE_ROOT, "part");

async function readJsonFile(filePath) {
  try {
    const raw = await readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    console.warn(`[scanner] Skipping unreadable JSON: ${filePath} (${error.message})`);
    return null;
  }
}

async function listJsonFiles(dirPath) {
  try {
    const entries = await readdir(dirPath, { withFileTypes: true });
    const files = [];

    for (const entry of entries) {
      const entryPath = path.join(dirPath, entry.name);

      if (entry.isDirectory()) {
        files.push(...(await listJsonFiles(entryPath)));
        continue;
      }

      if (entry.isFile() && entry.name.endsWith(".json")) {
        files.push(entryPath);
      }
    }

    return files;
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    console.warn(`[scanner] Could not read directory: ${dirPath} (${error.message})`);
    return [];
  }
}

/**
 * Read message parts from storage/part/msg_{messageId}/
 * Aggregates: type="text" -> text, type="reasoning" -> reasoning, type="tool" -> tool_logs
 */
async function readMessageParts(messageId) {
  const msgPrefix = messageId.startsWith("msg_") ? "" : "msg_";
  const partDir = path.join(PART_DIR, `${msgPrefix}${messageId}`);
  
  try {
    const entries = await readdir(partDir, { withFileTypes: true });
    const parts = [];

    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".json")) {
        continue;
      }

      const partPath = path.join(partDir, entry.name);
      const parsed = await readJsonFile(partPath);
      
      if (parsed) {
        parts.push(parsed);
      }
    }

    // Sort parts by time or id to ensure conversation order
    parts.sort((a, b) => {
      // First try by time
      if (a.time !== undefined && b.time !== undefined) {
        return (a.time ?? 0) - (b.time ?? 0);
      }
      // Fall back to id (basename sort - prt_1, prt_2, etc.)
      const aId = parseInt(a.id ?? a.name?.replace("prt_", "") ?? "0", 10);
      const bId = parseInt(b.id ?? b.name?.replace("prt_", "") ?? "0", 10);
      return aId - bId;
    });

    // Aggregate parts by type
    const aggregated = {
      text: [],
      reasoning: [],
      tool_logs: [],
    };

    for (const part of parts) {
      const partType = part.type;
      const content = part.content ?? part.text ?? null;
      
      if (partType === "text" && content) {
        aggregated.text.push(content);
      } else if (partType === "reasoning" && content) {
        aggregated.reasoning.push(content);
      } else if (partType === "tool") {
        aggregated.tool_logs.push({
          name: part.name ?? null,
          input: part.input ?? null,
          output: part.output ?? null,
          content: content,
        });
      }
    }

    // Join arrays into strings where appropriate
    return {
      text: aggregated.text.join("\n") || null,
      reasoning: aggregated.reasoning.join("\n") || null,
      tool_logs: aggregated.tool_logs.length > 0 ? aggregated.tool_logs : null,
    };
  } catch (error) {
    if (error.code === "ENOENT") {
      // Part directory doesn't exist - return empty content
      return { text: null, reasoning: null, tool_logs: null };
    }
    console.warn(`[scanner] Could not read parts for message ${messageId}: ${error.message}`);
    return { text: null, reasoning: null, tool_logs: null };
  }
}

function asObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {};
  }

  return value;
}

function inferFirstSubdirectory(rootDir, filePath) {
  const relativePath = path.relative(rootDir, filePath);
  if (!relativePath || relativePath.startsWith("..")) {
    return null;
  }

  const parts = relativePath.split(path.sep);
  if (parts.length < 2) {
    return null;
  }

  return parts[0];
}

function normalizeProject(project, filePath) {
  const safeProject = asObject(project);
  const fallbackId = path.basename(filePath, ".json");
  return {
    id: safeProject.id ?? fallbackId,
    worktree: safeProject.worktree ?? "",
    vcs: safeProject.vcs ?? "",
    time: safeProject.time ?? null,
  };
}

function normalizeSession(session, projectID, filePath) {
  const safeSession = asObject(session);
  const fallbackId = path.basename(filePath, ".json");
  return {
    id: safeSession.id ?? fallbackId,
    projectID: safeSession.projectID ?? projectID ?? "",
    directory: safeSession.directory ?? "",
    parentID: safeSession.parentID ?? null,
    title: safeSession.title ?? "",
    time: safeSession.time ?? null,
    summary: safeSession.summary ?? null,
    children: [],
  };
}

async function normalizeMessage(message, sessionID, filePath) {
  const safeMessage = asObject(message);
  const fallbackId = path.basename(filePath, ".json");
  const messageId = safeMessage.id ?? fallbackId;

  // Read parts from storage/part/msg_{id}/
  const parts = await readMessageParts(messageId);

  return {
    id: messageId,
    sessionID: safeMessage.sessionID ?? sessionID ?? "",
    role: safeMessage.role ?? "",
    time: safeMessage.time ?? null,
    summary: safeMessage.summary ?? null,
    text: parts.text,
    reasoning: parts.reasoning,
    tool_logs: parts.tool_logs,
  };
}

export async function scan() {
  const projects = [];
  const sessions = [];
  const messages = [];

  const projectFiles = await listJsonFiles(PROJECT_DIR);
  for (const projectFile of projectFiles) {
    const parsed = await readJsonFile(projectFile);
    if (!parsed) {
      continue;
    }

    projects.push(normalizeProject(parsed, projectFile));
  }

  const sessionFiles = await listJsonFiles(SESSION_DIR);
  for (const sessionFile of sessionFiles) {
    const parsed = await readJsonFile(sessionFile);
    if (!parsed) {
      continue;
    }

    const inferredProjectID = inferFirstSubdirectory(SESSION_DIR, sessionFile);
    sessions.push(normalizeSession(parsed, inferredProjectID, sessionFile));
  }

  for (const session of sessions) {
    if (!session.projectID) {
      continue;
    }

    const hasKnownProject = projects.some((project) => project.id === session.projectID);
    if (hasKnownProject) {
      continue;
    }

    projects.push({
      id: session.projectID,
      worktree: "",
      vcs: "",
      time: null,
    });
  }

  const sessionsByID = new Map(sessions.map((session) => [session.id, session]));
  for (const session of sessions) {
    if (!session.parentID) {
      continue;
    }

    const parent = sessionsByID.get(session.parentID);
    if (!parent || parent.id === session.id) {
      continue;
    }

    if (!parent.children.includes(session.id)) {
      parent.children.push(session.id);
    }
  }

  const messageFiles = await listJsonFiles(MESSAGE_DIR);
  for (const messageFile of messageFiles) {
    const parsed = await readJsonFile(messageFile);
    if (!parsed) {
      continue;
    }

    const inferredSessionID = inferFirstSubdirectory(MESSAGE_DIR, messageFile);
    const message = await normalizeMessage(parsed, inferredSessionID, messageFile);
    messages.push(message);
  }

  // Count messages per session and add messageCount to each session
  const messageCountBySession = new Map();
  for (const msg of messages) {
    const sessionId = msg.sessionID;
    messageCountBySession.set(sessionId, (messageCountBySession.get(sessionId) ?? 0) + 1);
  }

  for (const session of sessions) {
    session.messageCount = messageCountBySession.get(session.id) ?? 0;
  }

  console.log(`Scanned ${projects.length} projects, ${sessions.length} sessions, ${messages.length} messages`);

  return { projects, sessions, messages };
}
