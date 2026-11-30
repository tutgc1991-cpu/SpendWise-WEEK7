
"use strict";

// ======================================
// SPENDWISE APPLICATION
// ======================================

const STORAGE_KEYS = {
    transactions: "spendwise_transactions_v2",
    budget: "spendwise_monthly_budget_v2"
};

const $ = id => document.getElementById(id);

// Load and validate saved data
function loadTransactions() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(STORAGE_KEYS.transactions)
        );

        if (!Array.isArray(saved)) return [];

        return saved.filter(item =>
            item &&
            typeof item.id === "string" &&
            typeof item.description === "string" &&
            typeof item.amount === "number" &&
            Number.isFinite(item.amount) &&
            item.amount > 0 &&
            ["income", "expense"].includes(item.type) &&
            typeof item.date === "string"
        );
    } catch {
        return [];
    }
}

let transactions = loadTransactions();

let budget = Number(
    localStorage.getItem(STORAGE_KEYS.budget)
) || 30000;

if (!Number.isFinite(budget) || budget <= 0) {
    budget = 30000;
}

// ======================================
// SAVE DATA
// ======================================

function saveTransactions() {
    try {
        localStorage.setItem(
            STORAGE_KEYS.transactions,
            JSON.stringify(transactions)
        );
    } catch {
        showToast("Unable to save data in this browser.");
    }
}

function saveBudget() {
    try {
        localStorage.setItem(
            STORAGE_KEYS.budget,
            String(budget)
        );
    } catch {
        showToast("Unable to save your budget.");
    }
}

// ======================================
// FORMAT CURRENCY
// ======================================

function currency(value) {
    return new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        minimumFractionDigits: 2
    }).format(value);
}

// ======================================
// DATE
// ======================================

function localDate() {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset)
        .toISOString()
        .slice(0, 10);
}

$("todayDate").textContent = new Intl.DateTimeFormat(
    "en-KE",
    {
        day: "numeric",
        month: "short",
        year: "numeric"
    }
).format(new Date());

$("transactionDate").value = localDate();

// ======================================
// TOAST NOTIFICATION
// ======================================

let toastTimer;

