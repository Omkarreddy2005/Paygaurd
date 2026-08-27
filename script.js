const state = {
    token: localStorage.getItem("payguardToken") || "",
    email: localStorage.getItem("payguardEmail") || "",
    accounts: []
};

const $ = (selector) => document.querySelector(selector);

const currency = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
});

function setBusy(form, busy) {
    form.querySelectorAll("button, input, select").forEach((element) => {
        element.disabled = busy;
    });
}

function showToast(message, type = "success") {
    const toast = $("#toast");
    if (!toast) {
        return;
    }

    toast.textContent = message;
    toast.className = `toast show ${type}`;
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => {
        toast.className = "toast";
    }, 3600);
}

async function api(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (state.token) {
        headers.Authorization = `Bearer ${state.token}`;
    }

    const response = await fetch(path, {
        ...options,
        headers
    });

    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

    if (!response.ok) {
        const message = body?.error || body?.message || body || `Request failed with ${response.status}`;
        throw new Error(message);
    }

    return body;
}

function toggleViews() {
    const signedIn = Boolean(state.token);
    const unauthenticatedView = $("#unauthenticatedView");
    const authenticatedView = $("#authenticatedView");

    if (unauthenticatedView && authenticatedView) {
        unauthenticatedView.style.display = signedIn ? "none" : "";
        authenticatedView.style.display = signedIn ? "" : "none";
    }
}
async function updateNavForRole() {
    const adminLink = document.querySelector('a[href="/admin.html"]');
    if (!adminLink) return;

    try {
        // This is a lightweight endpoint to get the current user's role
        const { role } = await api("/auth/role");
        adminLink.style.display = role === "ADMIN" ? "" : "none";
    } catch (e) {
        // If the check fails for any reason, hide the link to be safe
        adminLink.style.display = "none";
    }
}

function updateSession() {
    const signedIn = Boolean(state.token);
    const sessionEmail = $("#sessionEmail");
    const authStatus = $("#authStatus");
    const logoutBtn = $("#logoutBtn");

    if (sessionEmail) {
        sessionEmail.textContent = signedIn ? state.email : "Not signed in";
    }

    if (authStatus) {
        authStatus.textContent = signedIn ? "Authenticated" : "Signed out";
    }

    if (logoutBtn) {
        logoutBtn.disabled = !signedIn;
    }

    if (signedIn) {
        updateNavForRole();
    }
    toggleViews();
}

function requireAuth() {
    // This function is no longer needed in the same way,
    // but we'll keep it in case some pages remain protected.
    // The new logic is handled by toggleViews().
    if (document.body.dataset.authRequired === "true" && !state.token) {
        // On a protected page like admin.html, redirect if not logged in.
        window.location.assign("/");
    }
}

function setLastAction(value) {
    const lastAction = $("#lastAction");
    if (lastAction) {
        lastAction.textContent = value;
    }
}

function renderAccounts(accounts) {
    const tbody = $("#accountsTable");
    if (!tbody) {
        return;
    }

    if (!accounts.length) {
        tbody.innerHTML = `<tr><td colspan="4">No accounts found.</td></tr>`;
    } else {
        tbody.innerHTML = accounts.map((account) => {
            const status = account.status || (account.active ? "ACTIVE" : "INACTIVE");
            const statusClass = status === "FROZEN" ? "frozen" : "active";
            return `
                <tr>
                    <td>${escapeHtml(account.accountNumber || "")}</td>
                    <td>${escapeHtml(account.holderName || "")}</td>
                    <td>${currency.format(Number(account.balance || 0))}</td>
                    <td><span class="badge ${statusClass}">${escapeHtml(status)}</span></td>
                </tr>
            `;
        }).join("");
    }

    const total = accounts.reduce((sum, account) => sum + Number(account.balance || 0), 0);
    const active = accounts.filter((account) => account.status !== "FROZEN").length;
    const frozen = accounts.filter((account) => account.status === "FROZEN").length;

    if ($("#totalBalance")) {
        $("#totalBalance").textContent = currency.format(total);
    }
    if ($("#activeAccounts")) {
        $("#activeAccounts").textContent = String(active);
    }
    if ($("#frozenAccounts")) {
        $("#frozenAccounts").textContent = String(frozen);
    }
}

