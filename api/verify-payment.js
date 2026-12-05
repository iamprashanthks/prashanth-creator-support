// api/verify-payment.js
const crypto = require("crypto");
const { getRazorpayClient, getSupabaseAdmin } = require("./_lib/clients");

module.exports = async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ error: "Missing payment verification parameters." });
        }

        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest("hex");

        const sigValid =
            expectedSignature.length === String(razorpay_signature).length &&
            crypto.timingSafeEqual(
                Buffer.from(expectedSignature, "utf8"),
                Buffer.from(String(razorpay_signature), "utf8")
            );

        if (!sigValid) {
            return res.status(400).json({ error: "Invalid payment signature." });
        }

        const razorpay = getRazorpayClient();
        const supabase = getSupabaseAdmin();

        const payment = await razorpay.payments.fetch(razorpay_payment_id);
        if (payment.order_id !== razorpay_order_id) {
            return res.status(400).json({ error: "Order ID mismatch." });
        }

        const { data: existing, error: fetchErr } = await supabase
            .from("contributions")
            .select("*")
            .eq("gateway_order_id", razorpay_order_id)
            .single();

        if (fetchErr || !existing) {
            return res.status(404).json({ error: "Contribution order not found." });
        }

        const expectedSubunits = Math.round(Number(existing.amount) * 100);
        if (payment.amount !== expectedSubunits || payment.currency !== existing.currency) {
            return res.status(400).json({ error: "Amount or currency mismatch detected." });
        }

        if (payment.status === "captured") {
            const verifiedAt = existing.verified_at || new Date().toISOString();

            await supabase
                .from("contributions")
                .update({
                    gateway_payment_id: razorpay_payment_id,
                    payment_status: "verified",
                    verified_at: verifiedAt
                })
                .eq("gateway_order_id", razorpay_order_id);

            return res.status(200).json({
                status: "verified",
                contribution: {
                    amount: existing.amount,
                    currency: existing.currency,
                    displayName: existing.supporter_display_name,
                    message: existing.supporter_message,
                    referenceId: razorpay_payment_id,
                    verifiedAt
                }
            });
        }

        if (payment.status === "authorized" || payment.status === "created") {
            await supabase
                .from("contributions")
                .update({
                    gateway_payment_id: razorpay_payment_id,
                    payment_status: "pending"
                })
                .eq("gateway_order_id", razorpay_order_id);

            return res.status(200).json({ status: "pending" });
        }

        return res.status(400).json({
            status: "failed",
            error: `Payment status is ${payment.status}.`
        });
    } catch (err) {
        console.error("verify-payment error:", err.message);
        return res.status(500).json({ error: "Payment verification failed." });
    }
};