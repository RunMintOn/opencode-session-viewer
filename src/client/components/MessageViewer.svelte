<script>
  import { onMount } from 'svelte';
  import DiffView from './DiffView.svelte';

  export let sessionId = null;
  export let reloadToken = 0;

  let messages = [];
  let loading = false;
  let error = null;
  let scrollContainer;

  async function fetchMessages() {
    if (!sessionId) {
      messages = [];
      return;
    }

    loading = true;
    error = null;

    try {
      const res = await fetch(`http://localhost:3000/api/messages?sessionId=${encodeURIComponent(sessionId)}`);
      if (!res.ok) {
        throw new Error(`Failed to fetch messages: ${res.statusText}`);
      }
      const data = await res.json();
      // Sort by time ascending
      messages = data.sort((a, b) => {
        const getTime = (m) => {
          if (m.time && typeof m.time === 'object' && m.time.created) return new Date(m.time.created).getTime();
          return new Date(m.time || 0).getTime();
        };
        return getTime(a) - getTime(b);
      });
    } catch (err) {
      console.error('Error loading messages:', err);
      error = err.message;
    } finally {
      loading = false;
      scrollToBottom();
    }
  }

  function scrollToBottom() {
    if (scrollContainer) {
      // Use setTimeout to allow DOM update
      setTimeout(() => {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }, 0);
    }
  }

  function formatTime(timeVal) {
    if (!timeVal) return '';
    
    let dateObj;
    try {
      if (typeof timeVal === 'object' && timeVal.created) {
        dateObj = new Date(timeVal.created);
      } else if (typeof timeVal === 'number') {
        dateObj = new Date(timeVal);
      } else {
        dateObj = new Date(timeVal);
      }
      
      return dateObj.toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return '';
    }
  }

  function getDisplayTitle(summary) {
    if (!summary) return 'No content available';
    if (typeof summary === 'object' && summary.title) return summary.title;
    if (typeof summary === 'string') return summary;
    return 'No content available';
  }

  // React to prop changes
  $: if (sessionId || reloadToken) {
    fetchMessages();
  }
</script>

<div class="h-full flex flex-col bg-zinc-50 relative overflow-hidden">
  {#if !sessionId}
    <div class="flex-1 flex flex-col items-center justify-center text-zinc-400 p-8 text-center">
      <div class="w-16 h-16 mb-4 rounded-full bg-zinc-100 flex items-center justify-center">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 text-zinc-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      </div>
      <p class="text-lg font-medium text-zinc-500">No Session Selected</p>
      <p class="text-sm mt-2 max-w-xs">Select a session from the sidebar to view its conversation history.</p>
    </div>
  {:else if loading}
    <div class="flex-1 flex items-center justify-center">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-zinc-800"></div>
    </div>
  {:else if error}
    <div class="flex-1 flex items-center justify-center text-red-500 p-8">
      <p>Error: {error}</p>
    </div>
  {:else if messages.length === 0}
    <div class="flex-1 flex flex-col items-center justify-center text-zinc-400">
      <p>No messages found in this session.</p>
    </div>
  {:else}
    <div 
      bind:this={scrollContainer}
      class="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth"
    >
      {#each messages as msg (msg.id)}
        {@const isUser = msg.role === 'user'}
        <div class="flex w-full {isUser ? 'justify-end' : 'justify-start'}">
          <div 
            class="
              max-w-[85%] lg:max-w-[75%] 
              rounded-2xl p-5 shadow-sm 
              transition-all duration-200
              {isUser 
                ? 'bg-zinc-800 text-zinc-50 rounded-tr-sm' 
                : 'bg-white text-zinc-800 border border-zinc-200 rounded-tl-sm'}
            "
          >
            <div class="flex items-center justify-between mb-2 gap-4 opacity-70 text-xs uppercase tracking-wider font-semibold">
              <span>{msg.role || 'Unknown'}</span>
              <span>{formatTime(msg.time)}</span>
            </div>
            
            <div class="prose prose-sm max-w-none {isUser ? 'prose-invert' : ''}">
              {#if msg.text}
                <p class="whitespace-pre-wrap leading-relaxed text-sm md:text-base">
                  {msg.text}
                </p>
              {:else if msg.summary}
                <p class="whitespace-pre-wrap leading-relaxed text-sm md:text-base">
                  {getDisplayTitle(msg.summary)}
                </p>
              {:else}
                <p class="whitespace-pre-wrap leading-relaxed text-sm md:text-base text-zinc-400 italic">
                  No content available
                </p>
              {/if}
              
              {#if msg.reasoning}
                <details class="mt-3 not-prose" open>
                  <summary class="cursor-pointer text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-700 transition-colors">
                    Reasoning
                  </summary>
                  <div class="mt-2 p-3 bg-amber-50 rounded-lg border border-amber-100">
                    <p class="whitespace-pre-wrap text-xs text-zinc-700 font-mono leading-relaxed">
                      {msg.reasoning}
                    </p>
                  </div>
                </details>
              {/if}
              
              {#if msg.tool_logs}
                <details class="mt-3 not-prose">
                  <summary class="cursor-pointer text-xs font-semibold uppercase tracking-wider text-zinc-500 hover:text-zinc-700 transition-colors">
                    Tool Logs ({msg.tool_logs.length})
                  </summary>
                  <div class="mt-2 space-y-2">
                    {#each msg.tool_logs as tool}
                      <pre class="bg-zinc-800 text-zinc-200 p-3 rounded-lg overflow-x-auto text-xs font-mono leading-relaxed border border-zinc-700 shadow-inner"><span class="text-blue-400 font-bold">[{tool.name || 'tool'}]</span> {tool.input || ''}{#if tool.output}<br/><span class="text-green-400 opacity-70">Output:</span> {tool.output}{/if}</pre>
                    {/each}
                  </div>
                </details>
              {/if}
              
              {#if msg.summary && msg.summary.diffs && msg.summary.diffs.length > 0}
                <div class="mt-4 not-prose">
                  <DiffView diffs={msg.summary.diffs} />
                </div>
              {/if}
            </div>
          </div>
        </div>
      {/each}
      
      <!-- Spacer for bottom scrolling -->
      <div class="h-4"></div>
    </div>
  {/if}
</div>
