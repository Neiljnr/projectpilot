import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import JSZip from "jszip";
const html = readFileSync(".next/server/app/index.html","utf8");
const chapters = {};
for (let i=1;i<=5;i++) chapters[i] = {
  title:"Chapter " + i,
  content:"SampleMarker" + i + " " + "A sample academic body for testing only. ".repeat(75)
};
chapters[1].content += "\n\n| Group | Count |\n| --- | --- |\n| Trial | 25 |\n\nFigure 1.1: Study flow\n\x60\x60\x60mermaid\nflowchart TD\nA[First] --> B[Second]\n\x60\x60\x60";
const project = {id:"sample",title:"Testing exports",chapters,supervisor:"Dr Test",frontMatter:{},
  studentName:"Test Student",matricNumber:"123",supervisorNotes:[],references:[]};
const browser = await chromium.launch({channel:"chrome"});
try {
  const page = await browser.newPage({viewport:{width:1450,height:900}});
  page.setDefaultTimeout(15000);
  page.on("pageerror",e=>console.error(e.message));
  page.on("dialog",d=>d.accept());
  await page.addInitScript(p=>localStorage.setItem("projectpilot_project",JSON.stringify(p)),project);
  await page.route("**/*",route=>{
    const request=route.request();
    const path=new URL(request.url()).pathname;
    if(path.startsWith("/_next/static/"))return route.fulfill({path:".next/"+path.slice(7)});
    if(path==="/" && request.method()==="POST")return route.fulfill({contentType:"text/x-component",body:'0:{"a":"$@1","f":"","b":"mock"}\n1:{"user":null}\n'});
    if(path==="/")return route.fulfill({contentType:"text/html",body:html});
    return route.fulfill({json:{}});
  });
  await page.goto("http://localhost:3000/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button",{name:"Chapter Studio",exact:true}).last().click();
  await page.locator(".editor-textarea").waitFor();
  for (const proposal of [true,false]) {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      (proposal ? page.locator(".workspace-sidebar button").filter({hasText:".docx"}).first() : page.getByTitle("Export Full 5-Chapter Manuscript")).click()
    ]).catch(async e=>{console.log((await page.locator("body").innerText()).slice(-1300));throw e});
    const zip=await JSZip.loadAsync(readFileSync(await file.path()));
    const xml=await zip.file("word/document.xml").async("string");
    assert.match(xml,/SampleMarker3/);
    assert.equal(xml.includes("SampleMarker5"),!proposal);
    assert.match(xml,/w:tbl/);
    assert.match(xml,/w:drawing/);
    assert.ok(Object.keys(zip.files).some(p=>p.endsWith(".png")));
  }
  // Let Playwright print to bytes rather than starting the system print dialog.
  await page.evaluate(() => {
    const open = window.open.bind(window);
    window.open = (...args) => {
      const child = open(...args);
      child.print = () => { child.printRequested = true; };
      return child;
    };
  });
  const [preview]=await Promise.all([page.waitForEvent("popup"),page.getByTitle("Export Proposal PDF").click()]);
  await preview.waitForSelector(".figure-container img");
  assert.ok(await preview.locator(".figure-container img").evaluate(img=>img.naturalWidth>0));
  assert.equal(await preview.locator("table.apa-table").count(),1);
  assert.doesNotMatch(await preview.locator("body").innerText(),/SampleMarker4|SampleMarker5/);
  await preview.waitForFunction(() => window.printRequested);
  const pdf = await preview.pdf({format:"A4"});
  assert.equal(pdf.subarray(0,4).toString(),"%PDF");
  console.log("Word proposal, full manuscript and PDF proposal passed.");
} finally {await browser.close();}
