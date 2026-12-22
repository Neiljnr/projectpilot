export function reportExperience(event, ms) {
  // Use coarse connection categories only. No project, user or page identifiers.
  const device = /Android|Mobile|iPhone|iPad/.test(navigator.userAgent) ? "mobile" : "desktop";
  const connection = navigator.connection?.effectiveType || "unknown";
  fetch("/api/experience", {
    method:"POST", keepalive:true, credentials:"omit",
    headers:{"Content-Type":"application/json","X-ProjectPilot":"experience"},
    body:JSON.stringify({event,device,connection,ms:Math.round(ms)})
  }).catch(() => {});
}

export function observeHomepage() {
  if (!window.PerformanceObserver?.supportedEntryTypes?.includes("largest-contentful-paint") ||
      document.visibilityState !== "visible") return;
  let value = 0;
  const observer = new PerformanceObserver(list => {
    value = list.getEntries().at(-1)?.startTime || value;
  });
  observer.observe({type:"largest-contentful-paint", buffered:true});
  const events = ["pointerdown","keydown","pagehide","visibilitychange"];
  function cleanup() {
    observer.disconnect();
    for (const event of events) window.removeEventListener(event, finish, true);
  }
  function finish() {
    value = observer.takeRecords().at(-1)?.startTime || value;
    cleanup();
    if (value) reportExperience("LCP", value);
  }
  for (const event of events) window.addEventListener(event, finish, true);
  return cleanup;
}