async function refreshAccounts() {
    if (!state.token || !$("#accountsTable")) {
        return;
    }

    try {
        state.accounts = await api("/accounts");
        renderAccounts(state.accounts);
        setLastAction("Accounts loaded");
    } catch (error) {
        showToast(error.message, "error");
    }
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function installAuth() {
    const registerForm = $("#registerForm");
    const loginForm = $("#loginForm");

    if (registerForm) {
        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            setBusy(form, true);

            try {
                await api("/auth/register", {
                    method: "POST",
                    body: JSON.stringify({
                        username: $("#registerUsername").value.trim(),
                        email: $("#registerEmail").value.trim(),
                        password: $("#registerPassword").value
                    })
                });

                $("#loginEmail").value = $("#registerEmail").value.trim();
                $("#loginPassword").value = $("#registerPassword").value;
                form.reset();
                showToast("User registered. Login is ready.");
            } catch (error) {
                showToast(error.message, "error");
            } finally {
                setBusy(form, false);
            }
        });
    }

    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            setBusy(form, true);

            try {
                const email = $("#loginEmail").value.trim();
                const result = await api("/auth/login", {
                    method: "POST",
                    body: JSON.stringify({
                        email,
                        password: $("#loginPassword").value
                    })
                });

                state.token = result.token;
                state.email = email;
                localStorage.setItem("payguardToken", state.token);
                localStorage.setItem("payguardEmail", state.email);
                showToast("Logged in successfully.");
                updateSession();
                
                if (result.role === "ADMIN") {
                    window.setTimeout(() => window.location.assign("/admin.html"), 500);
                } else {
                    // For customers, just refresh the view and accounts
                    await refreshAccounts();
                }
            } catch (error) {
                showToast(error.message, "error");
            } finally {
                setBusy(form, false);
            }
        });
    }

    const logoutBtn = $("#logoutBtn");
    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            state.token = "";
            state.email = "";
            state.accounts = [];
            localStorage.removeItem("payguardToken");
            localStorage.removeItem("payguardEmail");
            updateSession();
            showToast("Logged out.");
            window.location.reload(); // Reload the page to show the login view
        });
    }
}

function installAccounts() {
    const refreshBtn = $("#refreshAccountsBtn");
    const accountForm = $("#accountForm");

    if (refreshBtn) {
        refreshBtn.addEventListener("click", refreshAccounts);
    }

    if (accountForm) {
        accountForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            setBusy(form, true);

            try {
                await api("/accounts", {
                    method: "POST",
                    body: JSON.stringify({
                        accountNumber: $("#accountNumber").value.trim(),
                        holderName: $("#holderName").value.trim(),
                        balance: Number($("#openingBalance").value),
                        status: "ACTIVE",
                        active: true
                    })
                });

                form.reset();
                $("#openingBalance").value = "1000";
                showToast("Account created.");
                setLastAction("Account created");
                await refreshAccounts();
            } catch (error) {
                showToast(error.message, "error");
            } finally {
                setBusy(form, false);
            }
        });
    }
}

function installTransactions() {
    const form = $("#transactionForm");
    const type = $("#transactionType");
    const targetLabel = $("#targetAccountLabel");
    const targetInput = $("#targetAccountId");

    if (!form || !type || !targetLabel || !targetInput) {
        return;
    }

    function syncType() {
        const isTransfer = type.value === "TRANSFER";
        targetLabel.classList.toggle("hidden", !isTransfer);
        targetInput.required = isTransfer;
        if (!isTransfer) {
            targetInput.value = "";
        }
    }

    type.addEventListener("change", syncType);
    syncType();

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        setBusy(form, true);

        try {
            const transactionType = type.value;
            await api("/transactions", {
                method: "POST",
                body: JSON.stringify({
                    sourceAccountId: $("#sourceAccountId").value.trim(),
                    targetAccountId: transactionType === "TRANSFER" ? targetInput.value.trim() : null,
                    amount: Number($("#transactionAmount").value),
                    type: transactionType
                })
            });

            form.reset();
            type.value = "DEPOSIT";
            syncType();
            showToast("Transaction completed.");
            setLastAction(transactionType);
            await refreshAccounts();
        } catch (error) {
            showToast(error.message, "error");
        } finally {
            setBusy(form, false);
        }
    });
}

function installAdmin() {
    const freezeForm = $("#freezeForm");

    if (freezeForm) {
        freezeForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const action = event.submitter?.dataset.action || "freeze";
            const accountNumber = $("#freezeAccountNumber").value.trim();

            try {
                const result = await api(`/admin/${action}/${encodeURIComponent(accountNumber)}`, {
                    method: "PUT"
                });
                $("#adminOutput").textContent = result;
                showToast(result);
            } catch (error) {
                $("#adminOutput").textContent = error.message;
                showToast(error.message, "error");
            }
        });
    }

    if ($("#loadUsersBtn")) {
        $("#loadUsersBtn").addEventListener("click", () => loadAdminData("/admin/users"));
    }
    if ($("#loadTransactionsBtn")) {
        $("#loadTransactionsBtn").addEventListener("click", () => loadAdminData("/admin/transactions"));
    }
    if ($("#loadAdminAccountsBtn")) {
        $("#loadAdminAccountsBtn").addEventListener("click", () => loadAdminData("/admin/accounts"));
    }
}

async function loadAdminData(path) {
    try {
        const result = await api(path);
        $("#adminOutput").textContent = JSON.stringify(result, null, 2);
    } catch (error) {
        $("#adminOutput").textContent = error.message;
        showToast(error.message, "error");
    }
}

requireAuth();
updateSession();
installAuth();
installAccounts();
installTransactions();
installAdmin();
refreshAccounts();
