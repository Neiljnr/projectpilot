import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {setTimeout as wait} from "node:timers/promises";

// Synthetic public pages only, never a production URL or a paid provider.
const port = "34992";
const origin = "http://127.0.0.1:" + port;
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port], {stdio:"inherit"});
try {
  for (let i=0;i<60;i++) {
    if (server.exitCode !== null) throw new Error("Server failed to start");
    if (await fetch(origin+"/favicon.ico").catch(()=>null)) break;
    await wait(250);
  }
  for (const count of [5,10,25,50,100]) {
    const samples = await Promise.all(Array.from({length:count},async (_,i)=>{
      const start = performance.now();
      const response = await fetch(origin + ["/","/forgot-password","/project-topic-generator"][i%3],{signal:AbortSignal.timeout(15000)});
      assert.equal(response.status,200);
      assert.match(await response.text(),/ProjectPilot/);
      return Math.round(performance.now()-start);
    }));
    samples.sort((a,b)=>a-b);
    console.log(count,"parallel local page requests, p95",samples[Math.ceil(0.95*count)-1],"ms");
  }
} finally {server.kill();}
