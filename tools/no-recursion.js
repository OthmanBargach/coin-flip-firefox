// ESLint rule for "Power of Ten" rule 1: no function calls itself, directly or
// through other functions of the same file. Without recursion the call graph has
// no cycle, so the depth of the stack is known in advance.

/** Function that a call refers to, when its name is enough to tell. */
function calledFunction(node, scope) {
  if (node.callee.type !== 'Identifier') return null;
  const reference = scope.references.find(({ identifier }) => identifier === node.callee);
  const definition = reference?.resolved?.defs[0];
  if (definition?.type === 'FunctionName') return definition.node;
  if (definition?.type === 'Variable') return definition.node.init;
  return null; // a parameter or an import: its code is not here
}

/** Everything reachable from `start` by following calls. The loop visits each function once. */
function reachableFrom(start, calls) {
  const reached = new Set(calls.get(start));
  // A Set also iterates over the values added during the loop: this is what follows the calls.
  for (const node of reached) {
    for (const next of calls.get(node) ?? []) reached.add(next);
  }
  return reached;
}

export default {
  meta: {
    type: 'problem',
    docs: { description: 'forbid direct and indirect recursion' },
    messages: { recursion: 'Rule 1: this function ends up calling itself.' },
    schema: [],
  },
  create(context) {
    /** @type {Map<object, Set<object>>} For each function, the functions it calls. */
    const calls = new Map();
    const stack = [];
    const enter = (node) => {
      stack.push(node);
      calls.set(node, new Set());
    };
    const leave = () => stack.pop();
    return {
      FunctionDeclaration: enter,
      FunctionExpression: enter,
      ArrowFunctionExpression: enter,
      'FunctionDeclaration:exit': leave,
      'FunctionExpression:exit': leave,
      'ArrowFunctionExpression:exit': leave,
      CallExpression(node) {
        const target = calledFunction(node, context.sourceCode.getScope(node));
        if (target === null) return;
        // The call also counts for the functions around it, which contain this code.
        for (const caller of stack) calls.get(caller).add(target);
      },
      'Program:exit'() {
        for (const node of calls.keys()) {
          if (reachableFrom(node, calls).has(node)) context.report({ node, messageId: 'recursion' });
        }
      },
    };
  },
};
