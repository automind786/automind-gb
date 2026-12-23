/**
 * Mizaan Budget - Main Application Logic
 * Handles local storage, form interactions, dynamic category suggestions,
 * totals recalculation, currency formatting, and confirmation workflow.
 */

document.addEventListener('DOMContentLoaded', () => {
  // Categories dictionary based on transaction type
  const CATEGORIES = {
    expense: [
      'Food & Dining',
      'Groceries',
      'Housing & Rent',
      'Transportation',
      'Utilities',
      'Entertainment',
      'Shopping',
      'Health & Fitness',
      'Personal Care',
      'Education',
      'Travel',
      'Gifts & Donations',
      'Miscellaneous'
    ],
    income: [
      'Salary & Wages',
      'Freelance & Side Gig',
      'Business',
      'Investments & Dividends',
      'Rental Income',
      'Gifts Received',
      'Refunds & Reimbursements',
      'Other Income'
    ]
  };

  // Local storage key
  const STORAGE_KEY = 'mizaan_budget_transactions_v1';

  // DOM Elements
  const transactionForm = document.getElementById('transactionForm');
  const typeIncomeRadio = document.getElementById('typeIncome');
  const typeExpenseRadio = document.getElementById('typeExpense');
  const categorySelect = document.getElementById('category');
  const dateInput = document.getElementById('date');
  const amountInput = document.getElementById('amount');
  const noteInput = document.getElementById('note');

  const totalBalanceEl = document.getElementById('totalBalance');
  const balanceStatusEl = document.getElementById('balanceStatus');
  const totalIncomeEl = document.getElementById('totalIncome');
  const totalExpenseEl = document.getElementById('totalExpense');

  const transactionListEl = document.getElementById('transactionList');
  const emptyStateEl = document.getElementById('emptyState');
  const historyCountEl = document.getElementById('historyCount');

  // Modal Dialog Elements
  const deleteDialog = document.getElementById('deleteDialog');
  const deleteEntryPreview = document.getElementById('deleteEntryPreview');
  const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
  const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');

  // State
  let transactions = [];
  let pendingDeleteId = null;

  /**
   * Initialize Application
   */
  function init() {
    loadTransactions();
    setDefaultDate();
    updateCategoryOptions();
    render();

    // Event Listeners
    transactionForm.addEventListener('submit', handleFormSubmit);
    
    // Listen to radio changes to update category list
    document.querySelectorAll('input[name="type"]').forEach(radio => {
      radio.addEventListener('change', updateCategoryOptions);
    });

    // Modal Action Listeners
    cancelDeleteBtn.addEventListener('click', closeDeleteModal);
    confirmDeleteBtn.addEventListener('click', confirmDeleteTransaction);

    // Close modal on backdrop click if supported natively by dialog
    deleteDialog.addEventListener('click', (event) => {
      const rect = deleteDialog.getBoundingClientRect();
      const isInDialog = (
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom
      );
      if (!isInDialog) {
        closeDeleteModal();
      }
    });
  }

  /**
   * Set date input default value to today's date in YYYY-MM-DD format
   */
  function setDefaultDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    dateInput.value = `${year}-${month}-${day}`;
  }

  /**
   * Load transactions from localStorage
   */
  function loadTransactions() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        transactions = JSON.parse(stored);
        // Ensure date sorting descending (newest first)
        transactions.sort((a, b) => new Date(b.date) - new Date(a.date) || b.id - a.id);
      }
    } catch (e) {
      console.error('Failed to load transactions from localStorage', e);
      transactions = [];
    }
  }

  /**
   * Save transactions to localStorage
   */
  function saveTransactions() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    } catch (e) {
      console.error('Failed to save transactions to localStorage', e);
    }
  }

  /**
   * Update category dropdown based on selected transaction type
   */
  function updateCategoryOptions() {
    const selectedType = typeIncomeRadio.checked ? 'income' : 'expense';
    const categories = CATEGORIES[selectedType] || [];

    categorySelect.innerHTML = '';
    categories.forEach(cat => {
      const option = document.createElement('option');
      option.value = cat;
      option.textContent = cat;
      categorySelect.appendChild(option);
    });
  }

  /**
   * Format number as currency ($XX.XX)
   */
  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  /**
   * Format date string to a friendly readable format
   */
  function formatDate(dateString) {
    if (!dateString) return '';
    const [year, month, day] = dateString.split('-');
    const date = new Date(year, month - 1, day);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(date);
  }

  /**
   * Calculate totals (Income, Expense, Balance)
   */
  function calculateTotals() {
    let totalIncome = 0;
    let totalExpense = 0;

    transactions.forEach(tx => {
      const amt = Number(tx.amount);
      if (tx.type === 'income') {
        totalIncome += amt;
      } else if (tx.type === 'expense') {
        totalExpense += amt;
      }
    });

    const balance = totalIncome - totalExpense;
    return { balance, totalIncome, totalExpense };
  }

  /**
   * Handle form submission
   */
  function handleFormSubmit(e) {
    e.preventDefault();

    const type = typeIncomeRadio.checked ? 'income' : 'expense';
    const amountVal = parseFloat(amountInput.value);
    const dateVal = dateInput.value;
    const categoryVal = categorySelect.value;
    const noteVal = noteInput.value.trim();

    // Validation
    if (isNaN(amountVal) || amountVal <= 0) {
      amountInput.focus();
      return;
    }

    if (!dateVal) {
      dateInput.focus();
      return;
    }

    if (!categoryVal) {
      categorySelect.focus();
      return;
    }

    const newTransaction = {
      id: Date.now(),
      type,
      amount: amountVal,
      date: dateVal,
      category: categoryVal,
      note: noteVal
    };

    // Add to array and sort
    transactions.unshift(newTransaction);
    saveTransactions();

    // Reset form fields (keeping type and current date)
    amountInput.value = '';
    noteInput.value = '';
    setDefaultDate();
    amountInput.focus();

    // Render updates
    render();
  }

  /**
   * Initiate deletion flow with confirmation modal
   */
  function promptDeleteTransaction(id) {
    const tx = transactions.find(t => t.id === id);
    if (!tx) return;

    pendingDeleteId = id;
    
    // Populate modal preview
    const sign = tx.type === 'income' ? '+' : '-';
    deleteEntryPreview.textContent = `${tx.category} (${sign}${formatCurrency(tx.amount)}) on ${formatDate(tx.date)}${tx.note ? ' - ' + tx.note : ''}`;
    
    if (typeof deleteDialog.showModal === 'function') {
      deleteDialog.showModal();
    } else {
      // Fallback if dialog API is unsupported
      if (window.confirm('Are you sure you want to remove this transaction?')) {
        confirmDeleteTransaction();
      }
    }
  }

  /**
   * Close delete confirmation modal
   */
  function closeDeleteModal() {
    pendingDeleteId = null;
    if (deleteDialog.open) {
      deleteDialog.close();
    }
  }

  /**
   * Confirm and execute transaction deletion
   */
  function confirmDeleteTransaction() {
    if (pendingDeleteId !== null) {
      transactions = transactions.filter(t => t.id !== pendingDeleteId);
      saveTransactions();
      render();
    }
    closeDeleteModal();
  }

  /**
   * Render the entire application state (Overview cards, list, counters)
   */
  function render() {
    // 1. Calculate & render totals
    const { balance, totalIncome, totalExpense } = calculateTotals();

    totalBalanceEl.textContent = formatCurrency(balance);
    totalIncomeEl.textContent = formatCurrency(totalIncome);
    totalExpenseEl.textContent = formatCurrency(totalExpense);

    // Balance status pill indicator
    balanceStatusEl.className = 'balance-indicator';
    if (balance > 0) {
      balanceStatusEl.textContent = 'Surplus';
      balanceStatusEl.classList.add('positive');
    } else if (balance < 0) {
      balanceStatusEl.textContent = 'Deficit';
      balanceStatusEl.classList.add('negative');
    } else {
      balanceStatusEl.textContent = 'Balanced';
    }

    // 2. Render transaction count & empty state
    const count = transactions.length;
    historyCountEl.textContent = `${count} ${count === 1 ? 'entry' : 'entries'}`;

    if (count === 0) {
      emptyStateEl.style.display = 'flex';
      transactionListEl.style.display = 'none';
      transactionListEl.innerHTML = '';
      return;
    }

    emptyStateEl.style.display = 'none';
    transactionListEl.style.display = 'flex';

    // 3. Render transaction list items
    transactionListEl.innerHTML = '';

    transactions.forEach(tx => {
      const isIncome = tx.type === 'income';
      const li = document.createElement('li');
      li.className = 'transaction-item';

      const badgeIcon = isIncome ? '↓' : '↑';
      const amountSign = isIncome ? '+' : '-';

      li.innerHTML = `
        <div class="tx-main-group">
          <div class="tx-badge ${tx.type}" aria-hidden="true">${badgeIcon}</div>
          <div class="tx-details">
            <span class="tx-category" title="${escapeHtml(tx.category)}">${escapeHtml(tx.category)}</span>
            <span class="tx-meta">
              ${formatDate(tx.date)}${tx.note ? ' • <span class="tx-note">' + escapeHtml(tx.note) + '</span>' : ''}
            </span>
          </div>
        </div>
        <div class="tx-end-group">
          <span class="tx-amount ${tx.type}">${amountSign}${formatCurrency(tx.amount)}</span>
          <button type="button" class="delete-btn" aria-label="Delete transaction" data-id="${tx.id}">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/>
            </svg>
          </button>
        </div>
      `;

      // Attach delete trigger event
      const deleteBtn = li.querySelector('.delete-btn');
      deleteBtn.addEventListener('click', () => {
        promptDeleteTransaction(tx.id);
      });

      transactionListEl.appendChild(li);
    });
  }

  /**
   * Simple HTML escaping helper for safe text rendering
   */
  function escapeHtml(str) {
    if (!str) return '';
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Start app
  init();
});
