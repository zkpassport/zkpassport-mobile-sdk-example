import SwiftUI
import ZKPassport

/// Plays a client's app: calls the SDK and talks to the example server on the Mac.
struct ContentView: View {
    /// The example server's domain (`DOMAIN` in server.mjs)
    private let zkPassport = ZKPassport(domain: "localhost")

    @AppStorage("serverAddress") private var serverAddress = ""
    @State private var registryResult = "Not checked"
    @State private var serverResult = "Not checked"

    @State private var checkStatus = "Not started"
    @State private var isChecking = false

    var body: some View {
        NavigationStack {
            Form {
                Section("ZKPassport SDK") {
                    Button("Check registry") { Task { await checkRegistry() } }
                    Text(registryResult).font(.footnote.monospaced()).textSelection(.enabled)
                }
                Section("Example server") {
                    TextField("Address the server printed, e.g. http://my-mac.local:3000", text: $serverAddress)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                    Button("Check server") { Task { await checkServer() } }
                    Text(serverResult).font(.footnote.monospaced()).textSelection(.enabled)
                }
                Section("Checks") {
                    Button("Prove age 18+") { Task { await runCheck(.age) } }
                    Button("Prove age 18+ and show nationality") { Task { await runCheck(.ageAndNationality) } }
                    Button("Prove age 18+ without a unique id") { Task { await runCheck(.ageNoIdentifier) } }
                    Button("Prove age 18+ as one proof for a contract") { Task { await runCheck(.ageCompressedEvm) } }
                    Button("Prove age 18+ as one proof for Aztec") { Task { await runCheck(.ageCompressed) } }
                    Button("Prove age 18+ with more conditions") { Task { await runCheck(.ageMoreConditions) } }
                    Button("Prove with a dashboard policy") { Task { await runPolicyCheck() } }
                    #if DEBUG
                    Button("Prove age 18+ with test passport") { Task { await runTestPassportCheck() } }
                    #endif
                    Text(checkStatus).font(.footnote.monospaced()).textSelection(.enabled)
                }
                .disabled(isChecking)
            }
            .navigationTitle("SDK Host")
        }
    }

    private func checkRegistry() async {
        registryResult = "Checking…"
        do {
            registryResult = "Circuits root: \(try await zkPassport.latestCircuitsRoot())"
        } catch {
            registryResult = "Failed: \(error.localizedDescription)"
        }
    }

    private func checkServer() async {
        serverResult = "Checking…"
        guard let url = URL(string: serverAddress)?.appending(path: "health") else {
            serverResult = "Not a valid address"
            return
        }
        do {
            let (data, _) = try await URLSession.shared.data(from: url)
            serverResult = String(decoding: data, as: UTF8.self)
        } catch {
            serverResult = "Failed: \(error.localizedDescription)"
        }
    }

    private func runCheck(_ check: Check) async {
        await run(checkName: check.rawValue) {
            try zkPassport.createRequest(query: check.query, service: check.service, bind: check.bind,
                                         purpose: check.purpose, mode: check.mode)
        }
    }

    /// "age-18-check" is a policy of demo.zkpassport.id's dashboard project (`POLICY` in server.mjs).
    private func runPolicyCheck() async {
        await run(checkName: "policy") {
            try await ZKPassport(domain: "demo.zkpassport.id")
                .createRequest(policyId: "age-18-check", service: Service(uniqueIdentifierType: .nonSalted))
        }
    }

    /// The whole check: the request, the SDK's own screens, then the check on the server.
    private func run(checkName: String, makeRequest: () async throws -> Request) async {
        guard let presenter = topViewController else { return }
        isChecking = true
        defer { isChecking = false }
        do {
            let result = try await makeRequest().start(from: presenter)
            await send(result, forCheck: checkName)
        } catch is CancellationError {
            checkStatus = "Canceled"
        } catch {
            checkStatus = "Failed: \(error.localizedDescription)"
        }
    }

