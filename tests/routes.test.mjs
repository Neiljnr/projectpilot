import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {registerHooks} from "node:module";
import {PGlite} from "@electric-sql/pglite";
import {Document, Paragraph, Packer} from "docx";

// Only replace services for these imports in the isolated Node test process.
const fake = {
  gemini: "export const GEMINI_TEXT_MODEL='test',executeWithKeyRotation=fn=>fn({interactions:{create:globalThis.services.generate}});",
  measure: "export const measure = (_,fn)=>fn, observeFeature=()=>{}, recordMetric=()=>{};",
  database: "export const getDatabase=()=>globalThis.services.sql;",
  activity: "export const recordAiRequest=async()=>{}, recordProjectActivity=async()=>{}, recordCurrentAccountActivity=async()=>{};",
  admin: "export const hasAdminConfiguration=()=>true,isAdminUser=()=>false,isAdminEmailAuthorized=async()=>false;",
  "auth/server": "export const getSignedInUser=async()=>({userId:globalThis.services.id}), activeUser=()=>null, getAuth=()=>globalThis.services.auth;"
};
const hooks=registerHooks({
  resolve(specifier,ctx,next){
    const module=specifier.split("/lib/")[1];
    if(Object.hasOwn(fake,module) && ctx.parentURL?.includes("/src/app/")) {
      return {shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(fake[module])};
    }
    if (["document-budget","word-count","diagram-utils","clean-draft","methodology"].includes(module)) return next(specifier+".js",ctx);
    return next(specifier,ctx);
  }
});
const projects=await import("../src/app/api/projects/route.js");
const documents=await import("../src/app/api/project-documents/route.js");
const auth=await import("../src/app/actions/auth.js");
const search=await import("../src/app/api/find-sources/route.js");
const chapters=await import("../src/app/api/generate-chapter/route.js");
hooks.deregister();
globalThis.services={id:"one"};

test("student reset dispatch, administrator restriction and password confirmation",async()=>{
  const sent=[];
  services.auth={requestPasswordReset:async body=>{sent.push(body);return {};},
    resetPassword:async body=>{sent.push(body);return {};}};
  const form=new FormData();
  form.set("email","student@example.test");
  await auth.requestAdminPasswordReset(form);
  assert.equal(sent.length,0);
  assert.ok((await auth.requestStudentPasswordReset(form)).success);
  assert.equal(new URL(sent[0].redirectTo).pathname,"/reset-password");
  form.set("token","test-token");
  form.set("password","test-password");
  assert.ok((await auth.resetAdminPassword(form)).error);
  form.set("confirmPassword","test-password");
  assert.ok((await auth.resetAdminPassword(form)).success);
  assert.equal(sent[1].token,"test-token");
});

test("project APIs isolate owners, revisions and completion updates",async t=>{
  const db=new PGlite();
  t.after(()=>db.close());
  await db.exec(readFileSync("migrations/0001-projectpilot-projects.sql","utf8"));
  services.sql=async (parts,...params)=>(await db.query(parts.reduce((s,part,i)=>s+(i?"$"+i:"")+part,""),params)).rows;
  const send=(method,body)=>projects[method](new Request("http://localhost/api/projects?id=shared",{method,body:JSON.stringify(body)}));
  const draft={owner:"one",project:{id:"shared",title:"First"}};
  const save=await send("PUT",draft);
  assert.equal(save.status,200);
  const {revision}=await save.json();
  assert.equal((await send("PUT",draft)).status,409);
  assert.equal((await send("PUT",{...draft,revision})).status,200);
  services.id="two";
  assert.equal((await send("GET")).status,404);
  assert.equal((await send("PATCH",{projectId:"shared",completed:true})).status,404);
  assert.equal((await send("PUT",draft)).status,409);
  assert.equal((await send("PUT",{owner:"two",project:{id:"shared",title:"Second"}})).status,200);
  const list=await projects.GET(new Request("http://localhost/api/projects?include=latest"));
  const body=await list.json();
  assert.equal(body.projects.length,1);
  assert.equal(body.latest.project.title,"Second");
  services.id="one";
  assert.equal((await (await send("GET")).json()).project.title,"First");
});

