<script>
  /**
   * MessageViewer.svelte
   * Displays a chronological list of messages for a specific session.
   * 
   * Design: Industrial Data Terminal
   * - User: Raw input, utilitarian, left-aligned.
   * - Agent: Processed output, highlighted, technical.
   */

  let { sessionId = null, reloadToken = 0 } = $props();

  let messages = $state([]);
  let loading = $state(false);
  let error = $state(null);

  // Format timestamp to readable string
  function formatTime(timestamp) {
    if (!timestamp) return '';
    return new Date(timestamp).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  }

  // Fetch messages when sessionId changes
  $effect(() => {
    reloadToken;

    if (!sessionId) {
      messages = [];
      return;
    }

    async function loadMessages() {
      loading = true;
      error = null;
      try {
        const res = await fetch(`/api/messages?sessionId=${sessionId}`);
        if (!res.ok) throw new Error('Failed to load data stream');
        const data = await res.json();
        messages = data;
      } catch (err) {
        console.error(err);
        error = err.message;
      } finally {
        loading = false;
      }
    }

    loadMessages();
  });
</script>

<div class="h-full flex flex-col bg-[#09090b] text-zinc-300 font-sans overflow-hidden relative">
  <!-- Header / Status Bar -->
  <div class="shrink-0 h-12 border-b border-zinc-800 flex items-center px-6 bg-[#09090b]/95 backdrop-blur z-10">
    <div class="flex items-center gap-2 text-xs tracking-widest uppercase text-zinc-500">
      <span class="w-2 h-2 rounded-full {sessionId ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]' : 'bg-zinc-700'}"></span>
      {#if sessionId}
        <span>Connected: <span class="text-zinc-300 font-mono">{sessionId}</span></span>
      {:else}
        <span>Awaiting Connection...</span>
      {/if}
    </div>
  </div>

  <!-- Content Area -->
  <div class="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
    
    {#if !sessionId}
      <!-- Empty State -->
      <div class="h-full flex flex-col items-center justify-center text-zinc-600 select-none">
        <div class="w-16 h-16 border border-zinc-800 rounded-full flex items-center justify-center mb-4">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
        </div>
        <p class="text-sm tracking-wide uppercase">Select a session to inspect data</p>
      </div>

    {:else if loading}
      <!-- Loading State -->
      <div class="h-full flex flex-col items-center justify-center space-y-4">
        <div class="flex space-x-1">
          <div class="w-1 h-8 bg-cyan-500/50 animate-[pulse_1s_ease-in-out_infinite]"></div>
          <div class="w-1 h-8 bg-cyan-500/50 animate-[pulse_1s_ease-in-out_0.1s_infinite]"></div>
          <div class="w-1 h-8 bg-cyan-500/50 animate-[pulse_1s_ease-in-out_0.2s_infinite]"></div>
        </div>
        <p class="text-xs text-cyan-500/70 font-mono animate-pulse">RETRIEVING PACKETS...</p>
      </div>

    {:else if error}
      <!-- Error State -->
      <div class="p-4 border border-red-900/30 bg-red-900/10 text-red-400 text-sm font-mono rounded">
        ERROR: {error}
      </div>

    {:else if messages.length === 0}
      <!-- No Messages -->
      <div class="text-center py-20 text-zinc-600 text-sm font-mono">
        [NO DATA STREAM FOUND]
      </div>

    {:else}
      <!-- Message List -->
      {#each messages as msg, i}
        <div class="group flex flex-col gap-2 {msg.role === 'user' ? 'items-end' : 'items-start'} animate-[fadeIn_0.3s_ease-out_forwards]" style="animation-delay: {i * 50}ms">
          
          <!-- Meta Data -->
          <div class="flex items-center gap-3 text-[10px] uppercase tracking-wider text-zinc-500 font-mono px-1">
            <span>{formatTime(msg.time?.created)}</span>
            {#if msg.role === 'agent'}
              <span class="text-cyan-600/80 font-bold flex items-center gap-1">
                {msg.agent || 'SYSTEM'}
                {#if msg.model?.modelID}
                  <span class="px-1 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-600 text-[9px] lowercase">
                    {msg.model.modelID}
                  </span>
                {/if}
              </span>
            {:else}
              <span class="text-zinc-400">USER</span>
            {/if}
          </div>

          <!-- Message Bubble -->
          <div class="
            max-w-[85%] rounded-lg p-4 relative overflow-hidden transition-all duration-200
            {msg.role === 'user' 
              ? 'bg-zinc-800 text-zinc-200 rounded-tr-none border border-zinc-700/50 hover:border-zinc-600' 
              : 'bg-[#0f0f11] text-zinc-300 rounded-tl-none border-l-2 border-l-cyan-500/50 border-y border-r border-zinc-800/50 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.3)] hover:border-l-cyan-400 hover:shadow-[0_4px_24px_-4px_rgba(6,182,212,0.15)]'}
          ">
            <!-- Decorative background noise for agent -->
            {#if msg.role === 'agent'}
              <div class="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZ2h0PSI0IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9IjAuMDIiLz4KPC9zdmc+')] opacity-20 pointer-events-none"></div>
            {/if}

            <!-- Title / Summary -->
            {#if msg.summary?.title}
              <div class="font-medium text-sm leading-relaxed tracking-wide">
                {msg.summary.title}
              </div>
            {:else}
              <div class="italic text-zinc-600 text-sm">No content summary available</div>
            {/if}

            <!-- ID Badge (Hover only) -->
            <div class="absolute bottom-1 right-2 opacity-0 group-hover:opacity-100 transition-opacity text-[9px] font-mono text-zinc-600 select-all">
              {msg.id}
            </div>
          </div>

        </div>
      {/each}
    {/if}
  </div>
</div>

<style>
  /* Custom Scrollbar for Webkit */
  ::-webkit-scrollbar {
    width: 6px;
  }
  ::-webkit-scrollbar-track {
    background: transparent;
  }
  ::-webkit-scrollbar-thumb {
    background: #27272a;
    border-radius: 3px;
  }
  ::-webkit-scrollbar-thumb:hover {
    background: #3f3f46;
  }

  @keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
  }
</style>
