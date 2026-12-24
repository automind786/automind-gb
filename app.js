/**
 * AutoMind Demo Calc - Application Logic
 * Handles basic arithmetic, precision formatting, error handling, 
 * button click interactions, and keyboard event support.
 */

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const primaryLineEl = document.getElementById('primaryLine');
  const historyLineEl = document.getElementById('historyLine');
  const keypadGridEl = document.querySelector('.keypad-grid');

  // Calculator State
  let currentInput = '0';
  let historyExpression = '';
  let firstOperand = null;
  let currentOperator = null;
  let waitingForSecondOperand = false;
  let isResultDisplayed = false;

  /**
   * Update the calculator screen display
   */
  function updateDisplay() {
    primaryLineEl.textContent = currentInput;
    historyLineEl.textContent = historyExpression;
  }

  /**
   * Handle number button input (0-9)
   */
  function appendNumber(numStr) {
    if (isResultDisplayed) {
      currentInput = numStr;
      isResultDisplayed = false;
      historyExpression = '';
    } else {
      if (waitingForSecondOperand) {
        currentInput = numStr;
        waitingForSecondOperand = false;
      } else {
        currentInput = currentInput === '0' ? numStr : currentInput + numStr;
      }
    }
    updateDisplay();
  }

  /**
   * Handle decimal point (.) validation and input
   */
  function appendDecimal() {
    if (isResultDisplayed) {
      currentInput = '0.';
      isResultDisplayed = false;
      historyExpression = '';
      updateDisplay();
      return;
    }

    if (waitingForSecondOperand) {
      currentInput = '0.';
      waitingForSecondOperand = false;
      updateDisplay();
      return;
    }

    if (!currentInput.includes('.')) {
      currentInput += '.';
      updateDisplay();
    }
  }

  /**
   * Handle operator selection (+, -, *, /)
   */
  function handleOperator(opSymbol, opAction) {
    const inputValue = parseFloat(currentInput);

    if (firstOperand === null && !isNaN(inputValue)) {
      firstOperand = inputValue;
    } else if (currentOperator && !waitingForSecondOperand) {
      const result = calculate(firstOperand, inputValue, currentOperator);
      if (result === 'Error') {
        showError('Error');
        return;
      }
      firstOperand = result;
      currentInput = formatNumber(result);
    }

    currentOperator = opAction;
    waitingForSecondOperand = true;
    isResultDisplayed = false;
    
    historyExpression = `${formatNumber(firstOperand)} ${opSymbol}`;
    updateDisplay();
  }

  /**
   * Perform basic arithmetic calculation with floating point precision formatting
   */
  function calculate(a, b, op) {
    let result = 0;
    switch (op) {
      case 'add':
        result = a + b;
        break;
      case 'subtract':
        result = a - b;
        break;
      case 'multiply':
        result = a * b;
        break;
      case 'divide':
        if (b === 0) {
          return 'Error';
        }
        result = a / b;
        break;
      default:
        return b;
    }

    // Handle floating point precision issues (e.g., 0.1 + 0.2 = 0.30000000000000004)
    return Math.round(result * 1e12) / 1e12;
  }

  /**
   * Format number for screen display
   */
  function formatNumber(num) {
    if (num === 'Error') return 'Error';
    const str = String(num);
    if (str.length > 12) {
      const numFloat = parseFloat(num);
      if (!isNaN(numFloat)) {
        return numFloat.toExponential(6);
      }
    }
    return str;
  }

  /**
   * Handle Equals (=) action
   */
  function handleEquals() {
    const inputValue = parseFloat(currentInput);

    if (currentOperator === null || waitingForSecondOperand) {
      return;
    }

    if (currentOperator === 'divide' && inputValue === 0) {
      showError('Error');
      return;
    }

    historyExpression = `${formatNumber(firstOperand)} ${getOperatorSymbol(currentOperator)} ${formatNumber(inputValue)} =`;
    
    const result = calculate(firstOperand, inputValue, currentOperator);
    if (result === 'Error') {
      showError('Error');
      return;
    }

    currentInput = formatNumber(result);
    firstOperand = result;
    currentOperator = null;
    waitingForSecondOperand = false;
    isResultDisplayed = true;
    updateDisplay();
  }

  /**
   * Helper to map operator action name to display symbol
   */
  function getOperatorSymbol(op) {
    switch (op) {
      case 'add': return '+';
      case 'subtract': return '-';
      case 'multiply': return '×';
      case 'divide': return '÷';
      default: return '';
    }
  }

  /**
   * Handle Clear (C) button / action
   */
  function clearAll() {
    currentInput = '0';
    historyExpression = '';
    firstOperand = null;
    currentOperator = null;
    waitingForSecondOperand = false;
    isResultDisplayed = false;
    updateDisplay();
  }

  /**
   * Handle Backspace (delete last character)
   */
  function handleBackspace() {
    if (isResultDisplayed) {
      clearAll();
      return;
    }

    if (waitingForSecondOperand) {
      return;
    }

    if (currentInput.length > 1) {
      currentInput = currentInput.slice(0, -1);
    } else {
      currentInput = '0';
    }
    updateDisplay();
  }

  /**
   * Handle error states cleanly
   */
  function showError(msg) {
    currentInput = msg;
    historyExpression = '';
    firstOperand = null;
    currentOperator = null;
    waitingForSecondOperand = false;
    isResultDisplayed = true;
    updateDisplay();
  }

  /**
   * Click event delegation on keypad
   */
  keypadGridEl.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;

    const number = button.getAttribute('data-number');
    const action = button.getAttribute('data-action');
    const decimal = button.getAttribute('data-decimal');
    const operator = button.getAttribute('data-operator');

    if (number !== null) {
      appendNumber(number);
    } else if (decimal !== null) {
      appendDecimal();
    } else if (operator !== null) {
      // Find action name from operator button
      if (button.classList.contains('btn-operator')) {
        let opAction = 'add';
        if (operator === '-') opAction = 'subtract';
        if (operator === '×') opAction = 'multiply';
        if (operator === '÷') opAction = 'divide';
        handleOperator(operator, opAction);
      }
    } else if (action === 'clear') {
      clearAll();
    } else if (action === 'backspace') {
      handleBackspace();
    } else if (action === 'equals') {
      handleEquals();
    }
  });

  /**
   * Keyboard event support (0-9, +, -, *, /, Enter, Backspace, Escape)
   */
  window.addEventListener('keydown', (event) => {
    const key = event.key;

    if (!isNaN(key) && key !== ' ') {
      event.preventDefault();
      appendNumber(key);
    } else if (key === '.') {
      event.preventDefault();
      appendDecimal();
    } else if (key === '+') {
      event.preventDefault();
      handleOperator('+', 'add');
    } else if (key === '-') {
      event.preventDefault();
      handleOperator('-', 'subtract');
    } else if (key === '*') {
      event.preventDefault();
      handleOperator('×', 'multiply');
    } else if (key === '/') {
      event.preventDefault();
      handleOperator('÷', 'divide');
    } else if (key === 'Enter' || key === '=') {
      event.preventDefault();
      handleEquals();
    } else if (key === 'Backspace') {
      event.preventDefault();
      handleBackspace();
    } else if (key === 'Escape' || key === 'c' || key === 'C') {
      event.preventDefault();
      clearAll();
    }
  });

  // Initial display setup
  updateDisplay();
});
