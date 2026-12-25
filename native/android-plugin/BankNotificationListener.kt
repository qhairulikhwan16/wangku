package com.wangku.app

import android.app.Notification
import android.content.Context
import android.content.Intent
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

/**
 * WangKu Native On-Device Bank Notification Listener (Android)
 * - Hanya mendengar senarai putih (whitelist) app bank/e-dompet Malaysia.
 * - Penapis Anti-OTP / Anti-TAC / Anti-CVV menyekat mesej sensitif SEBELUM disimpan.
 * - 100% diproses di dalam telefon pengguna (tiada data dihantar ke pelayan luar).
 */
class BankNotificationListener : NotificationListenerService() {

    companion object {
        const val ACTION_BANK_NOTIF = "com.wangku.app.BANK_NOTIF"
        const val PREFS_NAME = "wangku_bank_queue"
        const val KEY_QUEUE = "pending_json"

        // Senarai putih aplikasi bank & e-dompet Malaysia sahaja
        private val BANK_APPS = mapOf(
            "com.maybank2u.life" to "MAE",
            "my.com.maybank2u.m2umobile" to "Maybank2u",
            "com.cimbmalaysia.octo" to "CIMB OCTO",
            "com.cimb.cimbclicks" to "CIMB Clicks",
            "my.com.tngdigital.ewallet" to "TnG eWallet",
            "com.gxbank.app" to "GXBank",
            "my.com.myboost" to "Boost",
            "com.bankislam.bimbmobile" to "Bank Islam",
            "com.rhbgroup.rhbmobilebanking" to "RHB",
            "com.pbb.pbengage" to "Public Bank",
            "com.grabtaxi.passenger" to "GrabPay",
            "com.shopee.my" to "ShopeePay"
        )

        // Penapis sekuriti keras: JANGAN sesekali simpan OTP / TAC / PAC / CVV / PIN
        private val SENSITIVE_RE = Regex(
            "\\b(otp|tac|pac|cvv|cvc|pin|passcode|password|kata laluan|kod pengesahan|verification code|security code|one[- ]?time|do not share|jangan kongsi|authori[sz]ation code|secure2u approve)\\b",
            RegexOption.IGNORE_CASE
        )

        private val RM_RE = Regex("(?:RM|MYR)\\s*[0-9]+", RegexOption.IGNORE_CASE)
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val source = BANK_APPS[sbn.packageName] ?: return
        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString().orEmpty()
        val body = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()
            ?: extras.getCharSequence(Notification.EXTRA_TEXT)?.toString().orEmpty()
        val combined = "$title $body".trim()

        if (combined.isBlank()) return
        if (SENSITIVE_RE.containsMatchIn(combined)) return // Sekat OTP/TAC serta-merta!
        if (!RM_RE.containsMatchIn(combined)) return       // Abaikan notifikasi promosi tanpa RM

        // Simpan dalam baris gilir tempatan supaya tidak hilang jika app ditutup
        enqueueLocal(applicationContext, source, combined.take(220))

        // Hantar terus ke aktiviti WangKu jika sedang dibuka
        val intent = Intent(ACTION_BANK_NOTIF).apply {
            setPackage(packageName)
            putExtra("source", source)
            putExtra("text", combined.take(220))
        }
        sendBroadcast(intent)
    }

    private fun enqueueLocal(ctx: Context, source: String, text: String) {
        val prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val arr = try { JSONArray(prefs.getString(KEY_QUEUE, "[]")) } catch (_: Exception) { JSONArray() }
        val obj = JSONObject().apply {
            put("source", source)
            put("text", text)
            put("ts", System.currentTimeMillis())
        }
        arr.put(obj)
        // Hadkan maksimum 50 item menunggu
        while (arr.length() > 50) arr.remove(0)
        prefs.edit().putString(KEY_QUEUE, arr.toString()).apply()
    }
}
