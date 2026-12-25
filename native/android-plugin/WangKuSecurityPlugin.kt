package com.wangku.app

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.provider.Settings
import android.view.WindowManager
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONArray
import org.json.JSONObject

/**
 * WangKu Native Security Plugin (Android)
 * 1. Mengaktifkan FLAG_SECURE (Anti-Screenshot & kabur Recent Apps).
 * 2. Membuka tetapan Akses Notifikasi Android dalam 1 ketikan.
 * 3. Menyalurkan notifikasi bank setempat terus ke WebView WangKu (luar talian).
 */
@CapacitorPlugin(name = "WangKuSecurity")
class WangKuSecurityPlugin : Plugin() {

    private var receiver: BroadcastReceiver? = null

    override fun load() {
        super.load()
        // Aktifkan Anti-Screenshot & lindungi pratonton Recent Apps
        activity?.runOnUiThread {
            activity?.window?.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        }

        receiver = object : BroadcastReceiver() {
            override fun onReceive(context: Context?, intent: Intent?) {
                val source = intent?.getStringExtra("source") ?: return
                val text = intent.getStringExtra("text") ?: return
                forwardToWeb(source, text)
            }
        }
        val filter = IntentFilter(BankNotificationListener.ACTION_BANK_NOTIF)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            context.registerReceiver(receiver, filter)
        }
        flushQueued()
    }

    override fun handleOnResume() {
        super.handleOnResume()
        flushQueued()
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        try { receiver?.let { context.unregisterReceiver(it) } } catch (_: Exception) {}
    }

    private fun forwardToWeb(source: String, text: String) {
        val jsPayload = JSONObject().apply {
            put("source", source)
            put("text", text)
        }.toString()
        bridge?.eval("window.dispatchEvent(new CustomEvent('wangku:bank-notif',{detail:$jsPayload}));", null)
    }

    private fun flushQueued() {
        val prefs = context.getSharedPreferences(BankNotificationListener.PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(BankNotificationListener.KEY_QUEUE, "[]") ?: "[]"
        val arr = try { JSONArray(raw) } catch (_: Exception) { JSONArray() }
        if (arr.length() == 0) return
        prefs.edit().putString(BankNotificationListener.KEY_QUEUE, "[]").apply()
        for (i in 0 until arr.length()) {
            val o = arr.optJSONObject(i) ?: continue
            forwardToWeb(o.optString("source", "Bank"), o.optString("text", ""))
        }
    }

    @PluginMethod
    fun openNotificationSettings(call: PluginCall) {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        context.startActivity(intent)
        call.resolve()
    }

    @PluginMethod
    fun drainQueuedNotifications(call: PluginCall) {
        val prefs = context.getSharedPreferences(BankNotificationListener.PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(BankNotificationListener.KEY_QUEUE, "[]") ?: "[]"
        prefs.edit().putString(BankNotificationListener.KEY_QUEUE, "[]").apply()
        val res = JSObject()
        res.put("items", JSArray(raw))
        call.resolve(res)
    }
}
