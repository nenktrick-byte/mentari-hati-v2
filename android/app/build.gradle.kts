plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.google.services)
    alias(libs.plugins.firebase.crashlytics)
}

android {
    namespace = "com.autadastudio.mentarihati"
    compileSdk = 35

    signingConfigs {
        create("release") {
            // Nilai diambil dari local.properties untuk keamanan
            storeFile = file(project.findProperty("RELEASE_STORE_FILE") ?: "keystore.jks")
            storePassword = project.findProperty("RELEASE_STORE_PASSWORD")?.toString()
            keyAlias = project.findProperty("RELEASE_KEY_ALIAS")?.toString()
            keyPassword = project.findProperty("RELEASE_KEY_PASSWORD")?.toString()
        }
    }

    defaultConfig {
        applicationId = "com.autadastudio.mentarihati"
        minSdk = 26
        targetSdk = 35
        versionCode = 6
        versionName = "1.0.1"

        // ================================================================
        // BASE URL — ganti nilai ini jika domain berubah, lalu build ulang
        // ================================================================
        buildConfigField("String", "BASE_URL", "\"https://bkmz.my.id/mh/\"")

        // ================================================================
        // GOOGLE SIGN-IN WEB CLIENT ID
        // Ambil dari: Firebase Console → Auth → Sign-in method → Google
        //             → Web SDK configuration → Web client ID
        // ================================================================
        buildConfigField("String", "GOOGLE_WEB_CLIENT_ID", "\"869454097696-1o26un05i6a4b6g4kausrtvtrvadhq7o.apps.googleusercontent.com\"")

        // Notification channel ID
        buildConfigField("String", "NOTIFICATION_CHANNEL_ID", "\"mentari_hati_channel\"")
    }

    buildTypes {
        debug {
            isDebuggable = true
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            signingConfig = signingConfigs.getByName("release")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    buildFeatures {
        viewBinding = true
        buildConfig  = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }

    kotlinOptions {
        jvmTarget = "11"
    }
}

dependencies {
    // AndroidX core
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.material)
    implementation(libs.androidx.constraintlayout)
    implementation(libs.androidx.swiperefreshlayout)
    implementation(libs.androidx.lifecycle.vm)
    implementation(libs.androidx.lifecycle.runtime)
    implementation(libs.kotlinx.coroutines)
    implementation(libs.androidx.splashscreen)
    implementation(libs.androidx.webkit)
    implementation(libs.androidx.activity.ktx)
    implementation(libs.androidx.fragment.ktx)

    // Firebase — semua versi dikelola BOM
    implementation(platform(libs.firebase.bom))
    implementation(libs.firebase.auth)
    implementation(libs.firebase.firestore)
    implementation(libs.firebase.messaging)
    implementation(libs.firebase.analytics)
    implementation(libs.firebase.crashlytics)
    implementation(libs.firebase.remoteconfig)

    // Google Sign-In (Credential Manager — pendekatan modern 2024+)
    implementation(libs.credentials)
    implementation(libs.credentials.play.services)
    implementation(libs.googleid)

    // In-App Update
    implementation(libs.play.app.update)
}
