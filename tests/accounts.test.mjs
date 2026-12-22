import { test } from "node:test";
import assert from "node:assert/strict";
import { readActiveUser } from "../src/lib/auth/active-user.mjs";
import { PGlite } from "@electric-sql/pglite";
import { manageAccount } from "../src/lib/manage-account.mjs";

test("student accounts, session revocation and deletion safeguards", async t => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE SCHEMA neon_auth;
    CREATE TABLE neon_auth."user" (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text, email text, role text DEFAULT 'user',
      banned boolean, "banExpires" timestamptz, "banReason" text, "updatedAt" timestamptz DEFAULT now()
    );
    CREATE TABLE neon_auth.session (id uuid DEFAULT gen_random_uuid(), "expiresAt" timestamptz DEFAULT now()+interval '1 day', "userId" uuid REFERENCES neon_auth."user"(id) ON DELETE CASCADE);
    CREATE TABLE projectpilot_admins (user_id text, email text);
    CREATE TABLE projectpilot_projects (user_id text);
    CREATE TABLE projectpilot_activity (user_id text);
    CREATE TABLE projectpilot_checklist (user_id text);
    INSERT INTO neon_auth."user"(name,email) VALUES ('Student','student@example.test'), ('Owner','owner@example.test');
    INSERT INTO projectpilot_admins SELECT id::text,email FROM neon_auth."user" WHERE name='Owner';
    INSERT INTO neon_auth.session ("userId") SELECT id FROM neon_auth."user";
    INSERT INTO projectpilot_projects SELECT id::text FROM neon_auth."user";
    INSERT INTO projectpilot_activity SELECT id::text FROM neon_auth."user";
    INSERT INTO projectpilot_checklist SELECT id::text FROM neon_auth."user";
  `);
  const sql = async (parts,...params) => (await db.query(
    parts.reduce((result,part,i) => result + (i ? "$"+i : "") + part,""),params
  )).rows;
  const lookup = async email => (await sql`SELECT id AS "userId",email,name,banned,"updatedAt"::text AS revision FROM neon_auth."user" WHERE email=${email}`)[0];
  const student = await lookup("student@example.test");
  const owner = await lookup("owner@example.test");
  const perform = (input, actor = owner.userId, protectedEmail = () => false) =>
    manageAccount(sql, actor, input, protectedEmail);
  const [session] = await sql`SELECT id FROM neon_auth.session WHERE "userId"=${student.userId}`;
  const cached = {user:{id:student.userId},session};
  assert.equal((await readActiveUser(sql,cached)).name,"Student");
  const remove = {...student,action:"delete",confirmation:student.email,projectCount:1};
  assert.equal((await perform(remove,student.userId)).status,403);
  assert.equal((await perform(remove,undefined,()=>true)).status,403);
  assert.equal((await perform({...remove,...owner,confirmation:owner.email},student.userId)).status,409);
  assert.equal((await perform({...remove,confirmation:"wrong"})).status,400);
  assert.equal((await perform({...remove,projectCount:0})).status,409);
  assert.equal((await perform({...student,action:"rename",name:"  "})).status,400);
  assert.equal((await perform({...student,action:"rename",name:" Alice "})).status,200);
  assert.equal((await lookup(student.email)).name,"Alice");
  assert.equal((await perform(remove)).status,409);
  const change = async action => perform({...await lookup(student.email),action});
  assert.equal((await readActiveUser(sql,cached)).name,"Alice");
  assert.equal((await change("revoke")).status,200);
  assert.equal(await readActiveUser(sql,cached),null);
  assert.equal((await sql`SELECT * FROM neon_auth.session`).length,1);
  await sql`INSERT INTO neon_auth.session ("userId") VALUES (${student.userId})`;
  assert.equal((await change("suspend")).status,200);
  assert.equal((await lookup(student.email)).banned,true);
  assert.equal((await sql`SELECT * FROM neon_auth.session`).length,1);
  assert.equal((await change("restore")).status,200);
  assert.equal((await lookup(student.email)).banned,false);
  assert.equal((await sql`SELECT * FROM projectpilot_projects`).length,2);
  await sql`INSERT INTO neon_auth.session ("userId") VALUES (${student.userId})`;
  assert.equal((await perform({...remove,...await lookup(student.email)})).status,200);
  assert.equal(await lookup(student.email),undefined);
  assert.equal((await sql`SELECT * FROM neon_auth.session`).length,1);
  for (const table of ["projectpilot_projects","projectpilot_activity","projectpilot_checklist"]) {
    assert.deepEqual((await db.query("SELECT user_id FROM "+table)).rows,[{user_id:owner.userId}]);
  }
});
