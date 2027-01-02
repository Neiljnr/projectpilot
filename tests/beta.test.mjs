import { test } from "node:test";
import assert from "node:assert/strict";
import { parseFeedback, tasks } from "../src/lib/beta.mjs";

function feedback() {
  const form = new FormData();
  for (const [key,value] of Object.entries({
    message:"Unexpected delay", rating:"4", feature:"Performance", view:"studio"
  })) form.set(key,value);
  return form;
}

test("feedback excludes hidden and unrelated fields and bounds text", () => {
  const form = feedback();
  form.set("password","private");
  form.set("project","private");
  form.set("message", "x".repeat(3000));
  const report = parseFeedback(form);
  assert.equal(report.rating,4);
  assert.ok(!JSON.stringify(report).includes("private"));
  assert.equal(report.details.message.length,2000);
});

test("feedback rejects invalid ratings, categories, screens and blank text", () => {
  for (const [key,value] of [["rating","6"],["rating","0"],["rating","2.2"],["feature","other"],["message","  "],["view","secret"]]) {
    const form = feedback();
    form.set(key,value);
    assert.equal(parseFeedback(form),null);
  }
});

test("checklist covers all five chapters and file export", () => {
  assert.equal(Object.keys(tasks).length,16);
  for (const key of ["chapter1","chapter2","chapter3","chapter4","chapter5","word","pdf"]) assert.ok(tasks[key]);
});

test("progress ignores manual ratings, isolates accounts and counts each feature once", async()=>{
  const {PGlite}=await import("@electric-sql/pglite");
  const {progressRows,totals}=await import("../src/lib/progress.mjs");
  const db=new PGlite();
  try {
    await db.exec(`
      CREATE SCHEMA neon_auth;
      CREATE TABLE neon_auth."user"(id text);
      INSERT INTO neon_auth."user" VALUES ('a'),('b');
      CREATE TABLE projectpilot_activity(user_id text,event_type text,operation text);
      INSERT INTO projectpilot_activity VALUES ('a','ai_request','topic_suggestions'),('a','ai_request','topic_suggestions');
      CREATE TABLE projectpilot_checklist(user_id text,tasks jsonb);
      INSERT INTO projectpilot_checklist VALUES ('a','{"pdf":"Passed","word":"observed"}');
      CREATE TABLE projectpilot_projects(user_id text,project jsonb,completed_at timestamp);
      INSERT INTO projectpilot_projects VALUES ('a','{"chapters":{"1":{"content":"text"}},"projectContext":{"sources":[{"content":"reading"}]}}',null);
    `);
    const sql={query:async(q,p)=>(await db.query(q,p)).rows};
    const rows=await progressRows(sql,"a");
    assert.equal(rows.length,1);
    assert.deepEqual(rows[0].progress,{register:true,topic:true,create:true,sources:true,chapter1:true,word:true});
    assert.deepEqual((await progressRows(sql,"b"))[0].progress,{register:true});
    const counts=totals(await progressRows(sql));
    assert.equal(counts.find(c=>c.task==="topic").used,1);
    assert.equal(counts.find(c=>c.task==="register").used,2);
  } finally { await db.close(); }
});

test("beta seat limit, expiry and deletion preserve the cohort",async()=>{
 const {PGlite}=await import("@electric-sql/pglite");
 const {readFileSync}=await import("node:fs");
 const db=new PGlite();
 try{
  await db.exec('CREATE SCHEMA neon_auth;CREATE TABLE neon_auth."user"(id uuid PRIMARY KEY);INSERT INTO neon_auth."user" VALUES (gen_random_uuid()),(gen_random_uuid());');
  const migration=readFileSync("migrations/0007-operations.sql","utf8");
  await db.exec(migration);
  await db.exec(migration);
  await db.exec("UPDATE projectpilot_controls SET capacity=1");
  const [a,b]=(await db.query('SELECT id FROM neon_auth."user"')).rows;
  const set=async(user,role)=>(await db.query("SELECT projectpilot_assign($1,$2,NULL) AS result",[user.id,role])).rows[0].result;
  assert.equal(await set(a,"beta"),"beta");
  assert.equal(await set(b,"beta"),"full");
  await db.exec("UPDATE projectpilot_members SET expires=now()-interval '1 day'");
  assert.equal(await set(b,"beta"),"beta");
  assert.equal(await set(a,"internal"),"internal");
  await db.query('DELETE FROM neon_auth."user" WHERE id=$1',[b.id]);
  assert.equal(await set(a,"beta"),"beta");
 }finally{await db.close();}
});
test("reports separate recorded calls from outcomes and exclude staff",async()=>{
 const {metrics,exportData}=await import("../src/lib/operations.mjs");
 const data={users:["a","b","c"].map(userId=>({userId,projects:[],protected:userId==="a"}))};
 const ops={members:[{id:"b",category:"beta"},{id:"c",category:"internal"}],config:{},usage:{spend:0},daily:[],errors:[],
 events:["a","b","c"].map(id=>({id,feature:"generate-chapter POST",status:422,n:1,cost:0.01,retries:1}))};
 const m=metrics(data,ops);
 assert.equal(m.students.length,1);
 assert.equal(Object.fromEntries(m.rows)["Successful API responses"],0);
 assert.equal(Object.fromEntries(m.rows)["Unsuccessful responses"],1);
 assert.ok(exportData([["=test"]],false).includes("'=test"));
});
