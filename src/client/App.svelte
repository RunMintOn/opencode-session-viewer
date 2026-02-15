<script>
  import ProjectSidebar from './components/ProjectSidebar.svelte';
  import SessionTree from './components/SessionTree.svelte';
  import MessageViewer from './components/MessageViewer.svelte';

  let selectedProjectId = $state(null);
  let selectedSessionId = $state(null);

  let projectReloadToken = $state(0);
  let sessionReloadToken = $state(0);
  let messageReloadToken = $state(0);

  const fileEventTypes = new Set(['file:add', 'file:change', 'file:unlink']);

  function getWebSocketUrl() {
    if (typeof window === 'undefined') {
      return 'ws://localhost:3000';
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.hostname}:3000`;
  }

  function handleProjectSelect(event) {
    selectedProjectId = event.detail?.id ?? null;
    selectedSessionId = null;
  }

  function handleSessionSelect(event) {
    selectedSessionId = event.detail?.id ?? null;
  }

  function applyFileChangeReload(filePath) {
    if (typeof filePath !== 'string' || filePath.length === 0) {
      return;
    }

    if (filePath.includes('/project/')) {
      projectReloadToken += 1;
    }

    if (filePath.includes('/session/')) {
      sessionReloadToken += 1;
    }

    if (filePath.includes('/message/')) {
      messageReloadToken += 1;
    }
  }

  $effect(() => {
    const socketUrl = getWebSocketUrl();
    const socket = new WebSocket(socketUrl);

    socket.addEventListener('open', () => {
      console.info(`[ws] connected to ${socketUrl}`);
    });

    socket.addEventListener('message', (event) => {
      try {
        const payload = JSON.parse(event.data);

        if (!payload || typeof payload !== 'object') {
          return;
        }

        if (!fileEventTypes.has(payload?.type)) {
          return;
        }

        applyFileChangeReload(payload.path);
      } catch (error) {
        console.error('[ws] invalid message payload', error);
      }
    });

    socket.addEventListener('error', (event) => {
      console.error('[ws] connection error', event);
    });

    socket.addEventListener('close', () => {
      console.info('[ws] disconnected');
    });

    return () => {
      socket.close();
    };
  });
</script>

<main class="flex h-screen overflow-hidden bg-zinc-100">
  <ProjectSidebar
    selectedProjectId={selectedProjectId}
    reloadToken={projectReloadToken}
    on:projectSelect={handleProjectSelect}
  />

  <div class="w-80 h-full overflow-hidden">
    <SessionTree
      projectId={selectedProjectId}
      selectedSessionId={selectedSessionId}
      reloadToken={sessionReloadToken}
      on:sessionSelect={handleSessionSelect}
    />
  </div>

  <div class="flex-1 h-full overflow-hidden">
    <MessageViewer sessionId={selectedSessionId} reloadToken={messageReloadToken} />
  </div>
</main>
