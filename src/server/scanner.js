import initSqlJs from "sql.js";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

const DB_PATH = path.join(os.homedir(), ".local", "share", "opencode", "opencode.db");

let db = null;

/**
 * Initialize and get database connection
 */
async function getDb() {
  if (db) {
    return db;
  }

  try {
    const SQL = await initSqlJs();
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
    console.log("[scanner] Database loaded successfully");
    return db;
  } catch (error) {
    console.error("[scanner] Failed to load database:", error.message);
    throw error;
  }
}

/**
 * Read sessions from database
 */
async function readSessions() {
  const database = await getDb();
  
  const result = database.exec(`
    SELECT 
      id, 
      project_id, 
      parent_id, 
      title, 
      directory,
      summary_additions,
      summary_deletions,
      summary_files,
      time_created,
      time_updated
    FROM session
    ORDER BY time_updated DESC
  `);

  if (!result[0]) {
    return [];
  }

  const columns = result[0].columns;
  return result[0].values.map((row) => {
    const obj = {};
    columns.forEach((col, idx) => {
      obj[col] = row[idx];
    });
    return obj;
  });
}

/**
 * Read all messages from database
 */
async function readAllMessages() {
  const database = await getDb();
  
  const result = database.exec(`
    SELECT 
      id, 
      session_id,
      time_created,
      data
    FROM message 
    ORDER BY session_id, time_created ASC
  `);

  if (!result[0]) {
    return [];
  }

  const columns = result[0].columns;
  return result[0].values.map((row) => {
    const obj = {};
    columns.forEach((col, idx) => {
      obj[col] = row[idx];
    });
    // Parse the JSON data field
    if (obj.data && typeof obj.data === "string") {
      try {
        obj.parsedData = JSON.parse(obj.data);
      } catch (e) {
        obj.parsedData = {};
      }
    } else {
      obj.parsedData = obj.data || {};
    }
    return obj;
  });
}

/**
 * Read all parts from database
 */
async function readAllParts() {
  const database = await getDb();
  
  const result = database.exec(`
    SELECT 
      id,
      message_id,
      session_id,
      time_created,
      data
    FROM part 
    ORDER BY message_id, time_created ASC
  `);

  if (!result[0]) {
    return [];
  }

  const columns = result[0].columns;
  return result[0].values.map((row) => {
    const obj = {};
    columns.forEach((col, idx) => {
      obj[col] = row[idx];
    });
    // Parse the JSON data field
    if (obj.data && typeof obj.data === "string") {
      try {
        obj.parsedData = JSON.parse(obj.data);
      } catch (e) {
        obj.parsedData = {};
      }
    } else {
      obj.parsedData = obj.data || {};
    }
    return obj;
  });
}

/**
 * Read projects from database
 */
async function readProjects() {
  const database = await getDb();
  
  const result = database.exec(`
    SELECT 
      id,
      worktree,
      vcs,
      name,
      time_created,
      time_updated
    FROM project
  `);

  if (!result[0]) {
    return [];
  }

  const columns = result[0].columns;
  return result[0].values.map((row) => {
    const obj = {};
    columns.forEach((col, idx) => {
      obj[col] = row[idx];
    });
    return obj;
  });
}

/**
 * Main scan function - reads from SQLite database
 */
