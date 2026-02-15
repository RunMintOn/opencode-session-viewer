<script>
  import { onMount, createEventDispatcher } from 'svelte';

  const dispatch = createEventDispatcher();

  export let selectedProjectId = null;
  export let reloadToken = 0;

  let projects = [];
  let loading = true;
  let error = null;

  async function loadProjects() {
    loading = true;
    error = null;
    try {
      const res = await fetch('http://localhost:3000/api/projects');
      if (!res.ok) throw new Error('Failed to fetch projects');
      const data = await res.json();
      
      // Fetch session counts in parallel
      const projectsWithCounts = await Promise.all(data.map(async (p) => {
        try {
          const sessionRes = await fetch(`http://localhost:3000/api/sessions?projectId=${p.id}`);
          if (!sessionRes.ok) return { ...p, sessionCount: 0 };
          const sessions = await sessionRes.json();
          return { ...p, sessionCount: sessions.length };
        } catch (e) {
          console.error(`Failed to fetch sessions for project ${p.id}`, e);
          return { ...p, sessionCount: 0 };
        }
      }));
      
      projects = projectsWithCounts;
    } catch (e) {
      error = e.message;
    } finally {
      loading = false;
    }
  }

  function selectProject(project) {
    dispatch('projectSelect', project);
  }

  function truncatePath(path) {
    if (!path) return '';
    const parts = path.split('/');
    if (parts.length > 2) {
      return '.../' + parts.slice(-2).join('/');
    }
    return path;
  }

  onMount(() => {
    loadProjects();
  });

  $: if (reloadToken > 0) {
    loadProjects();
  }
</script>

<div class="w-64 h-full bg-gray-50 border-r border-gray-200 flex flex-col font-sans">
  <div class="p-4 border-b border-gray-200 bg-white">
    <h2 class="text-lg font-semibold text-gray-800 tracking-tight">Projects</h2>
    <p class="text-xs text-gray-500 mt-1">Select a project to view sessions</p>
  </div>

  <div class="flex-1 overflow-y-auto p-2 space-y-1">
    {#if loading}
      <div class="flex flex-col items-center justify-center h-32 text-gray-400">
        <svg class="animate-spin h-6 w-6 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
        <span class="text-xs">Loading projects...</span>
      </div>
    {:else if error}
      <div class="p-4 text-center">
        <p class="text-red-500 text-sm mb-2">{error}</p>
        <button 
          on:click={loadProjects}
          class="px-3 py-1 bg-white border border-gray-300 rounded text-xs hover:bg-gray-50 text-gray-600 transition-colors"
        >
          Retry
        </button>
      </div>
    {:else if projects.length === 0}
      <div class="p-4 text-center text-gray-500 text-sm">
        No projects found.
      </div>
    {:else}
      {#each projects as project}
        <!-- svelte-ignore a11y-click-events-have-key-events -->
        <!-- svelte-ignore a11y-no-static-element-interactions -->
        <div 
          class="group p-3 rounded-lg cursor-pointer transition-all duration-200 border border-transparent
            {selectedProjectId === project.id 
              ? 'bg-white border-gray-200 shadow-sm ring-1 ring-black/5' 
              : 'hover:bg-gray-100 hover:border-gray-200'}"
          on:click={() => selectProject(project)}
        >
          <div class="flex justify-between items-start mb-1">
            <span class="font-medium text-sm text-gray-900 truncate pr-2" title={project.worktree}>
              {project.worktree.split('/').pop()}
            </span>
            <span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600 group-hover:bg-gray-200 transition-colors">
              {project.sessionCount}
            </span>
          </div>
          <div class="text-xs text-gray-500 font-mono truncate opacity-75 group-hover:opacity-100 transition-opacity" title={project.worktree}>
            {truncatePath(project.worktree)}
          </div>
        </div>
      {/each}
    {/if}
  </div>
  
  <div class="p-3 border-t border-gray-200 bg-gray-50 text-xs text-center text-gray-400">
    OpenCode Session Viewer
  </div>
</div>
