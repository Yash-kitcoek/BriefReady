// A stand-in for the hosted Redis, so the browser tests never touch real data. Started by playwright.config.ts.
import { createServer } from "node:http";
import { createFakeRedis } from "../tests/fake-redis.mjs";

const redis = createFakeRedis();
createServer(async (req, res) => {
  if (req.method === "GET") return res.end("ok");
  let body = "";
  for await (const chunk of req) body += chunk;
  res.statusCode = req.headers.authorization === "Bearer test" ? 200 : 401;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify(res.statusCode === 200 ? JSON.parse(body).map(redis.run) : { error: "Unauthorized" }));
}).listen(3199);
