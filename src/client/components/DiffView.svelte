<script>
  export let diffs = [];

  let expanded = {};

  // Initialize expanded state when diffs change
  $: {
    if (diffs) {
      diffs.forEach((d) => {
        if (expanded[d.file] === undefined) {
          expanded[d.file] = true; // Default to expanded
        }
      });
    }
  }

  function toggle(file) {
    expanded[file] = !expanded[file];
  }

  function computeDiff(text1, text2) {
    const lines1 = (text1 || '').split('\n');
    const lines2 = (text2 || '').split('\n');
    
    // Simple LCS implementation
    const matrix = Array(lines1.length + 1).fill(null).map(() => Array(lines2.length + 1).fill(0));

    for (let i = 1; i <= lines1.length; i++) {
      for (let j = 1; j <= lines2.length; j++) {
        if (lines1[i - 1] === lines2[j - 1]) {
          matrix[i][j] = matrix[i - 1][j - 1] + 1;
        } else {
          matrix[i][j] = Math.max(matrix[i - 1][j], matrix[i][j - 1]);
        }
      }
    }

    const result = [];
    let i = lines1.length;
    let j = lines2.length;

    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && lines1[i - 1] === lines2[j - 1]) {
        result.unshift({ type: 'same', content: lines1[i - 1] });
        i--;
        j--;
      } else if (j > 0 && (i === 0 || matrix[i][j - 1] >= matrix[i - 1][j])) {
        result.unshift({ type: 'added', content: lines2[j - 1] });
        j--;
      } else {
        result.unshift({ type: 'removed', content: lines1[i - 1] });
        i--;
      }
    }
    return result;
  }
</script>

<div class="space-y-4 font-sans">
  {#if !diffs || diffs.length === 0}
    <div class="text-gray-500 text-sm italic p-6 text-center border border-gray-200 rounded-lg bg-gray-50/50">
      No changes recorded.
    </div>
  {:else}
    {#each diffs as diff (diff.file)}
      <div class="border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm transition-all duration-200 hover:shadow-md">
        <button 
          class="w-full bg-gray-50/80 backdrop-blur-sm px-4 py-2.5 border-b border-gray-200 flex justify-between items-center hover:bg-gray-100 transition-colors text-left group"
          on:click={() => toggle(diff.file)}
        >
          <div class="flex items-center gap-2 overflow-hidden">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 text-gray-400 group-hover:text-gray-600 transition-colors flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span class="font-medium text-sm text-gray-700 font-mono truncate" title={diff.file}>{diff.file}</span>
          </div>
          <span class="text-gray-400 text-xs group-hover:text-gray-600 transition-colors flex-shrink-0 ml-2">
            {#if expanded[diff.file]}
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 15l7-7 7 7" />
              </svg>
            {:else}
              <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
              </svg>
            {/if}
          </span>
        </button>

        {#if expanded[diff.file]}
          <div class="overflow-x-auto bg-white">
            <div class="min-w-full font-mono text-xs leading-5 py-1">
              {#each computeDiff(diff.before, diff.after) as line}
                <div class="flex group/line hover:bg-gray-50">
                  {#if line.type === 'added'}
                    <div class="w-8 text-center text-green-600 select-none bg-green-50 border-r border-green-100 flex items-center justify-center text-[10px] font-bold">+</div>
                    <div class="flex-1 px-3 bg-green-100 text-green-900 whitespace-pre break-all">{line.content || ' '}</div>
                  {:else if line.type === 'removed'}
                    <div class="w-8 text-center text-red-600 select-none bg-red-50 border-r border-red-100 flex items-center justify-center text-[10px] font-bold">-</div>
                    <div class="flex-1 px-3 bg-red-100 text-red-900 whitespace-pre break-all">{line.content || ' '}</div>
                  {:else}
                    <div class="w-8 text-center text-gray-300 select-none border-r border-gray-100 bg-gray-50/30"> </div>
                    <div class="flex-1 px-3 text-gray-600 whitespace-pre break-all">{line.content || ' '}</div>
                  {/if}
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    {/each}
  {/if}
</div>