    #if DEBUG
    /// The test passport has no chip to read, so it skips the SDK's screens.
    private func runTestPassportCheck() async {
        isChecking = true
        defer { isChecking = false }
        let check = Check.ageTestPassport
        do {
            let request = try zkPassport.createRequest(query: check.query, service: check.service)
            let result = try await request.prove(.testPassport) { progress in
                Task { @MainActor in checkStatus = progress.message() }
            }
            await send(result, forCheck: check.rawValue)
        } catch {
            checkStatus = "Failed: \(error.localizedDescription)"
        }
    }
    #endif

    private func send(_ result: ProofResult, forCheck checkName: String) async {
        checkStatus = "Sending the proofs to the server…"
        do {
            let reply = try await post("verify?check=\(checkName)", json: Data(result.json.utf8))
            checkStatus = String(decoding: reply, as: UTF8.self)
        } catch {
            checkStatus = "Failed: \(error.localizedDescription)"
        }
    }

    /// The screen to show the SDK's flow on.
    private var topViewController: UIViewController? {
        let window = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first
        var top = window?.rootViewController
        while let presented = top?.presentedViewController { top = presented }
        return top
    }

    private func post(_ path: String, json: Data) async throws -> Data {
        let base = serverAddress.hasSuffix("/") ? String(serverAddress.dropLast()) : serverAddress
        guard let url = URL(string: "\(base)/\(path)") else { throw ServerError(message: "Not a valid server address") }
        var request = URLRequest(url: url, timeoutInterval: 120)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = json
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            throw ServerError(message: String(decoding: data, as: UTF8.self))
        }
        return data
    }
}

/// The checks the example server knows, by name. Each has the same query and service as its copy in
/// `checks` in server.mjs: the server checks the proofs against its own copy.
private enum Check: String {
    case age
    case ageAndNationality = "age-and-nationality"
    case ageTestPassport = "age-test-passport"
    case ageNoIdentifier = "age-no-identifier"
    case ageCompressedEvm = "age-compressed-evm"
    case ageCompressed = "age-compressed"
    case ageMoreConditions = "age-more-conditions"

    var query: Query {
        switch self {
        case .age, .ageTestPassport, .ageNoIdentifier, .ageCompressedEvm, .ageCompressed:
            Query(age: AgeBounds(min: 18))
        case .ageAndNationality: Query(age: AgeBounds(min: 18), nationality: Countries(disclose: true))
        case .ageMoreConditions:
            Query(age: AgeBounds(min: 18), expiryDate: DateBounds(min: CalendarDate(year: 2026, month: 12, day: 1)),
                  nationality: Countries(excluded: ["PRK"]), issuingCountry: Countries(disclose: true), sanctions: true)
        }
    }

    var bind: Bind? {
        guard self == .ageMoreConditions else { return nil }
        return Bind(account: "0x1111111111111111111111111111111111111111", chainId: 1, data: "sdk-test")
    }

    var service: Service {
        Service(scope: rawValue, devMode: self == .ageTestPassport,
                uniqueIdentifierType: self == .ageNoIdentifier ? .none : .nonSalted)
    }

    var mode: ProofMode {
        switch self {
        case .ageCompressedEvm: .compressedEvm
        case .ageCompressed: .compressed
        default: .fast
        }
    }

    var purpose: String {
        switch self {
        case .age, .ageTestPassport, .ageNoIdentifier: "Check that you are 18 or older"
        case .ageAndNationality: "Check that you are 18 or older, and see your nationality"
        case .ageCompressedEvm: "Check that you are 18 or older, with one proof a contract can check"
        case .ageCompressed: "Check that you are 18 or older, with one proof an Aztec contract can check"
        case .ageMoreConditions: "Check that you are 18 or older, and see the country that issued your ID"
        }
    }
}

private struct ServerError: LocalizedError {
    let message: String
    var errorDescription: String? { "Server: \(message)" }
}
