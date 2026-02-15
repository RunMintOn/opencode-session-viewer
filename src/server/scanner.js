import { readdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const STORAGE_ROOT = path.join(os.homedir(), ".local", "share", "opencode", "storage");
const PROJECT_DIR = path.join(STORAGE_ROOT, "project");
const SESSION_DIR = path.join(STORAGE_ROOT, "session");
const MESSAGE_DIR = path.join(STORAGE_ROOT, "message");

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
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => path.join(dirPath, entry.name));
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    console.warn(`[scanner] Could not read directory: ${dirPath} (${error.message})`);
    return [];
  }
}

function normalizeProject(project, filePath) {
  const fallbackId = path.basename(filePath, ".json");
  return {
    id: project.id ?? fallbackId,
    worktree: project.worktree ?? "",
    vcs: project.vcs ?? "",
    time: project.time ?? null,
  };
}

function normalizeSession(session, projectID, filePath) {
  const fallbackId = path.basename(filePath, ".json");
  return {
    id: session.id ?? fallbackId,
    projectID: session.projectID ?? projectID,
    directory: session.directory ?? "",
    parentID: session.parentID ?? null,
    title: session.title ?? "",
    time: session.time ?? null,
    summary: session.summary ?? null,
    children: [],
  };
}

function normalizeMessage(message, sessionID, filePath) {
  const fallbackId = path.basename(filePath, ".json");
  return {
    id: message.id ?? fallbackId,
    sessionID: message.sessionID ?? sessionID,
    role: message.role ?? "",
    time: message.time ?? null,
    summary: message.summary ?? null,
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

  for (const project of projects) {
    const projectSessionDir = path.join(SESSION_DIR, project.id);
    const sessionFiles = await listJsonFiles(projectSessionDir);

    for (const sessionFile of sessionFiles) {
      const parsed = await readJsonFile(sessionFile);
      if (!parsed) {
        continue;
      }

      sessions.push(normalizeSession(parsed, project.id, sessionFile));
    }
  }

  const sessionsByID = new Map(sessions.map((session) => [session.id, session]));
  for (const session of sessions) {
    if (!session.parentID) {
      continue;
    }

    const parent = sessionsByID.get(session.parentID);
    if (!parent) {
      continue;
    }

    parent.children.push(session.id);
  }

  for (const session of sessions) {
    const sessionMessageDir = path.join(MESSAGE_DIR, session.id);
    const messageFiles = await listJsonFiles(sessionMessageDir);

    for (const messageFile of messageFiles) {
      const parsed = await readJsonFile(messageFile);
      if (!parsed) {
        continue;
      }

      messages.push(normalizeMessage(parsed, session.id, messageFile));
    }
  }

  console.log(`Scanned ${projects.length} projects, ${sessions.length} sessions, ${messages.length} messages`);

  return { projects, sessions, messages };
}
