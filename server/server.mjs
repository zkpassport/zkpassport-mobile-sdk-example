// Plays a client's server for the example apps: checks the proofs the app sends against its own copy of each check.
import { createServer } from "node:http"
import { createRequire } from "node:module"
import { hostname, networkInterfaces } from "node:os"

// Node cannot load the SDK with `import` yet: https://github.com/zkpassport/zkpassport-packages/issues/522
const { ZKPassport, NullifierType } = createRequire(import.meta.url)("@zkpassport/sdk")

const PORT = Number(process.env.PORT ?? 3000)
const DOMAIN = process.env.DOMAIN ?? "localhost"

const zkPassport = new ZKPassport(DOMAIN)

// The checks the example apps can run, by name, which is also the scope. Each app builds the same query itself; from
// the app, verify() takes only the proofs and their result.
const ageQuery = zkPassport.createQuery().gte("age", 18).done().query
const checks = {
  age: { query: ageQuery, devMode: false },
  "age-and-nationality": {
    query: zkPassport.createQuery().gte("age", 18).disclose("nationality").done().query,
    devMode: false,
  },
  "age-test-passport": { query: ageQuery, devMode: true },
  "age-no-identifier": { query: ageQuery, devMode: false, uniqueIdentifierType: NullifierType.NONE },
  // One proof that a contract on an EVM chain can check
  "age-compressed-evm": { query: ageQuery, devMode: false },
  // The same for a contract on Aztec
  "age-compressed": { query: ageQuery, devMode: false },
  // The conditions the other checks leave out, in one check
  "age-more-conditions": {
    query: zkPassport
      .createQuery()
      .gte("age", 18)
      .gte("expiry_date", new Date("2026-12-01"))
      .out("nationality", ["PRK"])
      .sanctions()
      .disclose("issuing_country")
      .bind("user_address", "0x1111111111111111111111111111111111111111")
      .bind("chain", "ethereum")
      .bind("custom_data", "sdk-test")
      .done().query,
    devMode: false,
  },
}

// A check by a dashboard policy: the app sends only the policy's id, which is also the scope. The query lives in
// the dashboard project of this domain. A client's server knows its own policies; this one reads the query there.
const POLICY = { domain: "demo.zkpassport.id", id: "age-18-check" }

async function policyCheck() {
  const reply = await fetch(`https://dashboard-api.zkpassport.id/public/project?domain=${POLICY.domain}`)
  const { policies } = await reply.json()
  const policy = policies.find((policy) => policy.id === POLICY.id)
  if (!policy) throw new Error(`${POLICY.domain} has no policy ${POLICY.id}`)
  return { query: policy.query, devMode: false, scope: POLICY.id, verifier: new ZKPassport(POLICY.domain) }
}

const routes = {
  "GET /health": async () => ({ ok: true }),

  "POST /verify": async ({ body, params }) => {
    const name = params.get("check")
    const check = name === "policy" ? await policyCheck() : checks[name]
    if (!check) throw Object.assign(new Error(`Unknown check: ${name}`), { status: 404 })
    const { verified, uniqueIdentifier, queryResultErrors } = await (check.verifier ?? zkPassport).verify({
      proofs: body.proofs,
      queryResult: body.queryResult,
      originalQuery: check.query,
      scope: check.scope ?? name,
      devMode: check.devMode,
      uniqueIdentifierType: check.uniqueIdentifierType,
    })
    console.log(verified ? "Verified" : "Not verified", name, queryResultErrors ?? "")
    return {
      verified,
      uniqueIdentifier,
      disclosed: verified ? disclosedValues(body.queryResult) : undefined,
      queryResultErrors,
    }
  },
}

// The values the proofs reveal, such as { nationality: "FRA" }
function disclosedValues(queryResult) {
  return Object.fromEntries(
    Object.entries(queryResult)
      .filter(([, value]) => value?.disclose)
      .map(([key, value]) => [key, value.disclose.result]),
  )
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://server")
  console.log(`${request.method} ${url.pathname}`)
  const route = routes[`${request.method} ${url.pathname}`]
  if (!route) return sendJson(response, 404, { error: "Not found" })
  try {
    sendJson(response, 200, await route({ body: await readJson(request), params: url.searchParams }))
  } catch (error) {
    console.error(error)
    sendJson(response, error.status ?? 500, { error: error.message })
  }
})

server.listen(PORT, "0.0.0.0", () => {
  console.log("Example server running. In the example app, use one of:")
  console.log(`  http://${hostname().replace(/\.local$/, "")}.local:${PORT}`)
  for (const address of lanAddresses()) console.log(`  http://${address}:${PORT}`)
})

async function readJson(request) {
  let body = ""
  for await (const chunk of request) body += chunk
  return body ? JSON.parse(body) : {}
}

function sendJson(response, status, body) {
  response.writeHead(status, { "Content-Type": "application/json" })
  response.end(JSON.stringify(body))
}

function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((network) => network.family === "IPv4" && !network.internal)
    .map((network) => network.address)
}
