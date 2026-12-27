export function shortenSourcesCombined(sources, maxCombinedChars = 300000) {
  const total = sources.reduce((sum, s) => sum + s.content.length, 0);
  if (total <= maxCombinedChars) return sources;

  const items = sources.map((s, idx) => ({ idx, name: s.name, content: s.content, len: s.content.length }));
  items.sort((a, b) => a.len - b.len);

  let remainingBudget = maxCombinedChars;
  for (let i = 0; i < items.length; i++) {
    const remainingCount = items.length - i;
    const share = Math.floor(remainingBudget / remainingCount);
    if (items[i].len > share) {
      const sliced = items[i].content.slice(0, share);
      const lastNewline = sliced.lastIndexOf("\n");
      items[i].content = (lastNewline > share * 0.9 ? sliced.slice(0, lastNewline) : sliced).trim();
      items[i].len = items[i].content.length;
    }
    remainingBudget -= items[i].len;
  }

  items.sort((a, b) => a.idx - b.idx);
  return items.map(({ name, content }) => ({ name, content }));
}


/** Keep the opening metadata and rank passages within each document's fair share. */
export function chapterSources(sources, chapter, title) {
  const query = [chapter.title, ...(Array.isArray(chapter.sections) ? chapter.sections : []), title];
  const words = text => String(text).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [];
  const terms = new Set(words(query.join(" ")).slice(0, 150));
  const allocated = shortenSourcesCombined(sources, 80000);
  return allocated.map((item, i) => {
    const full = sources[i].content;
    const limit = item.content.length;
    if (!terms.size || full.length <= limit || limit < 4000) return item;
    const passages = [];
    for (let start = 0; start < full.length; start += 1800) {
      const text = full.slice(start, start + 1800);
      const hits = new Set(words(text).filter(word => terms.has(word)));
      passages.push({ start, text, score: start === 0 ? Infinity : hits.size });
    }
    const selected = passages.sort((a,b) => b.score - a.score)
      .slice(0, Math.floor(limit / 1810)).sort((a,b) => a.start - b.start);
    const content = selected.map((p,j) =>
      (j && selected[j-1].start + 1800 !== p.start ? "\n[…]\n" : "") + p.text
    ).join("");
    return { ...item, content };
  });
}
