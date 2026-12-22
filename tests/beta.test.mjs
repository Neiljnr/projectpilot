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
  assert.equal(Object.keys(tasks).length,34);
  for (const key of ["chapter1","chapter2","chapter3","chapter4","chapter5","word","pdf"]) assert.ok(tasks[key]);
});
