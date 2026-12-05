// api/_lib/clients.js
const Razorpay = require("razorpay");
const { createClient } = require("@supabase/supabase-js");

function getRazorpayClient() {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
        throw new Error("Payment gateway credentials are not configured on the server.");
    }
    return new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
    });
}

function getSupabaseAdmin() {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
        throw new Error("Database credentials are not configured on the server.");
    }
    return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false }
    });
}

// Fetch live USD -> INR rate with documented fallback
async function getUsdToInrRate() {
    try {
        const res = await fetch("https://open.er-api.com/v6/latest/USD");
        if (res.ok) {
            const data = await res.json();
            if (data && data.rates && typeof data.rates.INR === "number") {
                return Number(data.rates.INR.toFixed(6));
            }
        }
    } catch (_) {
        // Fallback to configured rate if external FX API is unreachable
    }
    return Number(process.env.FALLBACK_USD_INR_RATE || 84.0);
}

module.exports = {
    getRazorpayClient,
    getSupabaseAdmin,
    getUsdToInrRate
};