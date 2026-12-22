export function reviewDraft(text, sources, chapter, empirical = true) {
  const warnings = [];
  const evidence = JSON.stringify(sources || []).toLowerCase();
  const prose = String(text || "").replace(/\x60{3}[\s\S]*?\x60{3}/g,"");
  const seen = new Set();
  for (const paragraph of prose.split(/\n\s*\n/)) {
    const key = paragraph.toLowerCase().replace(/\s+/g," ").trim();
    if (key.length < 120) continue;
    if (seen.has(key)) {
      warnings.push("A long paragraph appears more than once. Review repeated text.");
      break;
    }
    seen.add(key);
  }
  const identifiers = prose.match(/\b10\.\d{4,9}\/[-._;()/:a-z0-9]+|https?:\/\/[^\s<>]+/gi) || [];
  const unknown = identifiers.map(s => s.replace(/[),.;]+$/,"").replace(/^https?:\/\/(dx\.)?doi\.org\//i,""))
    .filter(s => !evidence.includes(s.toLowerCase()));
  if (unknown.length) warnings.push("Check links or DOIs missing from the supplied sources: " + [...new Set(unknown)].slice(0,3).join(", "));
  const citations = prose.matchAll(/\b([A-Z][a-zA-Z'-]{2,})(?: et al\.)?(?:,\s*|\s+\()((?:19|20)\d\d)\b/g);
  const unconfirmed = new Set();
  for (const [,author,year] of citations) {
    if (!evidence.includes(author.toLowerCase()) || !evidence.includes(year)) unconfirmed.add(author + " " + year);
  }
  if (unconfirmed.size) warnings.push("Match these citations to original sources: " + [...unconfirmed].slice(0,4).join(", "));
  if (empirical && Number(chapter) >= 4) {
    const figures = prose.match(/\b\d+(?:\.\d+)?%|\b\d+\s+(?:participants|respondents|students)\b/gi) || [];
    const unmatched = figures.filter(f => !evidence.includes(f.toLowerCase()));
    if (unmatched.length) warnings.push("Verify these figures against your data: " + [...new Set(unmatched)].slice(0,5).join(", "));
  }
  return warnings;
}
