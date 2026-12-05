// public/js/app.js
(function () {
    const cfg = window.CREATOR_CONFIG;
    let currentCurrency = cfg.defaultCurrency || "INR";
    let selectedAmount = cfg.currencies[currentCurrency].defaultAmount;
    let usdEnabled = false;
    let pollTimer = null;

    const presetGrid = document.getElementById("presetGrid");
    const customInput = document.getElementById("customAmountInput");
    const amountError = document.getElementById("amountErrorMsg");
    const payBtn = document.getElementById("paySubmitBtn");
    const payBtnText = document.getElementById("payBtnText");
    const payBtnSpinner = document.getElementById("payBtnSpinner");
    const usdNoticeBanner = document.getElementById("usdNoticeBanner");

    function initConfigUI() {
        document.getElementById("navBrandTitle").textContent = cfg.creator.navTitle;
        document.getElementById("philosophyTagline").textContent = cfg.creator.tagline;
        document.getElementById("creatorName").textContent = cfg.creator.name;

        if (cfg.creator.profileImage) {
            document.getElementById("navProfileImg").src = cfg.creator.profileImage;
            document.getElementById("cardProfileImg").src = cfg.creator.profileImage;
        }
        if (cfg.creator.bannerImage) {
            document.getElementById("creatorBannerImg").src = cfg.creator.bannerImage;
        }

        const bioEl = document.getElementById("creatorBio");
        bioEl.innerHTML = cfg.creator.bio.map((p) => `<p>${escapeHtml(p)}</p>`).join("");

        const badgesEl = document.getElementById("projectBadgesContainer");
        badgesEl.innerHTML = cfg.projects
            .map((proj) => {
                const isPlaceholder = !proj.url || proj.url.startsWith("#PLACEHOLDER");
                const href = isPlaceholder ? "javascript:void(0)" : proj.url;
                const targetAttrs = isPlaceholder
                    ? `title="Project link coming soon"`
                    : `target="_blank" rel="noopener noreferrer"`;
                return `
          <a
            href="${href}"
            ${targetAttrs}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-50 hover:bg-amber-50 text-slate-700 hover:text-amber-800 border border-slate-200 hover:border-amber-300 transition-all"
          >
            <span>${escapeHtml(proj.badgeIcon || "🚀")}</span>
            <span>${escapeHtml(proj.name)}</span>
            ${!isPlaceholder ? `<span class="text-slate-400 text-[10px]">↗</span>` : ""}
          </a>
        `;
            })
            .join("");

        document.getElementById("footerMainText").textContent = cfg.footer.copyright;
        document.getElementById("footerSubText").textContent = cfg.footer.subtext;
        document.getElementById("footerPlatformBadge").textContent = cfg.footer.platformDisclosure;
    }

    function formatMoney(amount, currency) {
        const num = Number(amount);
        if (isNaN(num)) return "";
        if (currency === "INR") {
            return "₹" + num.toLocaleString("en-IN", { maximumFractionDigits: 2 });
        }
        return "$" + num.toLocaleString("en-US", { maximumFractionDigits: 2 });
    }

    window.setCurrency = function (currency) {
        if (!cfg.currencies[currency]) return;
        currentCurrency = currency;
        const cMeta = cfg.currencies[currency];
        selectedAmount = cMeta.defaultAmount;
        customInput.value = "";
        hideError();

        const btnINR = document.getElementById("btnCurrencyINR");
        const btnUSD = document.getElementById("btnCurrencyUSD");
        if (currency === "INR") {
            btnINR.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all bg-white text-slate-900 shadow-xs";
            btnUSD.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all text-slate-600 hover:text-slate-900";
            usdNoticeBanner.classList.add("hidden");
            document.getElementById("checkoutMethodHint").innerHTML =
                "<strong>INR Checkout:</strong> Supports instant UPI QR scan (GPay, PhonePe, Paytm), UPI apps, NetBanking, and Indian Cards via verified payment gateway.";
        } else {
            btnUSD.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all bg-white text-slate-900 shadow-xs";
            btnINR.className = "px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all text-slate-600 hover:text-slate-900";
            if (!usdEnabled) {
                usdNoticeBanner.classList.remove("hidden");
            }
            document.getElementById("checkoutMethodHint").innerHTML =
                "<strong>USD International Checkout:</strong> Processed via international Visa / Mastercard / Amex through our approved payment gateway.";
        }

        document.getElementById("activeCurrencyLabel").textContent = currency;
        document.getElementById("currencySymbolPrefix").textContent = cMeta.symbol;
        customInput.placeholder = cMeta.placeholder;

        renderPresets();
        updateCTA();
    };

    function renderPresets() {
        const cMeta = cfg.currencies[currentCurrency];
        presetGrid.innerHTML = cMeta.presets
            .map((amt) => {
                const active = selectedAmount === amt && customInput.value === "";
                return `
          <button
            type="button"
            onclick="selectPreset(${amt})"
            class="py-2.5 px-2 rounded-xl font-heading font-bold text-sm border transition-all ${active
                        ? "bg-amber-50 border-amber-500 text-amber-800 ring-2 ring-amber-500/20"
                        : "bg-white border-slate-200 text-slate-700 hover:border-amber-300 hover:bg-amber-50/40"
                    }"
          >
            ${formatMoney(amt, currentCurrency)}
          </button>
        `;
            })
            .join("");
    }

    window.selectPreset = function (amt) {
        selectedAmount = amt;
        customInput.value = "";
        hideError();
        renderPresets();
        updateCTA();
    };

    customInput.addEventListener("input", () => {
        const raw = customInput.value.trim();
        if (raw === "") {
            selectedAmount = cfg.currencies[currentCurrency].defaultAmount;
            hideError();
            renderPresets();
            updateCTA();
            return;
        }
        const parsed = parseFloat(raw);
        selectedAmount = isNaN(parsed) ? 0 : parsed;
        renderPresets();
        validateAmount();
        updateCTA();
    });

    function validateAmount() {
        const cMeta = cfg.currencies[currentCurrency];
        if (!selectedAmount || isNaN(selectedAmount) || selectedAmount <= 0) {
            showError("Please enter a valid positive contribution amount.");
            return false;
        }
        if (selectedAmount < cMeta.min) {
            showError(`Minimum contribution in ${currentCurrency} is ${formatMoney(cMeta.min, currentCurrency)}.`);
            return false;
        }
        if (selectedAmount > cMeta.max) {
            showError(`Maximum single contribution in ${currentCurrency} is ${formatMoney(cMeta.max, currentCurrency)}.`);
            return false;
        }
        hideError();
        return true;
    }

    function showError(msg) {
        amountError.textContent = msg;
        amountError.classList.remove("hidden");
    }

    function hideError() {
        amountError.textContent = "";
        amountError.classList.add("hidden");
    }

    function updateCTA() {
        const cMeta = cfg.currencies[currentCurrency];
        const displayAmt = selectedAmount > 0 ? formatMoney(selectedAmount, currentCurrency) : formatMoney(cMeta.defaultAmount, currentCurrency);
        payBtnText.textContent = `Support with ${displayAmt}`;

        if (currentCurrency === "USD" && !usdEnabled) {
            payBtn.disabled = true;
            payBtnText.textContent = "USD Cards Awaiting Gateway Approval";
        } else {
            payBtn.disabled = false;
        }
    }

    function setLoading(isLoading) {
        payBtn.disabled = isLoading;
        if (isLoading) {
            payBtnSpinner.classList.remove("hidden");
        } else {
            payBtnSpinner.classList.add("hidden");
            updateCTA();
        }
    }

    document.getElementById("supportForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!validateAmount()) return;

        const supporterName = document.getElementById("supporterName").value.trim();
        const supporterMessage = document.getElementById("supporterMessage").value.trim();

        setLoading(true);

        try {
            const res = await fetch("/api/create-order", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    amount: selectedAmount,
                    currency: currentCurrency,
                    supporterName,
                    supporterMessage
                })
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Unable to initialize payment order.");
            }

            if (typeof window.Razorpay === "undefined") {
                throw new Error("Payment checkout script failed to load. Please check your connection and try again.");
            }

            const options = {
                key: data.keyId,
                amount: data.amountSubunits,
                currency: data.currency,
                name: "Prashanth K.S",
                description: "Voluntary Creator Support",
                order_id: data.orderId,
                notes: {
                    supporter_name: supporterName || "Anonymous Supporter",
                    category: "voluntary_contribution"
                },
                theme: {
                    color: "#F59E0B"
                },
                handler: async function (response) {
                    openModalState("pending", { orderId: data.orderId });
                    await verifyWithServer(response, data.orderId);
                },
                modal: {
                    ondismiss: function () {
                        setLoading(false);
                        openModalState("error", {
                            heading: "Payment Cancelled",
                            message: "You closed the payment window before completing the transaction. No contribution was recorded."
                        });
                    }
                }
            };

            const rzp = new window.Razorpay(options);
            rzp.on("payment.failed", function (resp) {
                setLoading(false);
                openModalState("error", {
                    heading: "Payment Failed",
                    message: resp.error?.description || "The payment could not be processed. Please try again."
                });
            });

            rzp.open();
            setLoading(false);
        } catch (err) {
            setLoading(false);
            openModalState("error", {
                heading: "Checkout Unavailable",
                message: err.message
            });
        }
    });

    async function verifyWithServer(rzpResponse, orderId) {
        try {
            const res = await fetch("/api/verify-payment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    razorpay_order_id: rzpResponse.razorpay_order_id,
                    razorpay_payment_id: rzpResponse.razorpay_payment_id,
                    razorpay_signature: rzpResponse.razorpay_signature
                })
            });

            const result = await res.json();

            if (res.ok && result.status === "verified") {
                openModalState("success", result.contribution);
                document.getElementById("supportForm").reset();
                setCurrency(currentCurrency);
                return;
            }

            if (result.status === "pending") {
                startOrderPolling(orderId);
                return;
            }

            openModalState("error", {
                heading: "Verification Failed",
                message: result.error || "We could not verify this payment. If money was debited, it will update automatically once settled."
            });
        } catch (err) {
            startOrderPolling(orderId);
        }
    }

    function startOrderPolling(orderId) {
        let attempts = 0;
        const maxAttempts = 10;
        clearInterval(pollTimer);

        pollTimer = setInterval(async () => {
            attempts++;
            try {
                const res = await fetch(`/api/order-status?orderId=${encodeURIComponent(orderId)}`);
                const data = await res.json();

                if (data.status === "verified") {
                    clearInterval(pollTimer);
                    openModalState("success", data.contribution);
                    document.getElementById("supportForm").reset();
                    setCurrency(currentCurrency);
                } else if (data.status === "failed") {
                    clearInterval(pollTimer);
                    openModalState("error", {
                        heading: "Payment Failed",
                        message: "The payment was declined by the bank or UPI provider."
                    });
                } else if (attempts >= maxAttempts) {
                    clearInterval(pollTimer);
                    document.getElementById("pendingStatusText").textContent =
                        "Your bank is still processing this transaction. Once confirmed by the gateway webhook, your support will automatically appear on the leaderboard.";
                }
            } catch (_) { }
        }, 3000);
    }

    function openModalState(state, payload = {}) {
        const overlay = document.getElementById("paymentModalOverlay");
        const sSuccess = document.getElementById("modalStateSuccess");
        const sPending = document.getElementById("modalStatePending");
        const sError = document.getElementById("modalStateError");

        sSuccess.classList.add("hidden");
        sPending.classList.add("hidden");
        sError.classList.add("hidden");

        if (state === "success") {
            document.getElementById("receiptAmount").textContent = formatMoney(payload.amount, payload.currency);
            document.getElementById("receiptName").textContent = payload.displayName || "Anonymous Supporter";
            document.getElementById("receiptRef").textContent = payload.referenceId || "Verified";
            document.getElementById("receiptDate").textContent = payload.verifiedAt
                ? new Date(payload.verifiedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
                : new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

            const msgRow = document.getElementById("receiptMessageRow");
            if (payload.message) {
                document.getElementById("receiptMessage").textContent = `"${payload.message}"`;
                msgRow.classList.remove("hidden");
            } else {
                msgRow.classList.add("hidden");
            }
            sSuccess.classList.remove("hidden");
        } else if (state === "pending") {
            document.getElementById("pendingOrderRef").textContent = payload.orderId ? `Order: ${payload.orderId}` : "";
            sPending.classList.remove("hidden");
        } else {
            document.getElementById("errorModalHeading").textContent = payload.heading || "Payment Not Completed";
            document.getElementById("errorModalMessage").textContent = payload.message || "Please try again.";
            sError.classList.remove("hidden");
        }

        overlay.classList.remove("hidden");
    }

    window.closePaymentModal = function () {
        clearInterval(pollTimer);
        document.getElementById("paymentModalOverlay").classList.add("hidden");
    };

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    async function checkGatewayCapabilities() {
        try {
            const res = await fetch("/api/order-status?capabilities=1");
            if (res.ok) {
                const data = await res.json();
                usdEnabled = Boolean(data.usdEnabled);
            }
        } catch (_) {
            usdEnabled = false;
        }
        setCurrency(currentCurrency);
    }

    initConfigUI();
    checkGatewayCapabilities();
})();