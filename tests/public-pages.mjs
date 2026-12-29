import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { guides } from "../src/lib/guides.js";
import { pages, support } from "../src/lib/public-pages.js";
const browser=await chromium.launch({channel:"chrome"});
try {
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(7000);
 const base="http://localhost:"+process.env.TEST_PORT;
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 for(const name of Object.keys({...guides,...pages})) {
   const response=await page.goto(base+"/"+name);
   assert.equal(response.status(),200,name);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390,name);
   if(name==="contact"){
     for(const link of [support.tel,support.facebook]) assert.equal(await page.locator('a[href="'+link+'"]').count(),1);
   }
   if(name==="project-topic-generator") assert.equal(await page.locator('a[href="/?topics=1"]').count(),1);
   if(await page.locator(".public-tool").count()){
     const values={population:"1000",author:"Okafor, A.",year:"2024",article:"Education",journal:"Journal",volume:"3",issue:"2",pages:"45-62",doi:"10.1234/test",title:"Lecture recordings",question:"How often?",group:"Students"};
     for(const field of await page.locator(".public-tool input").all()){
       const value=values[await field.getAttribute("name")];
       if(value) await field.fill(value);
     }
     await page.locator(".public-tool button[type=submit]").click();
     const output=await page.locator(".tool-result").innerText();
     assert.match(output,name.startsWith("sample")?/286/:name.startsWith("apa")?/Okafor, A. \(2024\)/:/Lecture recordings/);
   }
 }
 assert.deepEqual(errors,[]);
 console.log("Public pages, support links and local tools passed.");
} finally { await browser.close(); }
