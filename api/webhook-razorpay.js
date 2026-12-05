// api/webhook-razorpay.js
const crypto = require("crypto");
const { getSupabaseAdmin } = require("./_lib/clients");

export const config = {
    api: {
        bodyParser: false
    }
};

async function getRawBody(req) {
    const chunks = [];
    for await (const chunk of req) {
        chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }
    return Buffer.concat(chunks);
}

module.exports = async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    try {
        const rawBody = await getRawBody(req);
        const signature = req.headers["x-razorpay-signature"];
        const eventId = req.headers["x-razorpay-event-id"];

        if (!signature || !process.env.RAZORPAY_WEBHOOK_SECRET) {
            return res.status(400).json({ error: "Missing webhook signature or secret." });
        }

        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
            .update(rawBody)
            .digest("hex");

        const isValid =
            signature.length === expectedSignature.length &&
            crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));

        if (!isValid) {
            return res.status(401).json({ error: "Invalid webhook signature." });
        }

        const payload = JSON.parse(rawBody.toString("utf8"));
        const eventType = payload.event;
        const paymentEntity = payload.payload?.payment?.entity;
        const orderId = paymentEntity?.order_id;
        const paymentId = paymentEntity?.id;

        const supabase = getSupabaseAdmin();

        const uniqueEventKey = eventId || `${eventType}:${paymentId}:${orderId}`;
        const { data: alreadyProcessed } = await supabase
            .from("payment_webhook_events")
            .select("id")
            .eq("event_id", uniqueEventKey)
            .maybeSingle();

        if (alreadyProcessed) {
            return res.status(200).json({ status: "duplicate_ignored" });
        }

        await supabase.from("payment_webhook_events").insert({
            gateway: "razorpay",
            event_id: uniqueEventKey,
            event_type: eventType,
            gateway_order_id: orderId || null
        });

        if (!orderId) {
            return res.status(200).json({ status: "ignored_no_order" });
        }

        if (eventType === "payment.captured" || eventType === "order.paid") {
            await supabase
                .from("contributions")
                .update({
                    gateway_payment_id: paymentId,
                    payment_status: "verified",
                    verified_at: new Date().toISOString()
                })
                .eq("gateway_order_id", orderId)
                .neq("payment_status", "refunded");
        } else if (eventType === "payment.failed") {
            await supabase
                .from("contributions")
                .update({
                    gateway_payment_id: paymentId,
                    payment_status: "failed",
                    failure_reason: paymentEntity?.error_description || "Payment failed"
                })
                .eq("gateway_order_id", orderId)
                .in("payment_status", ["created", "pending"]);
        } else if (eventType === "refund.processed" || eventType === "payment.refunded") {
            await supabase
                .from("contributions")
                .update({
                    payment_status: "refunded"
                })
                .eq("gateway_order_id", orderId);
        }

        return res.status(200).json({ status: "ok" });
    } catch (err) {
        console.error("webhook-razorpay error:", err.message);
        return res.status(500).json({ error: "Webhook processing error" });
    }
};