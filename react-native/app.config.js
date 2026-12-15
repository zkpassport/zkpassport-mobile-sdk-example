module.exports = {
  expo: {
    name: "SDK Host RN",
    slug: "zkpassport-sdk-react-native-host",
    version: "1.0.0",
    orientation: "portrait",
    ios: {
      bundleIdentifier: "app.zkpassport.sdk-rn-host",
      appleTeamId: "YL5MS3Z639",
      infoPlist: {
        // The example server on the Mac speaks plain HTTP
        NSAppTransportSecurity: { NSAllowsLocalNetworking: true },
        NSLocalNetworkUsageDescription: "Connects to the example server on your Mac.",
      },
    },
    android: { package: "app.zkpassport.sdkrnhost" },
    plugins: [
      "@zkpassport/react-native",
      [
        "expo-build-properties",
        {
          android: {
            minSdkVersion: 26,
            // The SDK's Rust library is built for 64-bit ARM only
            buildArchs: ["arm64-v8a"],
            enableMinifyInReleaseBuilds: true,
            usesCleartextTraffic: true,
          },
        },
      ],
    ],
  },
}
