pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
        // The ZKPassport SDK and its prover
        maven("https://jitpack.io")
    }
}

rootProject.name = "zkpassport-sdk-example"
include(":app")
