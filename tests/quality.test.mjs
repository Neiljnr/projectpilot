import test from "node:test";
import assert from "node:assert/strict";
import {reviewDraft} from "../src/lib/draft-review.mjs";
import {readiness} from "../src/lib/readiness.mjs";
import {calculateSamplingPlan, DEFAULT_SAMPLING_PLAN} from "../src/lib/methodology.js";
import {createProjectWriter} from "../src/lib/project-save.mjs";

test("citation, figure and repetition warnings respect supplied evidence",()=>{
  const text="Adeyemi (2023) recorded 43% participation. https://doi.org/10.1234/test";
  assert.equal(reviewDraft(text,[],4).length,3);
  assert.deepEqual(reviewDraft(text,[text],4),[]);
  const paragraph="A long paragraph. ".repeat(10);
  assert.equal(reviewDraft(paragraph+"\n\n"+paragraph,[],1).length,1);
});
test("known sampling calculations",()=>{
  const plan={...DEFAULT_SAMPLING_PLAN,population:1000};
  assert.equal(calculateSamplingPlan(plan).sampleSize,286);
  assert.equal(calculateSamplingPlan({...plan,method:"cochran"}).sampleSize,278);
  assert.equal(calculateSamplingPlan({...plan,population:0}),null);
});
test("readiness uses weighted totals and treats missing data as unknown",()=>{
  const goals=readiness([{feature:"generate-topics POST",requests:99,good:95},{feature:"generate-image POST",requests:1,good:0}]);
  assert.equal(goals.find(g=>g.label==="AI generation").rate,95);
  assert.equal(goals[0].rate,null);
});
test("two browser writers cannot silently replace a changed draft",async()=>{
  let revision="initial";
  const api=async (_,opts)=>{
    const body=JSON.parse(opts.body);
    if(body.revision!==revision)return Response.json({error:"Conflict"},{status:409});
    revision="updated";
    return Response.json({revision});
  };
  const first=createProjectWriter("student",api), second=createProjectWriter("student",api);
  for(const writer of [first,second])writer.remember("p","initial");
  await first.save({id:"p"});
  await assert.rejects(second.save({id:"p"}),/Conflict/);
});