export async function scan() {
  console.log("[scanner] Starting database scan...");
  const startTime = Date.now();

  try {
    // Read all data from database
    const [sessions, messages, parts, projects] = await Promise.all([
      readSessions(),
      readAllMessages(),
      readAllParts(),
      readProjects(),
    ]);

    console.log(`[scanner] Raw data: ${sessions.length} sessions, ${messages.length} messages, ${parts.length} parts`);

    // Build message text lookup from parts
    const messageTextMap = new Map();
    const messageReasoningMap = new Map();
    const messageToolLogsMap = new Map();

    for (const part of parts) {
      const msgId = part.message_id;

      if (part.parsedData.type === "text" && part.parsedData.text) {
        const existing = messageTextMap.get(msgId) || [];
        existing.push(part.parsedData.text);
        messageTextMap.set(msgId, existing);
      }

      if (part.parsedData.type === "reasoning" && part.parsedData.text) {
        const existing = messageReasoningMap.get(msgId) || [];
        existing.push(part.parsedData.text);
        messageReasoningMap.set(msgId, existing);
      }

      if (part.parsedData.type === "tool") {
        const toolName = part.parsedData.tool || "unknown";
        const toolInput = part.parsedData.state?.input || {};
        const toolOutput = part.parsedData.state?.output || "";
        
        const existing = messageToolLogsMap.get(msgId) || [];
        existing.push({
          name: toolName,
          input: toolInput.command || toolInput.description || JSON.stringify(toolInput),
          output: typeof toolOutput === "string" ? toolOutput : JSON.stringify(toolOutput),
        });
        messageToolLogsMap.set(msgId, existing);
      }
    }

    // Process sessions
    const processedSessions = sessions.map((session) => ({
      id: session.id,
      projectID: session.project_id,
      directory: session.directory || "",
      parentID: session.parent_id || null,
      title: session.title || "",
      time: session.time_created ? { created: session.time_created, updated: session.time_updated } : null,
      summary: session.summary_additions !== null ? {
        additions: session.summary_additions,
        deletions: session.summary_deletions,
        files: session.summary_files,
      } : null,
      children: [],
    }));

    // Build session children relationships
    const sessionsByID = new Map(processedSessions.map((s) => [s.id, s]));
    for (const session of processedSessions) {
      if (session.parentID) {
        const parent = sessionsByID.get(session.parentID);
        if (parent && parent.id !== session.id) {
          parent.children.push(session.id);
        }
      }
    }

    // Process messages
    const processedMessages = messages.map((msg) => {
      const textParts = messageTextMap.get(msg.id) || [];
      const reasoningParts = messageReasoningMap.get(msg.id) || [];
      const toolLogsParts = messageToolLogsMap.get(msg.id) || [];

      const isUserMsg = msg.parsedData.role === "user";
      let displayText = textParts;

      if (isUserMsg && textParts.length > 1) {
        const cutoffIndex = textParts.findIndex(
          (part) =>
            part.includes("Called the ") ||
            part.includes("<path>") ||
            part.includes("<type>file</type>")
        );
        if (cutoffIndex > 0) {
          displayText = textParts.slice(0, cutoffIndex);
        }
      }

      return {
        id: msg.id,
        sessionID: msg.session_id,
        role: msg.parsedData.role || "",
        time: msg.parsedData.time || null,
        summary: msg.parsedData.summary || null,
        text: displayText.join("\n") || null,
        reasoning: reasoningParts.join("\n") || null,
        tool_logs: toolLogsParts.length > 0 ? toolLogsParts : null,
      };
    });

    // Process projects
    const processedProjects = projects.map((project) => ({
      id: project.id,
      worktree: project.worktree || "",
      vcs: project.vcs || "",
      time: project.time_created ? { created: project.time_created, updated: project.time_updated } : null,
    }));

    // Add orphan sessions (sessions with unknown projects) to projects
    const knownProjectIds = new Set(processedProjects.map((p) => p.id));
    for (const session of processedSessions) {
      if (session.projectID && !knownProjectIds.has(session.projectID)) {
        processedProjects.push({
          id: session.projectID,
          worktree: "",
          vcs: "",
          time: null,
        });
        knownProjectIds.add(session.projectID);
      }
    }

    // Count messages per session
    const messageCountBySession = new Map();
    for (const msg of processedMessages) {
      const sessionId = msg.sessionID;
      messageCountBySession.set(sessionId, (messageCountBySession.get(sessionId) ?? 0) + 1);
    }

    for (const session of processedSessions) {
      session.messageCount = messageCountBySession.get(session.id) ?? 0;
    }

    const duration = Date.now() - startTime;
    console.log(`[scanner] Scan complete in ${duration}ms`);
    console.log(`[scanner] Processed: ${processedProjects.length} projects, ${processedSessions.length} sessions, ${processedMessages.length} messages`);

    return {
      projects: processedProjects,
      sessions: processedSessions,
      messages: processedMessages,
    };
  } catch (error) {
    console.error("[scanner] Scan failed:", error);
    throw error;
  }
}
