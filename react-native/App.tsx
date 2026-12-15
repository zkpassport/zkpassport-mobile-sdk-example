import {
  type Bind,
  type ProofMode,
  type Query,
  type RequestOptions,
  ZKPassport,
} from "@zkpassport/react-native"
import { useState } from "react"
import { Button, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput } from "react-native"

// The example server's domain (`DOMAIN` in server.mjs)
const zkPassport = new ZKPassport("localhost")
// "age-18-check" is a policy of demo.zkpassport.id's dashboard project (`POLICY` in server.mjs)
const demoProject = new ZKPassport("demo.zkpassport.id")
const DEMO_POLICY_ID = "age-18-check"

type Check = {
  /** The server's name for the check, which is also the scope (`checks` in server.mjs) */
  name: string
  title: string
  purpose: string
  query: Query
  bind?: Bind
  mode?: ProofMode
}

const AGE_QUERY: Query = { age: { min: 18 } }

// The server checks the proofs against its own copy of each check's query and service
const CHECKS: Check[] = [
  { name: "age", title: "Prove age 18+", purpose: "Check that you are 18 or older", query: AGE_QUERY },
  {
    name: "age-compressed-evm",
    title: "Prove age 18+ as one proof for a contract",
    purpose: "Check that you are 18 or older, with one proof a contract can check",
    query: AGE_QUERY,
    mode: "compressed-evm",
  },
  {
    name: "age-compressed",
    title: "Prove age 18+ as one proof for Aztec",
    purpose: "Check that you are 18 or older, with one proof an Aztec contract can check",
    query: AGE_QUERY,
    mode: "compressed",
  },
  {
    name: "age-more-conditions",
    title: "Prove age 18+ with more conditions",
    purpose: "Check that you are 18 or older, and see the country that issued your ID",
    query: {
      ...AGE_QUERY,
      expiry_date: { min: "2026-12-01" },
      nationality: { excluded: ["PRK"] },
      issuing_country: { disclose: true },
      sanctions: true,
    },
    bind: { account: "0x1111111111111111111111111111111111111111", chainId: 1, data: "sdk-test" },
  },
]
const PROOF_CHARACTERS_SHOWN = 4000

/** Plays a client's app: calls the SDK and talks to the example server on the Mac. */
export default function App() {
  // Prefilled at build time from EXPO_PUBLIC_SERVER_ADDRESS, for example in .env.local
  const [serverAddress, setServerAddress] = useState(process.env.EXPO_PUBLIC_SERVER_ADDRESS ?? "")
  const [serverResult, setServerResult] = useState("Not checked")
  const [checkStatus, setCheckStatus] = useState("Not started")
  const [proof, setProof] = useState("")
  const [isChecking, setIsChecking] = useState(false)

  const server = serverAddress.trim().replace(/\/$/, "")

  async function checkServer() {
    setServerResult("Checking…")
    setServerResult(await resultOf(async () => (await fetch(`${server}/health`)).text()))
  }

  function prove(check: Check) {
    return run(check.name, zkPassport, {
      query: check.query,
      service: { scope: check.name, uniqueIdentifierType: "non-salted" },
      bind: check.bind,
      purpose: check.purpose,
      mode: check.mode,
    })
  }

  function provePolicy() {
    return run("policy", demoProject, {
      policyId: DEMO_POLICY_ID,
      service: { uniqueIdentifierType: "non-salted" },
    })
  }

  /** The whole check: the request, the SDK's own screens, then the check on the server. */
  async function run(checkName: string, sdk: ZKPassport, requestOptions: RequestOptions) {
    setIsChecking(true)
    setProof("")
    setCheckStatus("Started")
    setCheckStatus(
      await resultOf(async () => {
        const request = await sdk.createRequest(requestOptions)
        const result = JSON.stringify(await request.start())
        setProof(result)
        setCheckStatus("Sending the proofs to the server…")
        const reply = await fetch(`${server}/verify?check=${checkName}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: result,
        })
        return reply.text()
      }),
    )
    setIsChecking(false)
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={styles.page}
      contentContainerStyle={styles.screen}
    >
      <StatusBar barStyle="dark-content" />
      <Text style={styles.title}>SDK Host RN</Text>

      <Text style={styles.section}>Example server</Text>
      <TextInput
        style={styles.input}
        value={serverAddress}
        onChangeText={setServerAddress}
        placeholder="Address the server printed, e.g. http://my-mac.local:3000"
        placeholderTextColor="#999"
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button title="Check server" onPress={checkServer} />
      <Text style={styles.result} selectable>
        {serverResult}
      </Text>

      <Text style={styles.section}>Check</Text>
      {CHECKS.map((check) => (
        <Button
          key={check.name}
          title={check.title}
          onPress={() => prove(check)}
          disabled={isChecking}
        />
      ))}
      <Button title="Prove with a dashboard policy" onPress={provePolicy} disabled={isChecking} />
      <Text style={styles.result} selectable>
        {checkStatus}
      </Text>

      {proof !== "" && (
        <>
          <Text style={styles.section}>Proof ({proof.length} characters)</Text>
          <Text style={styles.result} selectable>
            {proof.length > PROOF_CHARACTERS_SHOWN
              ? `${proof.slice(0, PROOF_CHARACTERS_SHOWN)}…`
              : proof}
          </Text>
        </>
      )}
    </ScrollView>
  )
}

async function resultOf(action: () => Promise<string>): Promise<string> {
  try {
    return await action()
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "cancelled") return "Canceled"
    return `Failed: ${error instanceof Error ? error.message : error}`
  }
}

// Light colours in dark mode too: the Android theme follows the phone's mode, the texts do not
const styles = StyleSheet.create({
  page: { backgroundColor: "#fff" },
  // On Android the screen starts behind the status bar
  screen: { padding: 16, paddingTop: 16 + (StatusBar.currentHeight ?? 0), gap: 8 },
  title: { fontSize: 28, fontWeight: "600", color: "#000" },
  section: { fontSize: 17, fontWeight: "600", marginTop: 16, color: "#000" },
  input: { borderWidth: 1, borderColor: "#999", borderRadius: 8, padding: 10, color: "#000" },
  result: {
    fontFamily: Platform.select({ ios: "Menlo", default: "monospace" }),
    fontSize: 12,
    color: "#000",
  },
})
