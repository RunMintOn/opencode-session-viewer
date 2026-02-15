import { beforeEach, describe, expect, it, vi } from 'vitest';

const readdirMock = vi.fn();
const readFileMock = vi.fn();

vi.mock('node:fs/promises', () => ({
  readdir: (...args) => readdirMock(...args),
  readFile: (...args) => readFileMock(...args),
}));

const { scan } = await import('../src/server/scanner.js');

function fileEntry(name) {
  return {
    name,
    isFile: () => true,
    isDirectory: () => false,
  };
}

function dirEntry(name) {
  return {
    name,
    isFile: () => false,
    isDirectory: () => true,
  };
}

describe('scanner', () => {
  beforeEach(() => {
    readdirMock.mockReset();
    readFileMock.mockReset();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  it('scan() returns normalized projects, sessions, and messages', async () => {
    readdirMock.mockImplementation(async (dirPath) => {
      if (dirPath.endsWith('/project')) {
        return [fileEntry('project-1.json')];
      }

      if (dirPath.endsWith('/session')) {
        return [dirEntry('project-1')];
      }

      if (dirPath.endsWith('/session/project-1')) {
        return [fileEntry('session-root.json'), fileEntry('session-child.json')];
      }

      if (dirPath.endsWith('/message')) {
        return [dirEntry('session-root'), dirEntry('session-child')];
      }

      if (dirPath.endsWith('/message/session-root')) {
        return [fileEntry('message-1.json')];
      }

      if (dirPath.endsWith('/message/session-child')) {
        return [fileEntry('message-2.json')];
      }

      return [];
    });

    readFileMock.mockImplementation(async (filePath) => {
      if (filePath.endsWith('/project/project-1.json')) {
        return JSON.stringify({
          id: 'project-1',
          worktree: '/tmp/project-1',
          vcs: 'git',
          time: 1700000000000,
        });
      }

      if (filePath.endsWith('/session/project-1/session-root.json')) {
        return JSON.stringify({
          id: 'session-root',
          projectID: 'project-1',
          directory: '/tmp/project-1',
          title: 'Root session',
          time: 1700000000001,
        });
      }

      if (filePath.endsWith('/session/project-1/session-child.json')) {
        return JSON.stringify({
          id: 'session-child',
          projectID: 'project-1',
          parentID: 'session-root',
          title: 'Child session',
          time: 1700000000002,
        });
      }

      if (filePath.endsWith('/message/session-root/message-1.json')) {
        return JSON.stringify({
          id: 'message-1',
          sessionID: 'session-root',
          role: 'user',
          time: 1700000000003,
          summary: 'hello',
        });
      }

      if (filePath.endsWith('/message/session-child/message-2.json')) {
        return JSON.stringify({
          id: 'message-2',
          sessionID: 'session-child',
          role: 'assistant',
          time: 1700000000004,
          summary: 'world',
        });
      }

      throw new Error(`Unexpected file path: ${filePath}`);
    });

    const result = await scan();

    expect(result.projects).toEqual([
      {
        id: 'project-1',
        worktree: '/tmp/project-1',
        vcs: 'git',
        time: 1700000000000,
      },
    ]);

    expect(result.sessions).toEqual([
      {
        id: 'session-root',
        projectID: 'project-1',
        directory: '/tmp/project-1',
        parentID: null,
        title: 'Root session',
        time: 1700000000001,
        summary: null,
        children: ['session-child'],
      },
      {
        id: 'session-child',
        projectID: 'project-1',
        directory: '',
        parentID: 'session-root',
        title: 'Child session',
        time: 1700000000002,
        summary: null,
        children: [],
      },
    ]);

    expect(result.messages).toEqual([
      {
        id: 'message-1',
        sessionID: 'session-root',
        role: 'user',
        time: 1700000000003,
        summary: 'hello',
      },
      {
        id: 'message-2',
        sessionID: 'session-child',
        role: 'assistant',
        time: 1700000000004,
        summary: 'world',
      },
    ]);
  });

  it('normalizes missing fields using safe defaults', async () => {
    readdirMock.mockImplementation(async (dirPath) => {
      if (dirPath.endsWith('/project')) {
        return [fileEntry('project-alpha.json')];
      }

      if (dirPath.endsWith('/session')) {
        return [dirEntry('project-alpha')];
      }

      if (dirPath.endsWith('/session/project-alpha')) {
        return [fileEntry('session-a.json')];
      }

      if (dirPath.endsWith('/message')) {
        return [dirEntry('session-a')];
      }

      if (dirPath.endsWith('/message/session-a')) {
        return [fileEntry('message-a.json')];
      }

      return [];
    });

    readFileMock.mockImplementation(async () => JSON.stringify({}));

    const result = await scan();

    expect(result.projects[0]).toEqual({
      id: 'project-alpha',
      worktree: '',
      vcs: '',
      time: null,
    });

    expect(result.sessions[0]).toEqual({
      id: 'session-a',
      projectID: 'project-alpha',
      directory: '',
      parentID: null,
      title: '',
      time: null,
      summary: null,
      children: [],
    });

    expect(result.messages[0]).toEqual({
      id: 'message-a',
      sessionID: 'session-a',
      role: '',
      time: null,
      summary: null,
    });
  });

  it('skips unreadable files and continues scanning', async () => {
    readdirMock.mockImplementation(async (dirPath) => {
      if (dirPath.endsWith('/project')) {
        return [fileEntry('broken.json')];
      }

      return [];
    });

    readFileMock.mockRejectedValueOnce(new Error('EACCES: permission denied'));

    const result = await scan();

    expect(result).toEqual({
      projects: [],
      sessions: [],
      messages: [],
    });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('Skipping unreadable JSON')
    );
  });

  it('recursively scans nested directories and infers IDs from path', async () => {
    readdirMock.mockImplementation(async (dirPath) => {
      if (dirPath.endsWith('/project')) {
        return [];
      }

      if (dirPath.endsWith('/session')) {
        return [dirEntry('project-z')];
      }

      if (dirPath.endsWith('/session/project-z')) {
        return [dirEntry('nested')];
      }

      if (dirPath.endsWith('/session/project-z/nested')) {
        return [fileEntry('session-z.json')];
      }

      if (dirPath.endsWith('/message')) {
        return [dirEntry('session-z')];
      }

      if (dirPath.endsWith('/message/session-z')) {
        return [dirEntry('nested')];
      }

      if (dirPath.endsWith('/message/session-z/nested')) {
        return [fileEntry('message-z.json')];
      }

      return [];
    });

    readFileMock.mockImplementation(async (filePath) => {
      if (filePath.endsWith('/session/project-z/nested/session-z.json')) {
        return JSON.stringify({
          id: 'session-z',
          title: 'Nested Session',
        });
      }

      if (filePath.endsWith('/message/session-z/nested/message-z.json')) {
        return JSON.stringify({
          id: 'message-z',
          role: 'assistant',
        });
      }

      throw new Error(`Unexpected file path: ${filePath}`);
    });

    const result = await scan();

    expect(result.projects).toEqual([
      {
        id: 'project-z',
        worktree: '',
        vcs: '',
        time: null,
      },
    ]);

    expect(result.sessions).toEqual([
      {
        id: 'session-z',
        projectID: 'project-z',
        directory: '',
        parentID: null,
        title: 'Nested Session',
        time: null,
        summary: null,
        children: [],
      },
    ]);

    expect(result.messages).toEqual([
      {
        id: 'message-z',
        sessionID: 'session-z',
        role: 'assistant',
        time: null,
        summary: null,
      },
    ]);
  });

  it('handles non-object JSON values by applying safe defaults', async () => {
    readdirMock.mockImplementation(async (dirPath) => {
      if (dirPath.endsWith('/project')) {
        return [fileEntry('project-primitive.json')];
      }

      return [];
    });

    readFileMock.mockResolvedValue(JSON.stringify(true));

    const result = await scan();

    expect(result.projects).toEqual([
      {
        id: 'project-primitive',
        worktree: '',
        vcs: '',
        time: null,
      },
    ]);
    expect(result.sessions).toEqual([]);
    expect(result.messages).toEqual([]);
  });
});
