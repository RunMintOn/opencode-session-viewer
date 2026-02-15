export function computeDiff(text1, text2) {
  if (text1 === text2) {
    if (!text1) return [];
    return text1.split('\n').map(line => ({ type: 'same', content: line }));
  }
  const lines1 = text1 ? text1.split('\n') : [];
  const lines2 = text2 ? text2.split('\n') : [];
  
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
