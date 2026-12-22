import { recordMetric } from "../../../lib/measure";

export async function POST(request) {
  if (request.headers.get("x-projectpilot") !== "experience" ||
      Number(request.headers.get("content-length")) > 512) return new Response(null,{status:400});
  const body = await request.json().catch(() => null);
  const {event,device,connection,ms} = body || {};
  if (!["LCP","Word ready","Word failed","PDF ready","PDF failed"].includes(event) ||
      !["mobile","desktop"].includes(device) || !Number.isInteger(ms) || ms < 0 || ms > 600000) {
    return new Response(null,{status:400});
  }
  if (event === "LCP") {
    const speed = ["slow-2g","2g","3g","4g"].includes(connection) ? connection : "unknown";
    recordMetric("LCP " + device + " " + speed,ms < 2500 ? 200 : 202,ms);
  } else {
    recordMetric(event.split(" ")[0] + " preparation",event.endsWith("ready") ? 200 : 500,ms);
  }
  return new Response(null,{status:204});
}
