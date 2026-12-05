// api/order-status.js
const { getSupabaseAdmin } = require("./_lib/clients");

module.exports = async function handler(req, res) {
    if (req.method !== "GET") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    if (req.query.capabilities === "1") {
        return res.status(200).json({
            usdEnabled: process.env.ENABLE_USD_PAYMENTS === "true"
        });
    }

    const orderId = String(req.query.orderId || "").trim();
    if (!orderId) {
        return res.status(400).json({ error: "Missing orderId" });
    }

    try {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase
            .from("contributions")
            .select("amount, currency, supporter_display_name, supporter_message, payment_status, gateway_payment_id, verified_at")
            .eq("gateway_order_id", orderId)
            .single();

        if (error || !data) {
            return res.status(404).json({ error: "Order not found" });
        }

        if (data.payment_status === "verified") {
            return res.status(200).json({
                status: "verified",
                contribution: {
                    amount: data.amount,
                    currency: data.currency,
                    displayName: data.supporter_display_name,
                    message: data.supporter_message,
                    referenceId: data.gateway_payment_id,
                    verifiedAt: data.verified_at
                }
            });
        }

        return res.status(200).json({ status: data.payment_status });
    } catch (err) {
        return res.status(500).json({ error: "Unable to check order status" });
    }
};