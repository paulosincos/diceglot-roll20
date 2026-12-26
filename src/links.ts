/** The `[[...]]` of a text: where each one is closed. */

/** For each `[` of `s`, the offset of the `]` that balances it, counting single brackets; -1 for it when there is none, and for any other character. One pass. */
export function bracketMatches(s: string): Int32Array {
  const match = new Int32Array(s.length).fill(-1);
  const open: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '[') open.push(i);
    else if (s[i] === ']') {
      const from = open.pop();
      if (from !== undefined) match[from] = i;
    }
  }
  return match;
}

/**
 * Where the `[[` at `i` is closed: the offset just past its `]]`, or null. The brackets are counted until they
 * balance, so `[[a>[[1]] ]]` and `[[1d6[fire]]]` close at the end, and `[[fogo] 1d6` never closes.
 * `match` is `bracketMatches(s)`, for a text that is asked about many times.
 */
export function linkEnd(s: string, i: number, match: Int32Array = bracketMatches(s)): number | null {
  if (s[i] !== '[' || s[i + 1] !== '[') return null;
  const close = match[i];
  return close > i + 1 && s[close - 1] === ']' ? close + 1 : null;
}
