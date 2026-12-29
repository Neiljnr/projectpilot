"use client";

import { useState } from "react";
import { calculateSamplingPlan, DEFAULT_SAMPLING_PLAN } from "../../lib/methodology";

const methods = {
  survey: ["Cross-sectional survey", "Define a sampling frame, choose a sampling method and pilot a questionnaire.", "Summarise responses with frequencies and percentages. Explain missing responses and avoid causal claims."],
  interview: ["Qualitative interviews", "Define participant criteria, recruit purposively and pilot open-ended interview questions.", "Code transcripts, compare recurring themes and document conflicting accounts."],
  records: ["Retrospective record review", "Obtain permission, define a time period and list inclusion criteria for the records.", "Check missing values, tabulate trends and explain changes in record keeping."]
};

function Field({label, name, ...props}) {
  return <label>{label}<input className="form-input" name={name} required maxLength={300} {...props}/></label>;
}

export default function Tool({slug}) {
  const [result,setResult]=useState(null);
  const [status,setStatus]=useState("");
  const [copy,setCopy]=useState("");
  const apa=slug==="apa-reference-generator";
  const sample=slug==="sample-size-calculator";
  const proposal=slug==="project-proposal-generator";
  if(slug==="project-topic-generator") return <div className="guide-actions"><a className="btn btn-primary" href="/?topics=1">Generate 3 topic ideas</a><p>Sign up or sign in. No uploads required.</p></div>;
  if(slug==="final-year-project-writing") return <div className="guide-actions"><a className="info-link" href="/project-proposal-generator">Build a proposal outline →</a></div>;

  function submit(event) {
    event.preventDefault();
    const f=Object.fromEntries([...new FormData(event.currentTarget)].map(([k,v])=>[k,v.trim()]));
    if(Object.values(f).some(v=>!v)) return setStatus("Complete all fields before continuing.");
    if(sample) {
      const plan=calculateSamplingPlan({...DEFAULT_SAMPLING_PLAN,...f});
      if(!plan) return setStatus("Check the population, margin and response rate.");
      setResult(<strong>Sample size · {plan.sampleSize} participants. Plan for {plan.requiredInvitations} invitations.{plan.requiredInvitations>plan.population?" Your population may be too small at this response rate.":""}</strong>);
    } else if(apa) {
      const doi=f.doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i,"").replace(/^doi:\s*/i,"");
      if(!/^10\.\d{4,9}\/\S+$/i.test(doi)) return setStatus("Enter a DOI such as 10.1234/example. A DOI link works too.");
      setResult(<>{f.author.replace(/\.$/,"")}. ({f.year}). {f.article.replace(/\.$/,"")}. <em>{f.journal}, {f.volume}</em>({f.issue}), {f.pages.replace(/\s*-\s*/,"–")}. https://doi.org/{doi}</>);
    } else {
      const [design,collection,analysis]=methods[f.method];
      const method="Suggested design · "+design+"\nStudy group or records · "+f.group+"\n"+collection+"\n"+analysis+"\nConfirm ethics approval, access, consent and data protection requirements before collecting data.";
      setResult(<>{f.title+"\n\n"+(proposal?"1. Introduction\nExplain why this problem matters for "+f.group+". Support the problem statement with evidence.\nResearch question · "+f.question+"\nWrite one measurable objective for the question.\n\n2. Literature review\nCompare studies on "+f.title+". Identify disagreements and what is unknown about "+f.group+".\n\n3. Methodology\n":"Research question · "+f.question+"\n\n")+method+(proposal?"\n\nReferences\nList only verified sources cited in this proposal.":"")}</>);
    }
  }

  return <form className="public-tool" onSubmit={submit} onChange={()=>{setResult(null);setStatus("");setCopy("");}}>
    {sample ? <>
      <label>Formula<select className="form-select" name="method"><option value="yamane">Yamane</option><option value="cochran">Cochran · 95% confidence, 50% proportion</option></select></label>
      <Field label="Population" name="population" type="number" min="2" placeholder="1000"/>
      <Field label="Margin of error (%)" name="marginError" type="number" min="1" max="20" step="0.1" defaultValue="5"/>
      <Field label="Expected response (%)" name="responseRate" type="number" min="1" max="100" defaultValue="100"/>
    </> : apa ? <>
      <p>For a single-author journal article with volume, issue, pages and DOI. Use sentence case for the article title.</p>
      <Field name="author" label="Author" placeholder="Okafor, A. B."/>
      <Field name="year" label="Publication year" type="number" min="1000" max="9999"/>
      <Field name="article" label="Article title"/>
      <Field name="journal" label="Journal name"/>
      <Field name="volume" label="Volume"/>
      <Field name="issue" label="Issue"/>
      <Field name="pages" label="Page range" placeholder="45–62"/>
      <Field name="doi" label="DOI or DOI link"/>
    </> : <>
      <p>Build a planning template from your answers. Review your chosen method with your supervisor.</p>
      <Field name="title" label="Research topic" placeholder="Use of recorded lectures before exams"/>
      <Field name="question" label="Research question" placeholder="How often do students replay lectures?"/>
      <Field name="group" label="Study group or records" placeholder="First-year students in my department"/>
      <label>Available evidence<select name="method" className="form-select"><option value="survey">Questionnaires</option><option value="interview">Interviews</option><option value="records">Existing records</option></select></label>
    </>}
    <button className="btn btn-primary" type="submit">{sample?"Calculate sample size":apa?"Generate reference":proposal?"Generate proposal outline":"Build methodology plan"}</button>
    {status && <p role="alert">{status}</p>}
    {result && <div className="tool-result"><div role="status">{result}</div>
      <button type="button" className="btn btn-secondary btn-sm" onClick={async e=>{
        const text=e.currentTarget.previousElementSibling.innerText;
        try {await navigator.clipboard.writeText(text);setCopy("Copied");}
        catch {setCopy("Select the result and copy it manually.");}
      }}>{copy||"Copy text"}</button>
      {apa && <p>Plain text copies lose italics. Italicise the journal and volume in your document and check the DOI against the publication.</p>}
    </div>}
  </form>;
}