test("document route accepts readable Word files and rejects invalid uploads",async()=>{
  const upload=(name,content)=>{
    const form=new FormData();
    form.set("document",new File([content],name));
    form.set("mode","extract");
    form.set("role","source");
    return documents.POST(new Request("http://localhost/api/project-documents",{method:"POST",body:form}));
  };
  const word=await Packer.toBuffer(new Document({sections:[{children:[new Paragraph("Sample reading")]}]}));
  assert.equal((await (await upload("source.docx",word)).json()).content,"Sample reading");
  assert.equal((await upload("source.exe","unknown")).status,400);
  assert.equal((await upload("empty.txt","")).status,400);
  assert.equal((await upload("oversize.md",new Uint8Array(4194305))).status,413);
});

test("preserve every source when one document consumes most of the budget",async()=>{
  const {shortenSourcesCombined}=await import("../src/lib/document-budget.js");
  const docs=["a".repeat(200),"bc","xyz"].map((content,i)=>({name:String(i),content}));
  assert.deepEqual(shortenSourcesCombined(docs,10).map(d=>d.content),["aaaaa","bc","xyz"]);
});

test("OpenAlex retries transient errors and Crossref requires explicit selection",async t=>{
  const urls=[];
  t.mock.method(globalThis,"fetch",async url=>{
    urls.push(url.hostname);
    if(urls.length===1) return new Response(null,{status:503});
    if(url.hostname==="api.crossref.org") return Response.json({message:{items:[{DOI:"10.1/example",title:["Paper"]}]}});
    return Response.json({results:[{title:"Reading",doi:"https://doi.org/10.1/example"}]});
  });
  const request=suffix=>search.GET(new Request("http://localhost/api/find-sources?q=education"+suffix));
  assert.equal((await (await request("")).json()).results[0].doi,"10.1/example");
  assert.equal((await (await request("&index=crossref")).json()).results[0].title,"Paper");
  assert.deepEqual(urls,["api.openalex.org","api.openalex.org","api.crossref.org"]);
});

test("short generated chapters get one expansion with evidence and a recoverable draft on failure",async()=>{
  const request=()=>chapters.POST(new Request("http://localhost/api/generate-chapter",{method:"POST",body:JSON.stringify({
    consent:true,project:{title:"Teaching"},chapter:{number:1,title:"Introduction"},guideline:"Outline",
    sources:[{name:"study",content:"Research evidence"}]
  })}));
  for(const recover of [true,false]){
    const calls=[];
    services.generate=async ({input})=>{
      calls.push(JSON.parse(input));
      return {output_text:JSON.stringify({content:calls.length===2 && recover?"evidence ".repeat(600):"Short draft",visuals:[]})};
    };
    const response=await request();
    const data=await response.json();
    assert.equal(response.status,recover?200:422,data.error);
    assert.equal(calls.length,2);
    assert.equal(calls[1].existingDraft,"Short draft");
    assert.equal(calls[1].projectSources[0].content,"Research evidence");
    if(!recover) assert.equal(data.partialDraft,"Short draft");
  }
});

test("PDF extraction reads text and excludes artificial page numbers",async()=>{
  for(const text of ["Sample reading",""]){
    const stream="BT /F1 12 Tf 50 50 Td ("+text+") Tj ET";
    const parts=["<< /Type /Catalog /Pages 2 0 R >>","<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Length "+stream.length+" >>\nstream\n"+stream+"\nendstream"];
    let pdf="%PDF-1.4\n",xref="xref\n0 6\n0000000000 65535 f \n";
    parts.forEach((part,i)=>{
      xref+=String(pdf.length).padStart(10,"0")+" 00000 n \n";
      pdf+=(i+1)+" 0 obj\n"+part+"\nendobj\n";
    });
    pdf+=xref+"trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n"+pdf.length+"\n%%EOF";
    const form=new FormData();
    form.set("mode","extract");form.set("role","source");form.set("document",new File([pdf],"reading.pdf"));
    const response=await documents.POST(new Request("http://localhost/",{method:"POST",body:form}));
    const data=await response.json();
    assert.equal(response.status,text?200:400,data.error);
    if(text) assert.equal(data.content,text);
  }
});

test("chapter retrieval includes late evidence and preserves source identity",async()=>{
  const {chapterSources}=await import("../src/lib/document-budget.js");
  const source={name:"study",content:"Author 2024 "+"intro ".repeat(18000)+"Sampling strategy and survey population"};
  const result=chapterSources([source],{title:"Sampling strategy"},"Survey");
  assert.equal(result[0].name,"study");
  assert.match(result[0].content,/^Author 2024/);
  assert.match(result[0].content,/survey population/);
  assert.ok(result[0].content.length<=80000);
});
