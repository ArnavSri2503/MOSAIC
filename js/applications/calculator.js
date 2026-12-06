/**
 * MOSAIC Calculator Application
 * Complete desktop calculator with arithmetic, percentage, decimal,
 * negation, backspace, keyboard support, and calculation history.
 */

class CalculatorApp {
  constructor(windowInstance) {
    this.win = windowInstance;
    this.currentValue = '0';
    this.previousValue = null;
    this.operation = null;
    this.waitingForOperand = false;
    this.history = [];
    this.showHistory = false;
  }

  init() {
    this.win.setTitle('Calculator');
    this.render();
    this.bindEvents();
  }

  destroy() {
    // cleanup
  }

  render() {
    const body = this.win.getBody();
    body.innerHTML = `
      <div class="calc-root">
        <!-- Display Header -->
        <div class="calc-screen">
          <div class="calc-history-btn-container">
            <button class="calc-toggle-history-btn" title="Toggle Calculation History">
              <svg viewBox="0 0 16 16" width="13" height="13"><path d="M8 3.5a4.5 4.5 0 104.5 4.5H11m1.5-2.5L14 8l-2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 5.5v3l2 1" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>
            </button>
          </div>
          <div class="calc-expression">${this.getExpressionText()}</div>
          <div class="calc-current">${this.formatDisplayNumber(this.currentValue)}</div>
        </div>

        <!-- History Drawer -->
        <div class="calc-history-drawer" style="display: none;">
          <div class="calc-history-header">
            <span>History</span>
            <button class="calc-clear-history-btn" title="Clear History">Clear</button>
          </div>
          <div class="calc-history-list"></div>
        </div>

        <!-- Button Grid -->
        <div class="calc-keypad">
          <button class="calc-btn calc-btn-func" data-action="clear-all">C</button>
          <button class="calc-btn calc-btn-func" data-action="backspace">⌫</button>
          <button class="calc-btn calc-btn-func" data-action="percent">%</button>
          <button class="calc-btn calc-btn-op" data-action="divide">÷</button>

          <button class="calc-btn calc-btn-num" data-val="7">7</button>
          <button class="calc-btn calc-btn-num" data-val="8">8</button>
          <button class="calc-btn calc-btn-num" data-val="9">9</button>
          <button class="calc-btn calc-btn-op" data-action="multiply">×</button>

          <button class="calc-btn calc-btn-num" data-val="4">4</button>
          <button class="calc-btn calc-btn-num" data-val="5">5</button>
          <button class="calc-btn calc-btn-num" data-val="6">6</button>
          <button class="calc-btn calc-btn-op" data-action="subtract">−</button>

          <button class="calc-btn calc-btn-num" data-val="1">1</button>
          <button class="calc-btn calc-btn-num" data-val="2">2</button>
          <button class="calc-btn calc-btn-num" data-val="3">3</button>
          <button class="calc-btn calc-btn-op" data-action="add">+</button>

          <button class="calc-btn calc-btn-func" data-action="negate">±</button>
          <button class="calc-btn calc-btn-num" data-val="0">0</button>
          <button class="calc-btn calc-btn-num" data-action="decimal">.</button>
          <button class="calc-btn calc-btn-equals" data-action="calculate">=</button>
        </div>
      </div>
    `;
  }

  getExpressionText() {
    if (this.previousValue !== null && this.operation) {
      const opMap = {
        add: '+',
        subtract: '−',
        multiply: '×',
        divide: '÷'
      };
      return `${this.formatDisplayNumber(this.previousValue)} ${opMap[this.operation] || ''}`;
    }
    return '&nbsp;';
  }

  formatDisplayNumber(val) {
    if (val === 'Error' || val === 'Infinity' || val === '-Infinity') return 'Error';
    const num = String(val);
    if (num.includes('.')) {
      const parts = num.split('.');
      return Number(parts[0]).toLocaleString() + '.' + parts[1];
    }
    return isNaN(Number(num)) ? num : Number(num).toLocaleString();
  }

  updateDisplay() {
    const body = this.win.getBody();
    const currEl = body.querySelector('.calc-current');
    const exprEl = body.querySelector('.calc-expression');
    if (currEl) currEl.textContent = this.formatDisplayNumber(this.currentValue);
    if (exprEl) exprEl.innerHTML = this.getExpressionText();
  }

  inputDigit(digit) {
    if (this.waitingForOperand) {
      this.currentValue = String(digit);
      this.waitingForOperand = false;
    } else {
      this.currentValue = this.currentValue === '0' ? String(digit) : this.currentValue + digit;
    }
    this.updateDisplay();
  }

  inputDecimal() {
    if (this.waitingForOperand) {
      this.currentValue = '0.';
      this.waitingForOperand = false;
    } else if (!this.currentValue.includes('.')) {
      this.currentValue += '.';
    }
    this.updateDisplay();
  }

  clearAll() {
    this.currentValue = '0';
    this.previousValue = null;
    this.operation = null;
    this.waitingForOperand = false;
    this.updateDisplay();
  }

  backspace() {
    if (this.waitingForOperand) return;
    if (this.currentValue.length > 1) {
      this.currentValue = this.currentValue.slice(0, -1);
    } else {
      this.currentValue = '0';
    }
    this.updateDisplay();
  }

