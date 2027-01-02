export function describeStatus(code){
  return ({400:"Check form input or document format",401:"Sign-in required or session expired",403:"Permission or beta approval required",409:"Conflicting save",413:"Upload too large",422:"Draft below minimum length",429:"Rate, quota or budget limit",500:"Server error",502:"Provider unavailable or response unusable",503:"Service unavailable",504:"Request timed out"})[code]||"Review request status";
}
export function metrics(data,ops,now=Date.now()){
  const map=new Map(ops.members.map(m=>[m.id,m]));
  const accounts=data.users.map(u=>{
    const m=map.get(u.userId);
    const kind=u.protected?"admin":m?.expires && Date.parse(m.expires)<=now?"expired":m?.category||"unclassified";
    return {...u,kind,expires:m?.expires};
  });
  const students=accounts.filter(u=>!u.suspended&&["student","beta"].includes(u.kind));
  const ids=new Set(students.map(u=>u.userId));
  const log=ops.events.filter(e=>ids.has(e.id));
  const requests=log.filter(e=>e.feature.startsWith("generate-"));
  const sum=(list,key)=>list.reduce((n,e)=>n+Number(e[key]),0);
  const success=requests.filter(e=>e.status>=200&&e.status<300);
  const failed=requests.filter(e=>e.status>=400);
  const count=key=>students.filter(u=>u.progress?.[key]).length;
  const stages=[["Verified students",students.length],["Topic requests",count("topic")],["Saved a topic plan",count("selected")],["Created a project",count("create")],["Added sources",count("sources")],["Saved after AI drafting",count("retained")],...[1,2,3,4,5].map(n=>["Saved Chapter "+n,count("chapter"+n)]),["Prepared an export",students.filter(u=>u.progress?.word||u.progress?.pdf).length],["Marked complete",count("complete")]];
  const budget=Number(ops.config.budget||ops.defaultBudget);
  const spend=Number(ops.usage.spend);
  const day=new Date(now);
  const projection=spend*new Date(Date.UTC(day.getUTCFullYear(),day.getUTCMonth()+1,0)).getUTCDate()/day.getUTCDate();
  const completed=students.flatMap(u=>u.projects).filter(p=>p.completedAt).length;
  const cost=sum(students,"estimatedCostUsd");
  const chapter=requests.filter(e=>e.feature==="generate-chapter POST");
  const rows=[
    ["Report generated",data.asOf],["Period starts",ops.from],["All registered accounts",accounts.length],
    ["Active verified students (30 days)",students.filter(u=>u.active30).length],
    ["Verified student projects",students.flatMap(u=>u.projects).length],
    ["Verified student AI attempts in period",sum(requests,"n")],["Successful API responses",sum(success,"n")],
    ["Unsuccessful responses",sum(failed,"n")],["Additional provider attempts",sum(requests,"retries")],
    ["Recorded cost on unsuccessful requests USD",sum(failed,"cost").toFixed(4)],
    ["AI cost per verified student USD (all time)",students.length?(cost/students.length).toFixed(4):"No students"],
    ["AI spend per completed project USD (all cohort costs)",completed?(cost/completed).toFixed(4):"None complete"],
    ["AI cost per chapter request USD (period)",chapter.length?(sum(chapter,"cost")/sum(chapter,"n")).toFixed(4):"No requests"],
    ["Platform AI month to date USD",spend.toFixed(4)],["Unpriced calls this month",ops.usage.unknown],
    ["Monthly budget remaining USD",budget?(budget-spend).toFixed(4):"No limit"],
    ["Projected month AI cost USD at current pace",projection.toFixed(4)],
    ["Monthly hosting and database estimate USD",ops.config.hosting],
    ...stages.map(([name,n])=>["All time · "+name,n]),
    ...ops.daily.map(d=>["Platform AI USD · "+d.day,d.cost]),
    ...ops.errors.map(e=>[e.feature+" / HTTP "+e.status,e.n])];
  return {accounts,students,rows,stages,budget,spend};
}
export function exportData(rows,excel){
  const escape=x=>String(x).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  if(excel) return '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="ProjectPilot"><Table><Column ss:Width="350"/><Column ss:Width="210"/>'+rows.map(r=>"<Row>"+r.map(c=>'<Cell><Data ss:Type="String">'+escape(c)+'</Data></Cell>').join("")+"</Row>").join("")+"</Table></Worksheet></Workbook>";
  return rows.map(r=>r.map(c=>'"'+String(c).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(",")).join("\r\n");
}