function showToast(message) {
    const toast = $("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 2800);
}

// ======================================
// TRANSACTION TOTALS
// ======================================

function calculateTotals() {
    const income = transactions
        .filter(item => item.type === "income")
        .reduce((sum, item) => sum + item.amount, 0);

    const expenses = transactions
        .filter(item => item.type === "expense")
        .reduce((sum, item) => sum + item.amount, 0);

    return {
        income,
        expenses,
        balance: income - expenses,
        count: transactions.length
    };
}

// ======================================
// UPDATE DASHBOARD
// ======================================

function updateDashboard() {
    const totals = calculateTotals();

    $("totalBalance").textContent = currency(totals.balance);
    $("totalIncome").textContent = currency(totals.income);
    $("totalExpenses").textContent = currency(totals.expenses);
    $("totalTransactions").textContent = totals.count;

    updateBudget();
}

// ======================================
// MONTHLY BUDGET
// ======================================

function updateBudget() {
    const currentMonth = localDate().slice(0, 7);

    const monthlyExpenses = transactions
        .filter(item =>
            item.type === "expense" &&
            item.date.startsWith(currentMonth)
        )
        .reduce((sum, item) => sum + item.amount, 0);

    const percentage = (monthlyExpenses / budget) * 100;

    $("spentAmount").textContent = currency(monthlyExpenses);
    $("budgetAmount").textContent = currency(budget);

    $("budgetBar").style.width =
        Math.min(percentage, 100) + "%";

    const status = $("budgetStatus");

    if (percentage >= 100) {
        $("budgetBar").style.background = "#df604e";
        status.textContent =
            "You have reached or exceeded your monthly budget!";
    } else if (percentage >= 80) {
        $("budgetBar").style.background = "#e49b36";
        status.textContent =
            "Warning! You are approaching your spending limit.";
    } else {
        $("budgetBar").style.background = "#159b65";
        status.textContent =
            percentage.toFixed(1) +
            "% of your monthly budget has been used.";
    }
}

// ======================================
// DISPLAY TRANSACTIONS
// ======================================

function renderTransactions() {
    const table = $("transactionTable");
    const filter = $("transactionFilter").value;

    table.replaceChildren();

    const filtered = transactions.filter(item =>
        filter === "all" || item.type === filter
    );

    $("emptyState").style.display =
        filtered.length === 0 ? "block" : "none";

    filtered.forEach(item => {
        const row = document.createElement("tr");

        const description = document.createElement("td");
        description.textContent = item.description;
        description.style.fontWeight = "700";

        const category = document.createElement("td");
        category.textContent = item.category;

        const date = document.createElement("td");
        date.textContent = item.date;

        const type = document.createElement("td");
        const badge = document.createElement("span");

        badge.className = item.type === "income"
            ? "income-badge"
            : "expense-badge";

        badge.textContent = item.type === "income"
            ? "Income"
            : "Expense";

        type.appendChild(badge);

        const amount = document.createElement("td");

        amount.className = item.type === "income"
            ? "income-amount"
            : "expense-amount";

        amount.textContent =
            (item.type === "income" ? "+ " : "- ") +
            currency(item.amount);

        const action = document.createElement("td");

        const deleteButton = document.createElement("button");

        deleteButton.className = "delete-button";
        deleteButton.textContent = "Delete";
        deleteButton.setAttribute("aria-label",
            "Delete " + item.description
        );

        deleteButton.addEventListener("click", () => {
            deleteTransaction(item.id);
        });

        action.appendChild(deleteButton);

        row.append(
            description,
            category,
            date,
            type,
            amount,
            action
        );

        table.appendChild(row);
    });
}

// ======================================
// ADD TRANSACTION
// ======================================

$("transactionForm").addEventListener("submit", event => {
    event.preventDefault();

    const description = $("description").value.trim();
    const amount = Number($("amount").value);
    const category = $("category").value;
    const type = $("transactionType").value;
    const date = $("transactionDate").value;

    if (
        !description ||
        description.length > 60 ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !category ||
        !date ||
        date > localDate() ||
        !["income", "expense"].includes(type)
    ) {
        showToast("Please enter valid transaction details.");
        return;
    }

    const transaction = {
        id: crypto.randomUUID(),
        description,
        amount,
        category,
        type,
        date
    };

    transactions.unshift(transaction);

    saveTransactions();
    refreshApplication();

    $("transactionForm").reset();
    $("transactionDate").value = localDate();

    closeModal("transactionModal");

    showToast("Transaction added successfully!");
});

// ======================================
// DELETE TRANSACTION
// ======================================

function deleteTransaction(id) {
    const confirmed = confirm(
        "Are you sure you want to delete this transaction?"
    );

    if (!confirmed) return;

    transactions = transactions.filter(
        item => item.id !== id
    );

    saveTransactions();
    refreshApplication();

    showToast("Transaction deleted successfully.");
}

// ======================================
// EDIT BUDGET
// ======================================

$("openBudget").addEventListener("click", () => {
    $("budgetInput").value = budget;
    openModal("budgetModal");
});

$("budgetForm").addEventListener("submit", event => {
    event.preventDefault();

    const newBudget = Number($("budgetInput").value);

    if (!Number.isFinite(newBudget) || newBudget <= 0) {
        showToast("Enter a valid budget amount.");
        return;
    }

    budget = newBudget;

    saveBudget();
    updateBudget();

    closeModal("budgetModal");

    showToast("Your budget has been updated.");
});

// ======================================
// MODAL CONTROLS
// ======================================

function openModal(id) {
    $(id).classList.add("show");
}

function closeModal(id) {
    $(id).classList.remove("show");
}

$("openTransaction").addEventListener("click", () => {
    openModal("transactionModal");
});

$("emptyAddButton").addEventListener("click", () => {
    openModal("transactionModal");
});

document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => {
        closeModal(button.dataset.close);
    });
});

document.querySelectorAll(".modal-overlay").forEach(modal => {
    modal.addEventListener("click", event => {
        if (event.target === modal) {
            closeModal(modal.id);
        }
    });
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        document.querySelectorAll(".modal-overlay")
            .forEach(modal => closeModal(modal.id));
    }
});


// FILTER


$("transactionFilter").addEventListener(
    "change",
    renderTransactions
);

// ======================================
// NAVIGATION
// ======================================

document.querySelectorAll(".nav-item").forEach(link => {
    link.addEventListener("click", () => {
        document.querySelectorAll(".nav-item")
            .forEach(item => item.classList.remove("active"));

        link.classList.add("active");
    });
});

// ======================================
// REFRESH APPLICATION
// ======================================

function refreshApplication() {
    updateDashboard();
    renderTransactions();
}

// INITIALIZE
refreshApplication();

console.log("SpendWise successfully initialized.");