  negate() {
    const num = parseFloat(this.currentValue);
    if (isNaN(num)) return;
    this.currentValue = String(-num);
    this.updateDisplay();
  }

  inputPercent() {
    const num = parseFloat(this.currentValue);
    if (isNaN(num)) return;
    this.currentValue = String(num / 100);
    this.updateDisplay();
  }

  performOperation(nextOp) {
    const inputValue = parseFloat(this.currentValue);

    if (this.previousValue === null) {
      this.previousValue = inputValue;
    } else if (this.operation) {
      const result = this.calculate(this.previousValue, inputValue, this.operation);
      this.currentValue = String(result);
      this.previousValue = result;
      this.updateDisplay();
    }

    this.waitingForOperand = true;
    this.operation = nextOp;
    this.updateDisplay();
  }

  calculate(prev, curr, op) {
    let result = 0;
    switch (op) {
      case 'add':
        result = prev + curr;
        break;
      case 'subtract':
        result = prev - curr;
        break;
      case 'multiply':
        result = prev * curr;
        break;
      case 'divide':
        if (curr === 0) return 'Error';
        result = prev / curr;
        break;
      default:
        return curr;
    }

    // Fix floating point precision
    return Math.round(result * 100000000) / 100000000;
  }

  equals() {
    const inputValue = parseFloat(this.currentValue);

    if (this.previousValue !== null && this.operation) {
      const prev = this.previousValue;
      const op = this.operation;
      const result = this.calculate(prev, inputValue, op);

      const opSymbols = { add: '+', subtract: '−', multiply: '×', divide: '÷' };
      const exprString = `${this.formatDisplayNumber(prev)} ${opSymbols[op]} ${this.formatDisplayNumber(inputValue)} =`;

      this.history.unshift({
        expression: exprString,
        result: String(result)
      });
      if (this.history.length > 30) this.history.pop();
      this.renderHistoryList();

      this.currentValue = String(result);
      this.previousValue = null;
      this.operation = null;
      this.waitingForOperand = true;
      this.updateDisplay();
    }
  }

  toggleHistory() {
    this.showHistory = !this.showHistory;
    const body = this.win.getBody();
    const drawer = body.querySelector('.calc-history-drawer');
    if (drawer) {
      drawer.style.display = this.showHistory ? 'flex' : 'none';
      if (this.showHistory) {
        this.renderHistoryList();
      }
    }
  }

  renderHistoryList() {
    const body = this.win.getBody();
    const list = body.querySelector('.calc-history-list');
    if (!list) return;

    if (this.history.length === 0) {
      list.innerHTML = `<div class="calc-history-empty">No calculations yet</div>`;
      return;
    }

    list.innerHTML = this.history.map(item => `
      <div class="calc-history-item" data-val="${item.result}">
        <div class="calc-history-expr">${item.expression}</div>
        <div class="calc-history-res">${this.formatDisplayNumber(item.result)}</div>
      </div>
    `).join('');

    const items = list.querySelectorAll('.calc-history-item');
    items.forEach(el => {
      el.addEventListener('click', () => {
        this.currentValue = el.dataset.val;
        this.waitingForOperand = false;
        this.updateDisplay();
        this.toggleHistory();
      });
    });
  }

  bindEvents() {
    const body = this.win.getBody();

    body.addEventListener('click', (e) => {
      const btn = e.target.closest('.calc-btn');
      if (!btn) return;

      const action = btn.dataset.action;
      const val = btn.dataset.val;

      if (val !== undefined) {
        this.inputDigit(val);
      } else if (action === 'decimal') {
        this.inputDecimal();
      } else if (action === 'clear-all') {
        this.clearAll();
      } else if (action === 'backspace') {
        this.backspace();
      } else if (action === 'negate') {
        this.negate();
      } else if (action === 'percent') {
        this.inputPercent();
      } else if (action === 'calculate') {
        this.equals();
      } else if (action === 'add' || action === 'subtract' || action === 'multiply' || action === 'divide') {
        this.performOperation(action);
      }
    });

    body.querySelector('.calc-toggle-history-btn')?.addEventListener('click', () => {
      this.toggleHistory();
    });

    body.querySelector('.calc-clear-history-btn')?.addEventListener('click', () => {
      this.history = [];
      this.renderHistoryList();
    });

    // Keyboard support
    body.addEventListener('keydown', (e) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        this.inputDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        this.inputDecimal();
      } else if (e.key === '+' || e.key === '-') {
        e.preventDefault();
        this.performOperation(e.key === '+' ? 'add' : 'subtract');
      } else if (e.key === '*' || e.key === 'x') {
        e.preventDefault();
        this.performOperation('multiply');
      } else if (e.key === '/') {
        e.preventDefault();
        this.performOperation('divide');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        this.equals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        this.backspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.clearAll();
      } else if (e.key === '%') {
        e.preventDefault();
        this.inputPercent();
      }
    });

    // Ensure calculator window body can accept focus for keyboard events
    body.tabIndex = 0;
    body.focus();
  }
}

window.CalculatorApp = CalculatorApp;
