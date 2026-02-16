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
          const rootSessions = sessions.filter(s => !s.parentID);
          return { ...p, sessionCount: rootSessions.length };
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

  function getProjectName(project) {
    if (!project.worktree) return project.id;
    const name = project.worktree.split('/').pop();
    return name || project.id;
  }

  function getProjectPath(project) {
    if (!project.worktree) return 'No path';
    const parts = project.worktree.split('/');
    if (parts.length > 2) {
      return '.../' + parts.slice(-2).join('/');
    }
    return project.worktree;
  }

  onMount(() => {
    loadProjects();
  });

  $: if (reloadToken > 0) {
    loadProjects();
  }
</script>

<div class="w-72 h-full bg-zinc-50 border-r border-zinc-200 flex flex-col font-sans">
  <div class="p-5 border-b border-zinc-200 bg-white/50 backdrop-blur-sm sticky top-0 z-10">
    <h2 class="text-sm font-bold text-zinc-800 uppercase tracking-wider">Projects</h2>
    <p class="text-xs text-zinc-500 mt-1 font-medium">Select a workspace</p>
  </div>

  <div class="flex-1 overflow-y-auto p-3 space-y-2">
    {#if loading}
      <div class="flex flex-col items-center justify-center h-40 text-zinc-400 space-y-3">
        <div class="relative w-8 h-8">
          <div class="absolute top-0 left-0 w-full h-full border-2 border-zinc-200 rounded-full"></div>
          <div class="absolute top-0 left-0 w-full h-full border-2 border-zinc-500 rounded-full border-t-transparent animate-spin"></div>
        </div>
        <span class="text-xs font-medium tracking-wide">LOADING PROJECTS</span>
      </div>
    {:else if error}
      <div class="p-4 rounded-lg bg-red-50 border border-red-100 text-center">
        <p class="text-red-600 text-xs font-medium mb-3">{error}</p>
        <button 
          on:click={loadProjects}
          class="px-4 py-1.5 bg-white border border-red-200 rounded-md text-xs font-medium text-red-600 hover:bg-red-50 hover:border-red-300 transition-all shadow-sm"
        >
          Retry Connection
        </button>
      </div>
    {:else if projects.length === 0}
      <div class="flex flex-col items-center justify-center h-40 text-zinc-400 p-4 text-center border-2 border-dashed border-zinc-200 rounded-lg m-2">
        <span class="text-sm font-medium text-zinc-500">No projects found</span>
        <span class="text-xs mt-1">Check your storage directory</span>
      </div>
    {:else}
      {#each projects as project}
        <!-- svelte-ignore a11y-click-events-have-key-events -->
        <!-- svelte-ignore a11y-no-static-element-interactions -->
        <div 
          class="group relative h-24 flex-shrink-0 flex flex-col justify-center p-4 rounded-lg cursor-pointer transition-all duration-200 border
            {selectedProjectId === project.id 
              ? 'bg-white border-zinc-300 shadow-sm ring-1 ring-zinc-900/5 translate-x-1' 
              : 'border-transparent hover:bg-white hover:border-zinc-200 hover:shadow-sm'}"
          on:click={() => selectProject(project)}
        >
          <div class="flex justify-between items-center mb-2 w-full">
            <span class="font-semibold text-sm text-zinc-800 truncate pr-2 tracking-tight min-w-0" title={project.worktree}>
              {getProjectName(project)}
            </span>
            <span class="flex-shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-600 group-hover:bg-zinc-200 group-hover:text-zinc-800 transition-colors border border-zinc-200/50">
              {project.sessionCount}
            </span>
          </div>
          
          <div class="flex items-center text-[11px] text-zinc-500 font-mono truncate opacity-80 group-hover:opacity-100 transition-opacity w-full" title={project.worktree}>
            <svg class="flex-shrink-0 w-3 h-3 mr-1.5 text-zinc-400 group-hover:text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z"></path>
            </svg>
            <span class="truncate">
              {getProjectPath(project)}
            </span>
          </div>
          
          {#if selectedProjectId === project.id}
            <div class="absolute left-0 top-3 bottom-3 w-1 bg-zinc-800 rounded-r-full"></div>
          {/if}
        </div>
      {/each}
    {/if}
  </div>
  
  <div class="p-3 border-t border-zinc-200 bg-zinc-50/50 text-[10px] text-center text-zinc-400 font-medium uppercase tracking-widest">
    OpenCode Session Viewer
  </div>
</div>
