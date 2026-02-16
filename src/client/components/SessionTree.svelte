<script>
  import { createEventDispatcher } from 'svelte';
  import { slide } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';

  export let projectId;
  export let selectedSessionId = null;
  export let reloadToken = 0;
  const dispatch = createEventDispatcher();

  let sessions = [];
  let loading = false;
  let error = null;
  let sessionTree = [];
  let abortController = null;
  let expandedNodes = new Set();

  function toggleExpand(nodeId) {
    if (expandedNodes.has(nodeId)) {
      expandedNodes.delete(nodeId);
    } else {
      expandedNodes.add(nodeId);
    }
    expandedNodes = new Set(expandedNodes);
  }

  $: {
    reloadToken;

    if (projectId) {
      loadSessions();
    } else {
      sessions = [];
      sessionTree = [];
    }
  }

  async function loadSessions() {
    if (abortController) abortController.abort();
    abortController = new AbortController();

    loading = true;
    error = null;
    try {
      const res = await fetch(`http://localhost:3000/api/sessions?projectId=${projectId}`, {
        signal: abortController.signal
      });
      if (!res.ok) throw new Error('Failed to fetch sessions');
      const data = await res.json();
      
      sessions = data;
      sessionTree = buildTree(data);
    } catch (e) {
      if (e.name === 'AbortError') return;
      error = e.message;
      console.error(e);
    } finally {
      loading = false;
    }
  }

  function selectSession(session) {
    dispatch('sessionSelect', session);
  }

  function buildTree(flatSessions) {
    const sessionMap = new Map();
    for (const s of flatSessions) {
      sessionMap.set(s.id, { ...s, children: [] });
    }

    const roots = [];

    for (const session of sessionMap.values()) {
      if (session.parentID && sessionMap.has(session.parentID)) {
        const parent = sessionMap.get(session.parentID);
        parent.children.push(session);
      } else {
        roots.push(session);
      }
    }

    const sortFn = (a, b) => new Date(b.time?.created || 0) - new Date(a.time?.created || 0);
    
    const sortRecursive = (nodes) => {
      nodes.sort(sortFn);
      for (const node of nodes) {
        if (node.children.length > 0) sortRecursive(node.children);
      }
    };

    sortRecursive(roots);
    return roots;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleString('en-US', {
      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }
</script>

{#snippet sessionNode(node, depth = 0)}
  <div class="relative">
    {#if depth > 0}
      <div class="absolute left-0 top-0 bottom-0 w-px bg-gray-200" style="left: -0.75rem;"></div>
    {/if}

    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div 
      class="group relative flex flex-col p-3 mb-2 rounded-lg cursor-pointer transition-all duration-200 border-l-4 shadow-sm
        {selectedSessionId === node.id 
          ? 'bg-white border-blue-600 shadow-md translate-x-1' 
          : 'bg-white border-transparent hover:bg-gray-50 hover:border-gray-300 hover:shadow'}"
      on:click|stopPropagation={() => selectSession(node)}
    >
      <div class="flex justify-between items-start gap-3">
        <span class="text-sm font-semibold text-gray-800 truncate leading-tight" title={node.title}>
          {node.title || 'Untitled Session'}
        </span>
        <span class="text-[10px] font-mono text-gray-400 whitespace-nowrap shrink-0 mt-0.5">
          {formatDate(node.time?.created)}
        </span>
      </div>
      
      <div class="flex items-center gap-2 mt-2 text-[10px] text-gray-500">
        <span class="bg-gray-100 px-1.5 py-0.5 rounded text-gray-600 font-mono border border-gray-200">
          {node.id.slice(0, 6)}
        </span>
        <span class="bg-blue-50 px-1.5 py-0.5 rounded text-blue-600 font-medium border border-blue-100" title="Message Count">
          {node.messageCount || 0} msgs
        </span>
        {#if node.summary}
          <div class="flex items-center gap-1 bg-gray-50 px-1.5 py-0.5 rounded border border-gray-100">
            <span class="text-green-600 font-medium">+{node.summary.additions || 0}</span>
            <span class="text-gray-300">|</span>
            <span class="text-red-500 font-medium">-{node.summary.deletions || 0}</span>
          </div>
        {/if}
      </div>
    </div>

    {#if node.children && node.children.length > 0}
      {@const isExpanded = expandedNodes.has(node.id)}
      <div class="pl-4 ml-2 space-y-2 mt-2 border-l border-gray-100">
        {#if isExpanded}
          <div transition:slide={{ duration: 200, easing: cubicOut }}>
            {#each node.children as child (child.id)}
              {@render sessionNode(child, depth + 1)}
            {/each}
          </div>
        {:else}
          <button 
            class="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1 px-2 py-1"
            on:click|stopPropagation={() => toggleExpand(node.id)}
          >
            <svg class="w-3 h-3 transition-transform {isExpanded ? 'rotate-90' : ''}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
            </svg>
            {node.children.length} sub-sessions
          </button>
        {/if}
      </div>
    {/if}
  </div>
{/snippet}

<div class="h-full flex flex-col bg-gray-50 border-r border-gray-200 font-sans">
  <div class="p-4 border-b border-gray-200 bg-white shadow-sm z-10">
    <h3 class="text-xs font-bold text-gray-400 uppercase tracking-wider">Sessions</h3>
  </div>

  <div class="flex-1 overflow-y-auto p-3 custom-scrollbar">
    {#if loading}
      <div class="flex flex-col items-center justify-center p-8 space-y-3 opacity-50">
        <div class="animate-spin rounded-full h-6 w-6 border-2 border-gray-300 border-t-blue-600"></div>
        <span class="text-xs text-gray-400">Loading sessions...</span>
      </div>
    {:else if error}
      <div class="p-4 m-2 bg-red-50 border border-red-100 rounded-lg text-center">
        <p class="text-red-600 text-xs font-medium">Error loading sessions</p>
        <p class="text-red-400 text-[10px] mt-1">{error}</p>
      </div>
    {:else if !projectId}
      <div class="flex flex-col items-center justify-center h-full text-gray-400 p-8 text-center">
        <div class="w-12 h-12 mb-3 rounded-full bg-gray-100 flex items-center justify-center">
          <svg class="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path></svg>
        </div>
        <p class="text-sm font-medium text-gray-500">No Project Selected</p>
        <p class="text-xs mt-1">Select a project from the sidebar</p>
      </div>
    {:else if sessionTree.length === 0}
      <div class="flex flex-col items-center justify-center h-full text-gray-400 p-8 text-center">
        <p class="text-sm font-medium text-gray-500">No Sessions Found</p>
        <p class="text-xs mt-1">This project has no recorded sessions yet.</p>
      </div>
    {:else}
      <div class="space-y-3 pb-4">
        {#each sessionTree as root (root.id)}
          {@render sessionNode(root)}
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .custom-scrollbar::-webkit-scrollbar {
    width: 4px;
  }
  .custom-scrollbar::-webkit-scrollbar-track {
    background: transparent;
  }
  .custom-scrollbar::-webkit-scrollbar-thumb {
    background-color: #e5e7eb;
    border-radius: 20px;
  }
  .custom-scrollbar::-webkit-scrollbar-thumb:hover {
    background-color: #d1d5db;
  }
</style>
