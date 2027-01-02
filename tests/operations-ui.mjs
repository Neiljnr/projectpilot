import {readFileSync} from "node:fs";
import ts from "typescript";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const read=f=>readFileSync(f,"utf8");
const modules={
  "react":read("node_modules/react/cjs/react.production.js"),
  "scheduler":read("node_modules/scheduler/cjs/scheduler.production.js"),
  "react-dom":read("node_modules/react-dom/cjs/react-dom.production.js"),
  "client":read("node_modules/react-dom/cjs/react-dom-client.production.js"),
  "./admin.module.css":"module.exports=new Proxy({},{get:(_,key)=>key==='__esModule'?false:key});",
  "../../lib/operations.mjs":ts.transpile(read("src/lib/operations.mjs"),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}),
  "Operations":ts.transpile(read("src/app/admin/Operations.js"),{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true})
};
const browser=await chromium.launch({channel:"chrome"});
try {
 for(const width of [390,1440]){
  const p=await browser.newPage({viewport:{width,height:844}});
  p.setDefaultTimeout(5000);
  p.on("pageerror",e=>console.error(e.message));
  await p.setContent('<style>*{box-sizing:border-box}body{background:#0b1021;color:white;font:16px Arial}'+read("src/app/admin/admin.module.css")+'</style><div class="page"><main class="shell" id="mount"></main></div>');
  await p.evaluate(modules=>{
    const cache={};
    const require=k=>{
      if(cache[k])return cache[k].exports;
      const mod=cache[k]={exports:{}};
      new Function("exports","module","require",modules[k])(mod.exports,mod,require);
      return mod.exports;
    };
    window.React=require("react");
    const ops={days:30,from:new Date().toISOString(),daily:[],errors:[],members:[{id:"a",category:"beta"}],usage:{spend:5,unknown:0},config:{capacity:25,budget:6,hosting:0},events:[]};
    window.fetch=async()=>Response.json(ops);
    const data={asOf:new Date().toISOString(),warnings:[],users:[{userId:"a",email:"student@example.test",projects:[]}]};
    require("client").createRoot(document.querySelector("#mount")).render(React.createElement(require("Operations").default,{data}));
  },modules);
  await p.getByText(/Budget alert/).waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  for(const label of ["CSV","Excel XML"]){
    const [file]=await Promise.all([p.waitForEvent("download"),p.getByText(label,{exact:true}).click()]);
    const text=read(await file.path());
    assert.ok(text.includes("ProjectPilot"));
    assert.ok(!text.includes("student@example.test"));
    if(label==="Excel XML")assert.ok(await p.evaluate(s=>!new DOMParser().parseFromString(s,"application/xml").querySelector("parsererror"),text));
  }
  await p.emulateMedia({media:"print"});
  assert.equal(await p.locator("#cohort").isVisible(),false);
  assert.equal(await p.locator("#reports").isVisible(),true);
  console.log("Admin exports and layout passed",width);
 }
} finally {await browser.close();}
