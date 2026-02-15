<script>
  import { createEventDispatcher } from 'svelte';

  export let projectId;
  export let selectedSessionId = null;
  export let reloadToken = 0;
  const dispatch = createEventDispatcher();

  let sessions = [];
  let loading = false;
  let error = null;
  let sessionTree = [];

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
    loading = true;
    error = null;
    try {
      const res = await fetch(`http://localhost:3000/api/sessions?projectId=${projectId}`);
      if (!res.ok) throw new Error('Failed to fetch sessions');
      const data = await res.json();
      sessions = data;
      sessionTree = buildTree(data);
    } catch (e) {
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
      class="group relative flex flex-col p-2 mb-1 rounded-md cursor-pointer transition-colors border-l-2
        {selectedSessionId === node.id 
          ? 'bg-blue-50 border-blue-500' 
          : 'bg-white border-transparent hover:bg-gray-50 hover:border-gray-300'}"
      on:click|stopPropagation={() => selectSession(node)}
    >
      <div class="flex justify-between items-start gap-2">
        <span class="text-sm font-medium text-gray-900 truncate" title={node.title}>
          {node.title || 'Untitled Session'}
        </span>
        <span class="text-[10px] text-gray-400 whitespace-nowrap shrink-0">
          {formatDate(node.time?.created)}
        </span>
      </div>
      
      <div class="flex items-center gap-2 mt-1 text-[10px] text-gray-500">
        <span class="bg-gray-100 px-1.5 rounded text-gray-600 font-mono">
          {node.id.slice(0, 6)}
        </span>
        {#if node.summary}
          <span class="text-green-600">+{node.summary.additions || 0}</span>
          <span class="text-red-500">-{node.summary.deletions || 0}</span>
        {/if}
      </div>
    </div>

    {#if node.children && node.children.length > 0}
      <div class="pl-3 ml-1 space-y-1 mt-1">
        {#each node.children as child (child.id)}
          {@render sessionNode(child, depth + 1)}
        {/each}
      </div>
    {/if}
  </div>
{/snippet}

<div class="h-full flex flex-col bg-gray-50 border-r border-gray-200">
  <div class="p-3 border-b border-gray-200 bg-white">
    <h3 class="text-sm font-semibold text-gray-700">Sessions</h3>
  </div>

  <div class="flex-1 overflow-y-auto p-2">
    {#if loading}
      <div class="flex justify-center p-4">
        <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
      </div>
    {:else if error}
      <div class="p-4 text-center text-red-500 text-xs">{error}</div>
    {:else if !projectId}
      <div class="p-4 text-center text-gray-400 text-xs">Select a project</div>
    {:else if sessionTree.length === 0}
      <div class="p-4 text-center text-gray-400 text-xs">No sessions found</div>
    {:else}
      <div class="space-y-2">
        {#each sessionTree as root (root.id)}
          {@render sessionNode(root)}
        {/each}
      </div>
    {/if}
  </div>
</div>
