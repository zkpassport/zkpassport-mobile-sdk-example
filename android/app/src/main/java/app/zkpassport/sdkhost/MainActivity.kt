package app.zkpassport.sdkhost

import android.app.Activity
import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import id.zkpassport.sdk.ZKPassport
import id.zkpassport.sdk.core.AgeBounds
import id.zkpassport.sdk.core.Bind
import id.zkpassport.sdk.core.CalendarDate
import id.zkpassport.sdk.core.DateBounds
import id.zkpassport.sdk.core.Countries
import id.zkpassport.sdk.core.ProgressListener
import id.zkpassport.sdk.core.ProofMode
import id.zkpassport.sdk.core.ProofProgress
import id.zkpassport.sdk.core.Query
import id.zkpassport.sdk.core.Service
import id.zkpassport.sdk.core.UniqueIdentifierType
import id.zkpassport.sdk.start
import java.net.HttpURLConnection
import java.net.URL
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** Plays a client's app: calls the SDK and talks to the example server on the Mac. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { MaterialTheme { HostScreen() } }
    }
}

@Composable
private fun HostScreen() {
    val context = LocalContext.current
    val activity = LocalActivity.current ?: return
    val scope = rememberCoroutineScope()
    // The example server's domain (`DOMAIN` in server.mjs)
    val zkPassport = remember { ZKPassport(context, domain = "localhost") }
    val settings = remember { context.getSharedPreferences("host", Context.MODE_PRIVATE) }
    var serverAddress by remember { mutableStateOf(settings.getString("serverAddress", "").orEmpty()) }
    var registryResult by remember { mutableStateOf("Not checked") }
    var serverResult by remember { mutableStateOf("Not checked") }

    Column(
        modifier = Modifier.fillMaxSize().safeDrawingPadding().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text("SDK Host", style = MaterialTheme.typography.headlineMedium)

        SectionTitle("ZKPassport SDK")
        Button(onClick = {
            scope.launch {
                registryResult = "Checking…"
                registryResult = resultOf { "Circuits root: ${zkPassport.latestCircuitsRoot()}" }
            }
        }) { Text("Check registry") }
        ResultText(registryResult)

        SectionTitle("Example server")
        OutlinedTextField(
            value = serverAddress,
            onValueChange = {
                serverAddress = it
                settings.edit().putString("serverAddress", it).apply()
            },
            label = { Text("Address the server printed") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
            modifier = Modifier.fillMaxWidth(),
        )
        Button(onClick = {
            scope.launch {
                serverResult = "Checking…"
                serverResult = resultOf { ExampleServer(serverAddress).get("health") }
            }
        }) { Text("Check server") }
        ResultText(serverResult)

        SectionTitle("Checks")
        fun runCheck(serverName: String, prove: suspend () -> String) = RunningCheck.scope.launch {
            RunningCheck.isRunning = true
            RunningCheck.status = "Started"
            RunningCheck.status = resultOf {
                val proofs = prove()
                RunningCheck.status = "Sending the proofs to the server…"
                ExampleServer(serverAddress).post("verify?check=$serverName", proofs)
            }
            RunningCheck.isRunning = false
        }
        for (check in Check.entries) {
            Button(enabled = !RunningCheck.isRunning, onClick = {
                runCheck(check.serverName) { check.prove(zkPassport, activity) { RunningCheck.status = it } }
            }) { Text(check.label) }
        }
        // "age-18-check" is a policy of demo.zkpassport.id's dashboard project (`POLICY` in server.mjs)
        Button(enabled = !RunningCheck.isRunning, onClick = {
            runCheck("policy") {
                ZKPassport(context, domain = "demo.zkpassport.id")
                    .createRequest(policyId = "age-18-check", service = Service(uniqueIdentifierType = UniqueIdentifierType.NON_SALTED))
                    .start(activity).json
            }
        }) { Text("Prove with a dashboard policy") }
        ResultText(RunningCheck.status)
    }
}

/**
 * The check that runs, kept outside the screen. While the SDK's screens are open, Android can close this screen to
 * free memory and build it again later; the check and its result must outlive that.
 */
private object RunningCheck {
    val scope = MainScope()
    var status by mutableStateOf("Not started")
    var isRunning by mutableStateOf(false)
}

/**
 * The checks the example server knows, by name. Each has the same query and service as its copy in `checks` in
 * server.mjs: the server checks the proofs against its own copy.
 */
private enum class Check(val serverName: String, val label: String, val purpose: String) {
    AGE("age", "Prove age 18+", "Check that you are 18 or older"),
    AGE_AND_NATIONALITY(
        "age-and-nationality", "Prove age 18+ and show nationality", "Check that you are 18 or older, and see your nationality",
    ),
    AGE_NO_IDENTIFIER("age-no-identifier", "Prove age 18+ without a unique id", "Check that you are 18 or older"),
    AGE_COMPRESSED_EVM(
        "age-compressed-evm", "Prove age 18+ as one proof for a contract",
        "Check that you are 18 or older, with one proof a contract can check",
    ),
    AGE_COMPRESSED(
        "age-compressed", "Prove age 18+ as one proof for Aztec",
        "Check that you are 18 or older, with one proof an Aztec contract can check",
    ),
    AGE_TEST_PASSPORT("age-test-passport", "Prove age 18+ with test passport", "Check that you are 18 or older"),
    AGE_MORE_CONDITIONS(
        "age-more-conditions", "Prove age 18+ with more conditions",
        "Check that you are 18 or older, and see the country that issued your ID",
    );

    /** The proofs as JSON, for the server. The test passport needs no screens; the others run the SDK's own. */
    suspend fun prove(
        zkPassport: ZKPassport,
        activity: Activity,
        onProgress: (String) -> Unit,
    ): String {
        val request = zkPassport.createRequest(
            query = Query(
                age = AgeBounds(min = 18u),
                nationality = when (this) {
                    AGE_AND_NATIONALITY -> Countries(disclose = true)
                    AGE_MORE_CONDITIONS -> Countries(excluded = listOf("PRK"))
                    else -> null
                },
                expiryDate = if (this == AGE_MORE_CONDITIONS) DateBounds(min = CalendarDate(2026u, 12u, 1u)) else null,
                issuingCountry = if (this == AGE_MORE_CONDITIONS) Countries(disclose = true) else null,
                sanctions = this == AGE_MORE_CONDITIONS,
            ),
            service = Service(
                scope = serverName,
                devMode = this == AGE_TEST_PASSPORT,
                uniqueIdentifierType =
                    if (this == AGE_NO_IDENTIFIER) UniqueIdentifierType.NONE else UniqueIdentifierType.NON_SALTED,
            ),
            bind = if (this == AGE_MORE_CONDITIONS) Bind("0x1111111111111111111111111111111111111111", 1u, "sdk-test") else null,
            purpose = purpose,
            mode = when (this) {
                AGE_COMPRESSED_EVM -> ProofMode.COMPRESSED_EVM
                AGE_COMPRESSED -> ProofMode.COMPRESSED
                else -> ProofMode.FAST
            },
        )
        if (this != AGE_TEST_PASSPORT) return request.start(activity).json
        // The Rust core builds the inputs on the calling thread, which keeps the CPU busy
        return withContext(Dispatchers.Default) {
            request.prove(testPassport, faceScan = null, progress = object : ProgressListener {
                override fun onProgress(progress: ProofProgress) = onProgress(progress.message())
            }).json
        }
    }
}

@Composable
private fun SectionTitle(title: String) {
    Text(title, style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(top = 16.dp))
}

@Composable
private fun ResultText(text: String) {
    Text(text, style = MaterialTheme.typography.bodySmall, fontFamily = FontFamily.Monospace)
}

private suspend fun resultOf(action: suspend () -> String): String =
    try {
        action()
    } catch (error: CancellationException) {
        "Canceled"
    } catch (error: Exception) {
        "Failed: $error"
    }

/** The example server in server/, which plays a client's server. */
private class ExampleServer(address: String) {
    private val address = address.trimEnd('/')

    suspend fun get(path: String): String = send(path, json = null)

    suspend fun post(path: String, json: String): String = send(path, json)

    private suspend fun send(path: String, json: String?): String = withContext(Dispatchers.IO) {
        val connection = URL("$address/$path").openConnection() as HttpURLConnection
        try {
            // A wrong address, such as one from another Wi-Fi, fails here instead of waiting for minutes
            connection.connectTimeout = 10_000
            connection.readTimeout = 120_000
            if (json != null) {
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { it.write(json.toByteArray()) }
            }
            val reply = if (connection.responseCode == 200) connection.inputStream else connection.errorStream
            reply.use { it.readBytes().decodeToString() }
        } finally {
            connection.disconnect()
        }
    }
}
