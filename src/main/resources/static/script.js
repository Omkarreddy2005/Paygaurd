const state = {
    token: localStorage.getItem("payguardToken") || "",
    email: localStorage.getItem("payguardEmail") || "",
    role: localStorage.getItem("payguardRole") || "",
    accounts: [],
    accountsRequest: null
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
    const headers = { Accept: "application/json", ...(options.headers || {}) };

    if (options.body) {
        headers["Content-Type"] = "application/json";
    }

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
        if (response.status === 401 || response.status === 403) {
            state.token = "";
            localStorage.removeItem("payguardToken");
        }
        throw new Error(message);
    }

    return body;
}

function updateSession() {
    const signedIn = Boolean(state.token);
    const sessionEmail = $("#sessionEmail");
    const authStatus = $("#authStatus");
    const logoutBtn = $("#logoutBtn");
    const welcomeMessage = $("#welcomeMessage");

    if (sessionEmail) {
        sessionEmail.textContent = signedIn ? state.email : "Not signed in";
    }

    if (authStatus) {
        authStatus.textContent = signedIn ? "Authenticated" : "Signed out";
    }

    if (logoutBtn) {
        logoutBtn.disabled = !signedIn;
    }

    if (welcomeMessage) {
        welcomeMessage.textContent = signedIn ? `Welcome back${state.email ? `, ${state.email.split("@")[0]}` : ""}` : "Welcome back";
    }
}

function requireAuth() {
    const protectedPage = document.body.dataset.authRequired === "true";
    if (protectedPage && !state.token) {
        window.location.replace("/login");
    }

    if (document.body.dataset.page === "admin" && state.role !== "ADMIN") {
        window.location.replace("/dashboard");
    }
}

function applyRoleAccess() {
    const isAdmin = state.role === "ADMIN";
    document.querySelectorAll('a[href="/admin"], a[href="/admin.html"], [data-admin-only="true"]')
        .forEach((element) => element.classList.toggle("hidden", !isAdmin));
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
    if ($("#maskedAccountNumber")) {
        const first = accounts[0]?.accountNumber || "";
        $("#maskedAccountNumber").textContent = first ? first.replace(/\d(?=\d{4})/g, "*") : "—";
    }
    if ($("#accountStatus")) {
        $("#accountStatus").textContent = accounts[0]?.status || "ACTIVE";
    }
}

