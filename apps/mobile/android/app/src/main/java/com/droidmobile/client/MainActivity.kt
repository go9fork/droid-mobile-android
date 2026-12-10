package com.droidmobile.client

import android.content.Intent
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.view.View
import androidx.core.view.WindowCompat
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(DaemonServicePlugin::class.java)
        registerPlugin(AppNotificationsPlugin::class.java)
        // The bridge captures the launch data while it is created inside super.onCreate.
        LaunchLinks.dropDataIfReplay(intent, savedInstanceState != null)
        super.onCreate(savedInstanceState)
        // Channels exist from the first launch, before the WebView has translated their names.
        NotificationChannels.ensureAll(this)
        excludeFromAutofill()
        applySystemBarAppearance()
    }

    // The window background follows DayNight; keep the status/navigation bar icon
    // appearance in sync when the system switches theme without recreating us.
    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        val night = (newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES
        applySystemBarAppearance(night)
    }

    private fun isNightMode(): Boolean =
        (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES

    private fun applySystemBarAppearance(dark: Boolean = isNightMode()) {
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = !dark
            isAppearanceLightNavigationBars = !dark
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(LaunchLinks.withoutData(intent))
    }

    // The API key and the bridge secret are typed into web inputs; a platform autofill service
    // (Samsung Pass, Google) must neither offer to save them nor fill them.
    private fun excludeFromAutofill() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val mode = View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS
        window.decorView.importantForAutofill = mode
        bridge?.webView?.importantForAutofill = mode
    }
}
