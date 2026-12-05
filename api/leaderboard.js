// api/leaderboard.js
const { getSupabaseAdmin } = require("./_lib/clients");

module.exports = async function handler(req, res) {
    if (req.method !== "GET") {
        return res.status(405).json({ error: "Method not allowed" });
    }

    try {
        const supabase = getSupabaseAdmin();
        const { data, error } = await supabase
            .from("public_supporters_leaderboard")
            .select("rank, display_name, primary_amount, primary_currency, total_inr_equivalent, contribution_count, latest_message, last_supported_at");

        if (error) {
            throw error;
        }

        res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=30");
        return res.status(200).json({ supporters: data || [] });
    } catch (err) {
        console.error("leaderboard error:", err.message);
        return res.status(500).json({ error: "Failed to load supporters leaderboard." });
    }
};