async function refreshAccounts() {
    if (!state.token || !$("#accountsTable")) {
        return;
    }

    if (state.accountsRequest) {
        return state.accountsRequest;
    }

    state.accountsRequest = api("/accounts")
        .then((accounts) => {
            state.accounts = accounts;
            renderAccounts(accounts);
            setLastAction("Accounts loaded");
        })
        .catch((error) => showToast(error.message, "error"))
        .finally(() => {
            state.accountsRequest = null;
        });

    return state.accountsRequest;
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

const recentTransactionStorageKey = "payguardRecentTransactions";

function getRecentTransactions() {
    try {
        return JSON.parse(localStorage.getItem(recentTransactionStorageKey) || "[]");
    } catch (error) {
        return [];
    }
}

function saveRecentTransactions(entries) {
    localStorage.setItem(recentTransactionStorageKey, JSON.stringify(entries.slice(0, 8)));
}

function renderRecentTransactions() {
    const list = $("#transactionHistoryList");
    if (!list) {
        return;
    }

    const items = getRecentTransactions();
    if (!items.length) {
        list.innerHTML = '<li class="empty-item">No recent transactions yet.</li>';
        return;
    }

    list.innerHTML = items.map((item) => `
        <li class="history-item">
            <div>
                <strong>${escapeHtml(item.type)}</strong>
                <span>${escapeHtml(item.time)}</span>
            </div>
            <div class="history-meta">
                <span>${escapeHtml(item.from || "-")}</span>
                <strong class="${item.amount >= 0 ? "positive" : "negative"}">${item.amount >= 0 ? "+" : "-"}${currency.format(Math.abs(Number(item.amount || 0)))}</strong>
            </div>
        </li>
    `).join("");
}

function renderProfile() {
    const emailNode = $("#profileEmail");
    const nameNode = $("#profileName");
    const roleNode = $("#profileRole");
    if (emailNode) {
        emailNode.textContent = state.email || "Not signed in";
    }
    if (nameNode) {
        nameNode.textContent = state.email ? state.email.split("@")[0] : "Guest User";
    }
    if (roleNode) {
        roleNode.textContent = state.role || (state.email ? "Customer" : "Guest");
    }
}

function wireJourneyLinks() {
    document.querySelectorAll(".journey-card[data-link]").forEach((button) => {
        button.addEventListener("click", () => {
            window.location.assign(button.dataset.link);
        });
    });
}

function installAuth() {
    const registerForm = $("#registerForm");
    const loginForm = $("#loginForm");

    if (registerForm) {
        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const password = $("#registerPassword").value;
            if (password !== $("#registerConfirmPassword").value) {
                showToast("Passwords do not match.", "error");
                $("#registerConfirmPassword").focus();
                return;
            }
            setBusy(form, true);

            try {
                await api("/auth/register", {
                    method: "POST",
                    body: JSON.stringify({
                        username: $("#registerUsername").value.trim(),
                        email: $("#registerEmail").value.trim(),
                        password
                    })
                });

                const fullName = $("#registerFullName") ? $("#registerFullName").value.trim() : "";
                if (fullName) {
                    localStorage.setItem("payguardFullName", fullName);
                }

                form.reset();
                showToast("User registered successfully.");
                window.setTimeout(() => {
                    window.location.assign("/login");
                }, 600);
            } catch (error) {
                showToast(error.message, "error");
            } finally {
                setBusy(form, false);
            }
        });
    }

    if (loginForm) {
        let selectedLoginRole = "CUSTOMER";
        const loginTabs = document.querySelectorAll(".login-tab");

        loginTabs.forEach((tab) => {
            tab.addEventListener("click", () => {
                selectedLoginRole = tab.dataset.role;
                loginTabs.forEach((item) => {
                    const isActive = item === tab;
                    item.classList.toggle("active", isActive);
                    item.setAttribute("aria-selected", String(isActive));
                });

                const isAdmin = selectedLoginRole === "ADMIN";
                $("#loginIdentityLabel").textContent = isAdmin ? "Administrator email" : "Customer email";
                $("#loginEmail").placeholder = isAdmin ? "admin@example.com" : "you@example.com";
            });
        });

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
                        password: $("#loginPassword").value,
                        role: selectedLoginRole
                    })
                });

                state.token = result.token;
                state.email = email;
                localStorage.setItem("payguardToken", state.token);
                localStorage.setItem("payguardEmail", state.email);
                state.role = result.role;
                localStorage.setItem("payguardRole", state.role);
                showToast("Logged in successfully.");
                updateSession();

                if (result.role !== selectedLoginRole) {
                    state.token = "";
                    state.email = "";
                    state.role = "";
                    localStorage.removeItem("payguardToken");
                    localStorage.removeItem("payguardEmail");
                    localStorage.removeItem("payguardRole");
                    throw new Error(`This account does not have ${selectedLoginRole.toLowerCase()} access.`);
                }
                const destination = result.role === "ADMIN" ? "/admin" : "/dashboard";

                window.setTimeout(() => {
                    window.location.assign(destination);
                }, 500);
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
            state.role = "";
            localStorage.removeItem("payguardToken");
            localStorage.removeItem("payguardEmail");
            localStorage.removeItem("payguardRole");
            updateSession();
            showToast("Logged out.");
            window.setTimeout(() => window.location.assign("/login"), 400);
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
                        ownerEmail: $("#ownerEmail").value.trim(),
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
            const sourceAccountId = $("#sourceAccountId").value.trim();
            const amount = Number($("#transactionAmount").value);
            const targetAccountId = transactionType === "TRANSFER" ? targetInput.value.trim() : null;

            await api("/transactions", {
                method: "POST",
                body: JSON.stringify({
                    sourceAccountId,
                    targetAccountId,
                    amount,
                    type: transactionType
                })
            });

            const entries = getRecentTransactions();
            entries.unshift({
                type: transactionType,
                amount: transactionType === "WITHDRAWAL" ? -amount : amount,
                from: sourceAccountId,
                to: targetAccountId || "Self",
                time: new Date().toLocaleString()
            });
            saveRecentTransactions(entries);

            form.reset();
            type.value = "DEPOSIT";
            syncType();
            showToast("Transaction completed.");
            setLastAction(transactionType);
            renderRecentTransactions();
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
    if ($("#loadAuditLogsBtn")) {
        $("#loadAuditLogsBtn").addEventListener("click", () => loadAdminData("/admin/audit-logs"));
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
applyRoleAccess();
renderProfile();
renderRecentTransactions();
wireJourneyLinks();
installAuth();
installAccounts();
installTransactions();
installAdmin();
refreshAccounts();
