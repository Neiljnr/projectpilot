import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";

const port = "34991";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port], {stdio:"inherit"});
const origin = "http://127.0.0.1:" + port;
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error("Could not start test server");
    if (await fetch(origin+"/favicon.ico").catch(() => null)) break;
    await wait(250);
  }
  for (const [path, method] of [["admin/controls","GET"],["admin/controls","POST"],["admin/accounts","POST"],["admin/beta","GET"],["admin/beta?id=1","GET"],["admin/beta?id=1","PATCH"],["beta/checklist","GET"]]) {
    const res = await fetch(origin+"/api/"+path,{method});
    assert.equal(res.status,401,method+" "+path+" "+res.status);
  }
  assert.equal((await fetch(origin+"/api/beta/checklist",{method:"PATCH"})).status,405);
  const feedback = origin + "/api/beta/feedback";
  assert.equal((await fetch(feedback,{method:"POST"})).status,403);
  assert.equal((await fetch(feedback,{method:"POST",headers:{"x-projectpilot":"feedback"},body:new FormData()})).status,400);
  console.log("Signed-out access and invalid feedback checks passed.");
} finally {
  server.kill();
}
