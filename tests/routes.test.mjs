import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {registerHooks} from "node:module";
import {PGlite} from "@electric-sql/pglite";
import {Document, Paragraph, Packer} from "docx";

// Only replace services for these imports in the isolated Node test process.
const fake = {
  measure: "export const measure = (_,fn)=>fn, recordMetric=()=>{};",
  database: "export const getDatabase=()=>globalThis.services.sql;",
  activity: "export const recordProjectActivity=async()=>{}, recordCurrentAccountActivity=async()=>{};",
  admin: "export const hasAdminConfiguration=()=>true,isAdminUser=()=>false,isAdminEmailAuthorized=async()=>false;",
  "auth/server": "export const getSignedInUser=async()=>({userId:globalThis.services.id}), activeUser=()=>null, getAuth=()=>globalThis.services.auth;"
};
const hooks=registerHooks({
  resolve(specifier,ctx,next){
    const module=specifier.split("/lib/")[1];
    if(Object.hasOwn(fake,module) && ctx.parentURL?.includes("/src/app/")) {
      return {shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(fake[module])};
    }
    return next(specifier,ctx);
  }
});
const projects=await import("../src/app/api/projects/route.js");
const documents=await import("../src/app/api/project-documents/route.js");
const auth=await import("../src/app/actions/auth.js");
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
