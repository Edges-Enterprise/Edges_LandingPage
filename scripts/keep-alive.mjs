#!/usr/bin/env node
// Pings a Render web service often enough that its free plan never spins it
// down (15 idle minutes). Run it on any always-on box:
//
//   node scripts/keep-alive.mjs                 # loop, every 14 minutes
//   node scripts/keep-alive.mjs --once          # single ping, for cron
//   KEEP_ALIVE_URL=... KEEP_ALIVE_INTERVAL=10 node scripts/keep-alive.mjs
//
// On the free plan the service is asleep before the first request arrives, so
// that request pays the cold start. The point of the ping is the requests
// after it.
//
// Nothing pings the mirror by default: it sleeps after 15 idle minutes, which
// is deliberate, because free instance hours are billed on running time. Use
// this to warm the service before a demo, or run it on an always-on box if the
// site has to stay up.

const url = process.env.KEEP_ALIVE_URL ?? "https://edgesnetwork.k.vu/";
const intervalMinutes = Number(process.env.KEEP_ALIVE_INTERVAL ?? 14);
const timeoutMs = Number(process.env.KEEP_ALIVE_TIMEOUT ?? 60_000);
const once = process.argv.includes("--once");
const MAX_FAILURES = 3;

let failures = 0;
let stopping = false;

async function ping() {
  const started = Date.now();
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "edges-network-keep-alive/1.0" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    await res.arrayBuffer();
    const took = Date.now() - started;
    console.log(`${new Date().toISOString()} ${res.status} ${took}ms ${url}`);
    if (res.ok) {
      failures = 0;
      return true;
    }
    failures += 1;
    return false;
  } catch (error) {
    failures += 1;
    console.log(`${new Date().toISOString()} error ${error.message} ${url}`);
    return false;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

if (once) {
  const ok = await ping();
  process.exit(ok ? 0 : 1);
}

process.on("SIGINT", () => {
  stopping = true;
  console.log("stopping");
});
process.on("SIGTERM", () => {
  stopping = true;
  console.log("stopping");
});

console.log(`watching ${url} every ${intervalMinutes}m`);
while (!stopping) {
  await ping();
  if (failures >= MAX_FAILURES) {
    console.error(`${failures} consecutive failures, giving up`);
    process.exit(1);
  }
  if (stopping) break;
  await sleep(intervalMinutes * 60_000);
}
