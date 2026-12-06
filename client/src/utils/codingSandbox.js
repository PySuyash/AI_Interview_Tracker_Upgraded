/**
 * Client-side isolated Web Worker sandbox for executing JavaScript coding interview test cases.
 * NEVER executes untrusted user code on the Node.js server.
 * Enforces a hard timeout via worker.terminate() to protect against infinite loops.
 */

const WORKER_SOURCE = `
  self.onmessage = function (event) {
    const { code, functionName, testCases } = event.data;
    const results = [];
    let fn;

    try {
      const factory = new Function(code + '\\n; return typeof ' + functionName + ' === "function" ? ' + functionName + ' : null;');
      fn = factory();
      if (typeof fn !== 'function') {
        self.postMessage({
          fatalError: 'Function "' + functionName + '" was not found. Make sure you keep the starter function name.',
          results: [],
        });
        return;
      }
    } catch (compileErr) {
      self.postMessage({
        fatalError: 'Syntax / compile error: ' + (compileErr && compileErr.message ? compileErr.message : String(compileErr)),
        results: [],
      });
      return;
    }

    for (let i = 0; i < testCases.length; i++) {
      const tc = testCases[i];
      const start = performance.now();
      try {
        const parsedInput = JSON.parse(tc.input_json);
        const args = Array.isArray(parsedInput) ? parsedInput : [parsedInput];
        const expected = JSON.parse(tc.expected_json);
        const actual = fn.apply(null, args);
        const actualJson = JSON.stringify(actual);
        const expectedNormalized = JSON.stringify(expected);
        const passed = actualJson === expectedNormalized;
        results.push({
          label: tc.label || ('Test Case ' + (i + 1)),
          input_json: tc.input_json,
          expected_json: expectedNormalized,
          actual_json: actualJson === undefined ? 'undefined' : actualJson,
          passed,
          error: null,
          durationMs: Math.max(0, Math.round((performance.now() - start) * 100) / 100),
        });
      } catch (runErr) {
        results.push({
          label: tc.label || ('Test Case ' + (i + 1)),
          input_json: tc.input_json,
          expected_json: tc.expected_json,
          actual_json: 'Error',
          passed: false,
          error: runErr && runErr.message ? runErr.message : String(runErr),
          durationMs: Math.max(0, Math.round((performance.now() - start) * 100) / 100),
        });
      }
    }

    self.postMessage({ fatalError: null, results });
  };
`;

export function runJsTestCasesInSandbox({ code, functionName, testCases = [], timeoutMs = 2000 }) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      resolve({
        fatalError: 'Browser Web Worker sandbox is unavailable in this environment.',
        results: [],
      });
      return;
    }

    if (!code || !code.trim()) {
      resolve({
        fatalError: 'Please write your JavaScript solution before running tests.',
        results: [],
      });
      return;
    }

    const blob = new Blob([WORKER_SOURCE], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl);

    let settled = false;
    const cleanup = () => {
      clearTimeout(timer);
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
    };

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve({
          fatalError: `Execution timed out after ${timeoutMs}ms (possible infinite loop).`,
          results: testCases.map((tc, i) => ({
            label: tc.label || `Test Case ${i + 1}`,
            input_json: tc.input_json,
            expected_json: tc.expected_json,
            actual_json: 'Timeout',
            passed: false,
            error: `Timed out after ${timeoutMs}ms`,
            durationMs: timeoutMs,
          })),
        });
      }
    }, timeoutMs);

    worker.onmessage = (event) => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve(event.data || { fatalError: null, results: [] });
      }
    };

    worker.onerror = (err) => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve({
          fatalError: err?.message || 'Sandbox runtime error.',
          results: [],
        });
      }
    };

    worker.postMessage({ code, functionName, testCases });
  });
}
