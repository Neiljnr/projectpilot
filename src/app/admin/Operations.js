import {useEffect,useState} from "react";
import {metrics,describeStatus,exportData} from "../../lib/operations.mjs";
import styles from "./admin.module.css";

export default function Operations({data,reload}){
  const [days,setDays]=useState(30),[ops,setOps]=useState(null),[message,setMessage]=useState("");
  const [busy,setBusy]=useState(false),[filter,setFilter]=useState("all"),[notes,setNotes]=useState("");
  useEffect(()=>{
    let current=true;
    setOps(null);
    fetch("/api/admin/controls?days="+days,{cache:"no-store",signal:AbortSignal.timeout(20000)})
      .then(async r=>{const body=await r.json(); if(!r.ok) throw Error(body.error); if(current)setOps(body);})
      .catch(()=>{if(current)setMessage("Could not load operations. Check connectivity and migration 0007, then refresh.");});
    return ()=>{current=false;};
  },[data,days]);
  async function save(payload){
    setBusy(true);
    try{
      const r=await fetch("/api/admin/controls",{method:"POST",headers:{"Content-Type":"application/json","x-projectpilot":"controls"},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
      const result=await r.json();
      if(!r.ok)throw Error(result.error);
      setMessage("Changes saved.");
      await reload();
    }catch(error){setMessage(error.message);}
    finally{setBusy(false);}
  }
  if(!ops || ops.days!==days)return <p role="status">{message||"Loading student activity…"}</p>;
  const {accounts,students,rows,stages,budget,spend}=metrics(data,ops);
  const count=k=>accounts.filter(u=>u.kind===k).length;
  const incomplete=data.warnings.length>0;
  function download(excel){
    const output=exportData([["ProjectPilot","Management update"],...rows,["Notes",notes]],excel);
    const a=document.createElement("a");
    a.href=URL.createObjectURL(new Blob([output],{type:excel?"application/xml":"text/csv"}));
    a.download="ProjectPilot-"+days+"days."+(excel?"xml":"csv");a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  return <div className={styles.operations}>
    <section id="analytics">
      {ops.errors.some(e=>e.status>=500)&&<p role="alert"><a href="#health">Server failures recorded in the last {days} days · Review alerts ↓</a></p>}
      <h2>Student activity</h2>
      <p>{students.length} verified students · {count("existing")} unclassified legacy accounts · {count("internal")} internal · {count("admin")} admin · {accounts.filter(u=>u.suspended).length} suspended</p>
      <p>Only approved beta and regular student accounts in good standing count here. Actions can occur in any order. Saved text includes imports.</p>
      {incomplete ? <strong>Some data is unavailable. Refresh before reporting.</strong> : stages.map(([name,n])=><div className={styles.funnel} key={name}><span>{name}</span><progress max={students.length||1} value={n}/><strong>{n}</strong></div>)}
    </section>
    <section id="cohort">
      <h2>Beta access</h2>
      <p>{count("beta")} of {ops.config.capacity} seats assigned · {Math.max(0,ops.config.capacity-count("beta"))} available · {count("waiting")} waiting · {count("expired")} expired</p>
      <p>New accounts wait for approval. Existing accounts retain access. Assign “waiting” to withdraw AI access without deleting projects. Regular students and internal testers are outside the beta quota.</p>
      <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);save({action:"settings",capacity:Number(f.get("capacity")),paused:f.has("paused"),budget:Number(f.get("budget")),hosting:Number(f.get("hosting"))});}}>
        <label>Seats<input name="capacity" type="number" required min="1" max="10000" defaultValue={ops.config.capacity}/></label>
        <label>Monthly AI limit ($)<input name="budget" type="number" min="0" step=".01" defaultValue={ops.config.budget||0}/></label>
        <label>Hosting + database ($)<input name="hosting" type="number" min="0" step=".01" defaultValue={ops.config.hosting}/></label>
        <label><input type="checkbox" name="paused" defaultChecked={ops.config.paused}/> Pause registration</label>
        <button disabled={busy}>Save settings</button>
      </form>
      <p>Zero uses the server budget if configured. The limit stops new generation requests once recorded estimates reach it. Unpriced calls and requests in flight can exceed it.</p>
      {message && <p role="status">{message}</p>}
      <label>Show accounts <select value={filter} onChange={e=>setFilter(e.target.value)}>{["all","waiting","beta","student","internal","existing","expired"].map(k=><option key={k}>{k}</option>)}</select></label>
      {accounts.filter(u=>!u.protected&&(filter==="all"||filter===u.kind)).map(u=>{
        const log=ops.events.filter(e=>e.id===u.userId);
        const latest=log.filter(e=>e.status>=400).sort((a,b)=>Date.parse(b.latest)-Date.parse(a.latest))[0];
        return <details key={u.userId}><summary>{u.email} · {u.kind}{u.suspended?" · suspended":""}</summary>
          <p>{log.reduce((n,e)=>n+e.n,0)} measured requests in {days} days. {latest?latest.feature+" · "+describeStatus(latest.status)+" · "+new Date(latest.latest).toLocaleString():"No recorded errors in this period."}</p>
          <form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);save({action:"member",id:u.userId,category:f.get("kind"),expiry:f.get("expiry")?f.get("expiry")+"T23:59:59+01:00":null});}}>
            <select aria-label="Account category" required name="kind" defaultValue={["existing","expired"].includes(u.kind)?"":u.kind}><option value="" disabled>Choose access</option>{["beta","student","internal","waiting"].map(k=><option key={k}>{k}</option>)}</select>
            <label>Beta expiry (optional)<input name="expiry" type="date" defaultValue={u.expires?.slice(0,10)}/></label>
            <button disabled={busy}>Update access</button>
          </form>
        </details>})}
    </section>
    <section id="reports" className={styles.report}>
      <h2>ProjectPilot · Management report</h2>
      <label>Activity period <select value={days} onChange={e=>setDays(Number(e.target.value))}>{[1,7,30,90].map(d=><option key={d} value={d}>{d} days</option>)}</select></label>
      <p>Period applies to recorded AI outcomes, daily costs and errors. Account activity is measured from tracking rollout. A successful response does not confirm acceptance. Costs are estimates.</p>
      {budget>0 && spend>=budget*.8 && <strong role="alert">Budget alert · {Math.floor(100*spend/budget)}% used</strong>}
      {!budget && <strong>No monthly AI limit configured</strong>}
      {incomplete?<p>Report paused until missing sections load.</p>:<>
        {rows.map(([key,value])=><div className={styles.line} key={key}><span>{key}</span><strong>{value}</strong></div>)}
        <textarea placeholder="Progress, challenges and next steps" aria-label="Report notes" value={notes} onChange={e=>setNotes(e.target.value)}/>
        <p className={styles.printNotes}>{notes}</p>
        <button onClick={()=>download(false)}>CSV</button><button onClick={()=>download(true)}>Excel XML</button><button onClick={()=>window.print()}>Print / Save PDF</button>
      </>}
    </section>
    <section id="health"><h2>Service alerts · {days} days</h2>
      <p>All accounts. Times show the most recent affected hour. Refresh to check whether failures recur.</p>
      {!ops.errors.length && <p>No recorded errors.</p>}
      {ops.errors.map(e=><div className={styles.line} key={e.feature+e.status}><span>{e.feature} · {e.status} · {describeStatus(e.status)}<br/>{new Date(e.latest).toLocaleString()}</span><strong>{e.n}×</strong></div>)}
    </section>
  </div>;
}