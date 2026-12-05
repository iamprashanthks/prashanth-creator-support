// public/js/leaderboard.js
(async function () {
    const loadingEl = document.getElementById("leaderboardLoading");
    const emptyEl = document.getElementById("leaderboardEmpty");
    const errorEl = document.getElementById("leaderboardError");
    const listEl = document.getElementById("leaderboardList");

    function formatContribution(item) {
        if (item.primary_currency === "USD") {
            const usdStr = "$" + Number(item.primary_amount).toLocaleString("en-US", { maximumFractionDigits: 2 });
            const inrStr = "₹" + Math.round(Number(item.total_inr_equivalent)).toLocaleString("en-IN");
            return `${usdStr} <span class="text-xs font-normal text-slate-400">(~${inrStr})</span>`;
        }
        return "₹" + Number(item.primary_amount).toLocaleString("en-IN", { maximumFractionDigits: 2 });
    }

    function getRankBadge(rank) {
        if (rank === 1) {
            return `<div class="w-10 h-10 rounded-full bg-amber-100 border border-amber-300 text-amber-800 font-heading font-extrabold text-base flex items-center justify-center flex-shrink-0">🥇</div>`;
        }
        if (rank === 2) {
            return `<div class="w-10 h-10 rounded-full bg-slate-100 border border-slate-300 text-slate-700 font-heading font-extrabold text-base flex items-center justify-center flex-shrink-0">🥈</div>`;
        }
        if (rank === 3) {
            return `<div class="w-10 h-10 rounded-full bg-orange-100 border border-orange-300 text-orange-800 font-heading font-extrabold text-base flex items-center justify-center flex-shrink-0">🥉</div>`;
        }
        return `<div class="w-10 h-10 rounded-full bg-slate-50 border border-slate-200 text-slate-500 font-heading font-bold text-sm flex items-center justify-center flex-shrink-0">#${rank}</div>`;
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    try {
        const res = await fetch("/api/leaderboard");
        if (!res.ok) throw new Error("Failed to fetch leaderboard");
        const { supporters } = await res.json();

        loadingEl.classList.add("hidden");

        if (!supporters || supporters.length === 0) {
            emptyEl.classList.remove("hidden");
            return;
        }

        listEl.innerHTML = supporters
            .map((s) => {
                const isTop3 = s.rank <= 3;
                const dateLabel = s.last_supported_at
                    ? new Date(s.last_supported_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
                    : "";
                return `
          <article class="bg-white rounded-2xl border ${s.rank === 1 ? "border-amber-300 shadow-sm ring-1 ring-amber-400/20" : "border-slate-200/90 shadow-2xs"
                    } p-4 sm:p-5 flex items-start justify-between gap-3.5 transition-all">
            <div class="flex items-start gap-3.5 min-w-0">
              ${getRankBadge(s.rank)}
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h2 class="font-heading font-bold text-slate-900 text-sm sm:text-base truncate">
                    ${escapeHtml(s.display_name || "Anonymous Supporter")}
                  </h2>
                  ${isTop3
                        ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-amber-50 text-amber-700 border border-amber-200">Top Supporter</span>`
                        : ""
                    }
                </div>
                ${s.latest_message
                        ? `<p class="text-xs sm:text-sm text-slate-600 mt-1 break-words">"${escapeHtml(s.latest_message)}"</p>`
                        : ""
                    }
                <p class="text-[11px] text-slate-400 mt-1.5">
                  ${s.contribution_count > 1 ? `${s.contribution_count} contributions &bull; ` : ""}Last supported ${dateLabel}
                </p>
              </div>
            </div>

            <div class="text-right flex-shrink-0">
              <div class="font-heading font-extrabold text-base sm:text-lg text-slate-900">
                ${formatContribution(s)}
              </div>
            </div>
          </article>
        `;
            })
            .join("");

        listEl.classList.remove("hidden");
    } catch (err) {
        loadingEl.classList.add("hidden");
        errorEl.classList.remove("hidden");
    }
})();