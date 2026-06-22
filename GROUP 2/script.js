(() => {
  const displayEl = document.getElementById('display');
  const errorEl = document.getElementById('error');

  // We store the current input as a string.
  let expr = '0';
  let lastWasEquals = false;

  const OPS = new Set(['+', '-', '*', '/']);

  function setError(msg) {
    if (!msg) {
      errorEl.hidden = true;
      errorEl.textContent = '';
      return;
    }
    errorEl.hidden = false;
    errorEl.textContent = msg;
  }

  function normalizeExpression(s) {
    // Keep only digits, ops, dot.
    // (UI buttons should already constrain input; this prevents weird keyboard cases.)
    return s.replace(/[^0-9+\-*/.]/g, '');
  }

  function formatResult(n) {
    if (!Number.isFinite(n)) return 'Error';
    // Avoid long floating tails.
    const s = String(n);
    if (!s.includes('e') && s.length > 12) {
      return Number(n.toPrecision(12)).toString();
    }
    return s;
  }

  function updateDisplay() {
    displayEl.value = expr;
  }

  function appendDigit(ch) {
    setError('');

    if (lastWasEquals) {
      // Starting fresh after evaluation when user types a number.
      expr = '0';
      lastWasEquals = false;
    }

    if (ch === '.') {
      const parts = expr.split(/\+|\-|\*|\//);
      const lastPart = parts[parts.length - 1];
      if (lastPart.includes('.')) return; // prevent multiple dots in current number
      if (expr === '' || expr === '0') expr = '0.';
      else expr += '.';
      updateDisplay();
      return;
    }

    // digit 0-9
    if (expr === '0') expr = ch;
    else expr += ch;

    expr = normalizeExpression(expr);
    updateDisplay();
  }

  function appendOp(op) {
    setError('');

    if (lastWasEquals) lastWasEquals = false;

    // If expression is just 0, allow starting with 0 op ...
    if (expr === '0' && OPS.has(op)) {
      expr = '0' + op;
      updateDisplay();
      return;
    }

    // Replace consecutive operators.
    const lastChar = expr.slice(-1);
    if (OPS.has(lastChar)) {
      expr = expr.slice(0, -1) + op;
    } else {
      expr += op;
    }

    expr = normalizeExpression(expr);
    updateDisplay();
  }

  function clearAll() {
    setError('');
    expr = '0';
    lastWasEquals = false;
    updateDisplay();
  }

  function backspace() {
    setError('');

    if (lastWasEquals) {
      // After equals, DEL should behave like editing the result.
      lastWasEquals = false;
    }

    if (expr.length <= 1) {
      expr = '0';
      updateDisplay();
      return;
    }

    expr = expr.slice(0, -1);
    if (expr === '' || expr === '-' ) expr = '0';
    updateDisplay();
  }

  function safeEval(expression) {
    // Only allow digits, ops, dot.
    if (!/^[0-9+\-*/.\s]+$/.test(expression)) throw new Error('Invalid expression');

    // Tokenize: numbers + operators. Support negative numbers as a leading sign.
    const tokens = [];
    const s = expression.replace(/\s+/g, '');
    let i = 0;

    function isOp(ch) {
      return ch === '+' || ch === '-' || ch === '*' || ch === '/';
    }

    while (i < s.length) {
      const ch = s[i];

      if (isOp(ch)) {
        // Handle unary minus for numbers (e.g., -3+2). UI doesn't create it, but keyboard might.
        if (ch === '-') {
          const prev = tokens.length ? tokens[tokens.length - 1] : null;
          const prevIsOp = prev && prev.type === 'op';

          if (!prevIsOp && prev !== null) throw new Error('Invalid expression');

          // If beginning or after operator, parse as signed number.
          if (tokens.length === 0 || (tokens[tokens.length - 1].type === 'op')) {
            // parse -<number>
            let j = i + 1;
            let hasDot = false;
            let seenDigit = false;
            while (j < s.length) {
              const c = s[j];
              if (c >= '0' && c <= '9') {
                seenDigit = true;
                j++;
                continue;
              }
              if (c === '.') {
                if (hasDot) break;
                hasDot = true;
                j++;
                continue;
              }
              break;
            }
            if (!seenDigit) throw new Error('Invalid expression');
            const numStr = s.slice(i, j);
            const num = Number(numStr);
            if (!Number.isFinite(num)) throw new Error('Invalid expression');
            tokens.push({ type: 'num', value: num });
            i = j;
            continue;
          }
        }

        tokens.push({ type: 'op', value: ch });
        i++;
        continue;
      }

      // Parse number (digits with optional dot)
      if ((ch >= '0' && ch <= '9') || ch === '.') {
        let j = i;
        let hasDot = false;
        while (j < s.length) {
          const c = s[j];
          if (c >= '0' && c <= '9') {
            j++;
            continue;
          }
          if (c === '.') {
            if (hasDot) break;
            hasDot = true;
            j++;
            continue;
          }
          break;
        }
        const numStr = s.slice(i, j);
        if (numStr === '.' || numStr === '-.') throw new Error('Invalid expression');
        const num = Number(numStr);
        if (!Number.isFinite(num)) throw new Error('Invalid expression');
        tokens.push({ type: 'num', value: num });
        i = j;
        continue;
      }

      throw new Error('Invalid expression');
    }

    // Basic structure validation: num (op num)*
    for (let k = 0; k < tokens.length; k++) {
      const t = tokens[k];
      if (k === 0 && t.type !== 'num') throw new Error('Invalid expression');
      if (k > 0) {
        const prev = tokens[k - 1];
        if (prev.type === t.type) throw new Error('Invalid expression');
      }
    }
    if (tokens.length === 0) throw new Error('Invalid expression');

    // Shunting-yard to RPN then evaluate.
    const prec = { '+': 1, '-': 1, '*': 2, '/': 2 };
    const out = [];
    const opStack = [];

    for (const t of tokens) {
      if (t.type === 'num') {
        out.push(t);
      } else {
        while (opStack.length) {
          const top = opStack[opStack.length - 1];
          if (top.type !== 'op') break;
          if (prec[top.value] >= prec[t.value]) out.push(opStack.pop());
          else break;
        }
        opStack.push(t);
      }
    }
    while (opStack.length) out.push(opStack.pop());

    // Evaluate RPN
    const stack = [];
    for (const t of out) {
      if (t.type === 'num') {
        stack.push(t.value);
        continue;
      }
      const b = stack.pop();
      const a = stack.pop();
      if (!Number.isFinite(a) || !Number.isFinite(b)) throw new Error('Invalid expression');

      let r;
      switch (t.value) {
        case '+': r = a + b; break;
        case '-': r = a - b; break;
        case '*': r = a * b; break;
        case '/': r = a / b; break;
        default: throw new Error('Invalid expression');
      }
      if (!Number.isFinite(r)) throw new Error('Math error');
      stack.push(r);
    }

    if (stack.length !== 1) throw new Error('Invalid expression');
    return stack[0];
  }


  function equals() {
    setError('');

    // If ends with an operator, drop it.
    const trimmed = expr.replace(/[+\-*/]$/, '');
    if (!trimmed || trimmed === '+' || trimmed === '-' || trimmed === '*' || trimmed === '/') {
      setError('Invalid input');
      expr = '0';
      updateDisplay();
      lastWasEquals = true;
      return;
    }

    try {
      const result = safeEval(trimmed);
      if (!Number.isFinite(result)) {
        setError('Math error');
        expr = 'Error';
      } else {
        setError('');
        expr = formatResult(result);
      }
    } catch {
      setError('Invalid input');
      expr = 'Error';
    }

    lastWasEquals = true;
    updateDisplay();
  }

  // Button wiring
  document.querySelectorAll('[data-digit]').forEach(btn => {
    btn.addEventListener('click', () => appendDigit(btn.dataset.digit));
  });

  document.querySelectorAll('[data-op]').forEach(btn => {
    btn.addEventListener('click', () => appendOp(btn.dataset.op));
  });

  document.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      if (action === 'clear') clearAll();
      else if (action === 'del') backspace();
      else if (action === 'equals') equals();
    });
  });

  // Keyboard support
  window.addEventListener('keydown', (e) => {
    const key = e.key;

    // Prevent scrolling on space/page keys etc.
    if (['Enter', 'Escape', 'Backspace'].includes(key)) e.preventDefault();

    if (/^[0-9]$/.test(key)) {
      appendDigit(key);
      return;
    }

    if (key === '.') {
      appendDigit('.');
      return;
    }

    if (key === '+') {
      appendOp('+');
      return;
    }

    if (key === '-') {
      appendOp('-');
      return;
    }

    if (key === '*' || key === 'x' || key === 'X') {
      appendOp('*');
      return;
    }

    if (key === '/') {
      appendOp('/');
      return;
    }

    if (key === 'Enter' || key === '=') {
      equals();
      return;
    }

    if (key === 'Escape') {
      clearAll();
      return;
    }

    if (key === 'Backspace') {
      backspace();
      return;
    }
  });

  // Init
  updateDisplay();
})();

