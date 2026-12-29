/** The few Redis commands the review store uses, kept in memory. Used by the unit tests and, over HTTP, by the browser tests. */
export function createFakeRedis(now = () => Date.now()) {
  /** @type {Map<string, { value: any, until: number }>} */
  const data = new Map();
  /** @param {string} key */
  const get = (key) => {
    const entry = data.get(key);
    if (entry && entry.until <= now()) data.delete(key);
    return data.get(key);
  };
  /** @param {(string | number)[]} command @returns {{ result: any } | { error: string }} */
  function run([name, k, ...args]) {
    const key = String(k);
    const entry = get(key);
    if (name === "GET") return { result: entry?.value ?? null };
    if (name === "SET") {
      const until = args[1] === "EX" ? now() + Number(args[2]) * 1000 : args[1] === "KEEPTTL" ? entry?.until ?? Infinity : Infinity;
      data.set(key, { value: String(args[0]), until });
      return { result: "OK" };
    }
    if (name === "INCR") { const value = Number(entry?.value ?? 0) + 1; data.set(key, { value: String(value), until: entry?.until ?? Infinity }); return { result: value }; }
    if (name === "RPUSH") { const value = [...(entry?.value ?? []), args[0]]; data.set(key, { value, until: entry?.until ?? Infinity }); return { result: value.length }; }
    if (name === "LRANGE") return { result: entry?.value ?? [] };
    if (name === "EXPIRE" || name === "EXPIREAT") { if (entry) entry.until = name === "EXPIRE" ? now() + Number(args[0]) * 1000 : Number(args[0]) * 1000; return { result: entry ? 1 : 0 }; }
    return { error: `ERR unknown command ${name}` };
  }
  return { data, run };
}
