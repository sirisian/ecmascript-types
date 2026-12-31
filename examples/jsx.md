# Reactive Views

A keyed row can move, get a replacement object and keep keyboard focus. Its event must use the current record. A constant template holds the shape of the row. Each mounted instance owns its inputs, active branches, event handles and layout state.

```js
import jsx from "./jsx.js" with { preprocessor: "true" };
import { effect, view } from "std:reactivity";

const List = () => @jsx {
  <panel>
    @for (const job of jobs) @key(job.id) {
      const id = job.id;
      <button text={job.title} click={() => finish(id)} />;
    }
  </panel>;
};
const panel = mountPanel(List, effect, view);
```

A write through an old alias of `jobs` is visible. A setup-time `const title = job.title` keeps its scalar. The same distinction applies to an eager `jobs.filter(keep)`. Use `view(jobs).filter(keep)` to retain a query over this array, or read the array binding inside an evaluator to follow its replacement.

## Running It

Save the first code fence under [The Macro](#the-macro) as `jsx.js` and run [The Demo](#the-demo) as a module with the runtime types extension. Load [layout.js](reactivity/layout.js) as a classic script in the same realm first. This supplies the helpers emitted by the macro. The example fixtures use the same helpers. Import the preprocessor in every compilation unit that contains `@jsx`. An import in the caller or a later dynamic import arrives too late.

The module loader evaluates the preprocessor before compiling the importing body. The captured text belongs to this scanner. It delegates expression and statement ranges to `stream.parse`. Expansion is checked in the consumer's lexical environment. No tag grammar, event name or layout policy enters the ECMAScript parser.

## Four Rules

1. A site builds static metadata once with `constant { }`. Keep the template private and treat it as immutable. No instance writes into its constants, child descriptions or slot tables.
2. Capture a dynamic expression as a zero-argument function. A tagged input distinguishes an evaluator from a function-valued result. Evaluating `() => finish` obtains a function. Only an event calls it.
3. The controller selects a source or arm. Evaluate the current key in row scope. Construct only the selected bodies. An inactive `@persist` arm retains local widget identity with its handlers suspended. Returning to the arm creates fresh event authority.
4. Check the complete candidate before exposing a child. Identity is local to an owner, parent, compatible site and key. Refresh props and handlers even when text compares equal. A saved command must also check current permission and identity immediately before committing, including after an await.

## What It Compiles To

Here is a hand expansion of a single button in a row factory. The macro also emits the slot targets and kinds for the host.

```js
const renderRow = job => {
  const id = job.id;
  return jsxTemplate(constant {
    const root = { type: "button", constants: {}, attrSlots: [0, 1], children: [] };
    ({ id: 0, root, slotCount: 2, slotKinds: ["attr", "attr"], slotTargets: [root, root] });
  }, jsxAttr("text", () => job.title), jsxAttr("click", () => () => finish(id)));
};
const loop = jsxCreate("for", {
  items: () => jobs, key: job => job.id, children: [renderRow]
});
```

An expression child becomes `jsxEscape(() => expression)`. A component receives evaluated input values. An `if` has a `when` evaluator and branch factories. A `match` has an `on` evaluator and ordered predicate/factory pairs. A `for` has a source evaluator, an optional key function and a factory. The ordinary iteration observes the reached sequence, with no reference-loop pin. Repeated keys in one loop invalidate the candidate. Separate loop owners can use the same key independently.

## The Macro

The first snippet. It parses the region's tokens into a node tree and emits tokens back.

```js
// jsx.js - a JSX macro that owns its grammar.
//
// The region is CAPTURED, so the engine parses none of it. This macro scans the
// text, decides every syntax question itself, and delegates exactly one thing:
// ranges that are ECMAScript go back to the engine through
// `stream.parse(start, end, goal)`, which answers tokens threaded from that
// parse. That is the only thing a macro cannot do for itself - whether `/`
// begins a regular expression or a division is not decidable lexically.
//
// Everything else here is a choice, not a rule. A variant wanting `{#if}`
// instead of `@if`, or a different interpolation delimiter, changes this file
// and nothing else.

export default function jsx(stream: TokenStream, context: Reflect.Block): [].<Token> {
  // The SOURCE text, not `String(stream)`. `toString` renders the TOKENS, so it
  // differs from the source by whatever is not a token - a comment, most
  // obviously - and `stream.parse(start, end)` indexes the source. Scanning the
  // rendering while delegating against the source is off by exactly those
  // characters, and the delegated range then starts mid-comment.
  const span = stream[0] ? stream[0].span : undefined;
  const text = span && span.source && typeof span.source.text === 'string'
    ? span.source.text
    : String(stream);
  const open = text.indexOf('{');
  const close = text.lastIndexOf('}');
  if (open === undefined || close === undefined || close < open) { throw new SyntaxError('a jsx region is a block'); }
  const out = new Out(stream, span, text);
  const nodes = new Scanner(text, open + 1, close, out).scanRegion();
  return out.emitRegion(nodes);
}

// ===========================================================================
// Scanner - text to nodes. Every syntax decision lives here.
// ===========================================================================

const CONSTRUCTS = ['if', 'for', 'match'];

class Scanner {
  constructor(text, from, to, out) {
    this.text = text;
    this.i = from;
    this.end = to;
    this.out = out;
  }

  /**
   * Whitespace AND comments.
   *
   * A region is source, so it has comments in it - and skipping only whitespace
   * left `// like this` at the head of a statement run, which was then delegated
   * to the engine starting mid-comment and refused. Comments are trivia to every
   * consumer here: a statement run must not begin with one, and a construct must
   * be findable past one.
   */
  ws() {
    for (;;) {
      while (this.i < this.end && /\s/.test(this.text[this.i])) { this.i += 1; }
      if (this.at('//')) {
        while (this.i < this.end && this.text[this.i] !== '\n') { this.i += 1; }
        continue;
      }
      if (this.at('/*')) {
        const close = this.text.indexOf('*/', this.i + 2);
        this.i = close === undefined ? this.end : close + 2;
        continue;
      }
      return;
    }
  }

  at(s) { return this.text.startsWith(s, this.i); }

  /** The region's top level: statements, with markup where a `<` begins one. */
  scanRegion() {
    const nodes = [];
    for (;;) {
      this.ws();
      if (this.i >= this.end) { return nodes; }
      if (this.at('<')) { nodes.push(this.element()); continue; }
      if (this.at('@') && this.construct(1)) { nodes.push(this.constructNode(1)); continue; }
      // A BARE construct, inside a block. No sigil is needed here - there is no
      // child text to be ambiguous with - and it must be recognised rather than
      // swallowed into a statement run: its arms and branches hold markup, which
      // the engine does not parse and would refuse.
      if (this.construct(0)) { nodes.push(this.constructNode(0)); continue; }
      // Ordinary JavaScript. Collected to the end of the statement and handed
      // BACK to the engine - the macro does not parse JS, it delegates it.
      const start = this.i;
      const stop = this.statementEnd();
      // A run that is only whitespace or a stray `;` is not a statement. Emitting
      // it anyway put an empty statement at the head of every region - harmless
      // and wrong, and it makes the output unreadable.
      if (this.text.slice(start, stop).replace(/[\s;]/g, '') !== '') {
        nodes.push({ k: 'js', from: start, to: stop });
      }
      this.i = stop === start ? stop + 1 : stop;
    }
  }

  /** A statement ends at its `;`, or where markup begins at brace depth 0. */
  statementEnd() {
    let depth = 0;
    let i = this.i;
    while (i < this.end) {
      const c = this.text[i];
      if (c === '"' || c === "'" || c === '`') { i = this.skipString(i); continue; }
      if (c === '(' || c === '[' || c === '{') { depth += 1; i += 1; continue; }
      if (c === ')' || c === ']' || c === '}') { depth -= 1; i += 1; continue; }
      if (c === '/' && (this.text[i + 1] === '/' || this.text[i + 1] === '*')) {
        // A comment inside a statement run is fine - it is the engine's to skip -
        // but one that STARTS a run is not, and `ws` has already handled that.
        const close = this.text[i + 1] === '/' ? this.text.indexOf('\n', i) : this.text.indexOf('*/', i + 2);
        i = close === undefined ? this.end : this.text[i + 1] === '/' ? close : close + 2;
        continue;
      }
      if (depth === 0 && c === ';') { return i + 1; }
      if (depth === 0 && c === '<' && /[A-Za-z]/.test(this.text[i + 1] || '')) { return i; }
      // A sigil'd construct ends the run before it, or the whole construct is
      // swallowed into a statement and handed to the engine, which cannot parse
      // `@if` in that position.
      if (depth === 0 && c === '@' && CONSTRUCTS.some((w) => new RegExp(`^${w}\\b`).test(this.text.slice(i + 1)))) { return i; }
      i += 1;
    }
    return this.end;
  }

  skipString(i) {
    const quote = this.text[i];
    let j = i + 1;
    while (j < this.text.length) {
      if (this.text[j] === '\\') { j += 2; continue; }
      if (this.text[j] === quote) { return j + 1; }
      j += 1;
    }
    return this.text.length;
  }

  construct(offset) {
    const rest = this.text.slice(this.i + offset);
    return CONSTRUCTS.some((w) => new RegExp(`^${w}\\b`).test(rest));
  }

  // -- markup --------------------------------------------------------------

  element() {
    this.i += 1; // `<`
    if (this.at('>')) { this.i += 1; return { k: 'frag', children: this.children('') }; }
    const tag = this.name();
    const props = [];
    for (;;) {
      this.ws();
      if (this.i >= this.end || this.at('>') || this.at('/')) { break; }
      const name = this.name();
      this.ws();
      if (this.at('=')) {
        this.i += 1;
        this.ws();
        if (this.at('{')) {
          props.push({ name, expr: this.balanced('{', '}') });
        } else {
          const q = this.i;
          this.i = this.skipString(this.i);
          props.push({ name, literal: this.text.slice(q, this.i) });
        }
      } else {
        props.push({ name, boolean: true });
      }
    }
    if (this.at('/')) { this.i += 2; return { k: 'el', tag, props, children: [] }; }
    this.i += 1; // `>`
    return { k: 'el', tag, props, children: this.children(tag) };
  }

  name() {
    const start = this.i;
    while (this.i < this.end && /[-A-Za-z0-9_$.:]/.test(this.text[this.i])) { this.i += 1; }
    return this.text.slice(start, this.i);
  }

  children(tag) {
    const nodes = [];
    for (;;) {
      if (this.i >= this.end) { throw new SyntaxError(`unclosed <${tag}>`); }
      if (this.at('</')) {
        this.i += 2;
        const closing = tag === '' ? '' : this.name();
        if (closing !== tag) { throw new SyntaxError(`</${closing}> does not close <${tag}>`); }
        this.ws();
        this.i += 1; // `>`
        return nodes;
      }
      if (this.at('<')) { nodes.push(this.element()); continue; }
      if (this.at('{')) { nodes.push({ k: 'expr', range: this.balanced('{', '}') }); continue; }
      // The `@` sigil. A marker is needed BETWEEN TAGS because child text is
      // possible there and a bare `if (` could be either - which every framework
      // that faced this concluded. It is this macro's rule, not the language's.
      if (this.at('@') && this.construct(1)) { nodes.push(this.constructNode(1)); continue; }
      const start = this.i;
      while (this.i < this.end && !this.at('<') && !this.at('{')
        && !(this.at('@') && this.construct(1))) { this.i += 1; }
      if (this.i > start) { nodes.push({ k: 'text', value: this.text.slice(start, this.i) }); }
    }
  }

  /** `{ ... }` or `( ... )`, answering the range INSIDE the delimiters. */
  balanced(o, c) {
    const start = this.i;
    let depth = 0;
    while (this.i < this.text.length) {
      const ch = this.text[this.i];
      if (ch === '"' || ch === "'" || ch === '`') { this.i = this.skipString(this.i); continue; }
      if (ch === o) { depth += 1; }
      if (ch === c) {
        depth -= 1;
        if (depth === 0) { this.i += 1; return { from: start + 1, to: this.i - 1 }; }
      }
      this.i += 1;
    }
    throw new SyntaxError(`unbalanced ${o}`);
  }

  // -- constructs ----------------------------------------------------------

  constructNode(offset) {
    this.i += offset;
    const word = this.name();
    if (word === 'if') { return this.ifNode(); }
    if (word === 'for') { return this.forNode(); }
    return this.matchNode();
  }

  decorations() {
    const deco = {};
    for (;;) {
      this.ws();
      if (!this.at('@')) { return deco; }
      this.i += 1;
      const name = this.name();
      deco[name] = this.at('(') ? this.balanced('(', ')') : true;
    }
  }

  ifNode() {
    this.ws();
    const cond = this.balanced('(', ')');
    const deco = this.decorations();
    this.ws();
    const body = this.blockChildren();
    let alt = null;
    let altDeco = {};
    this.ws();
    if (/^else\b/.test(this.text.slice(this.i))) {
      this.i += 4;
      this.ws();
      if (/^if\b/.test(this.text.slice(this.i))) { this.i += 2; alt = [this.ifNode()]; } else {
        altDeco = this.decorations();
        this.ws();
        alt = this.blockChildren();
      }
    }
    return {
      k: 'if', cond, body, deco, alt, altDeco,
    };
  }

  forNode() {
    this.ws();
    const head = this.balanced('(', ')');
    const deco = this.decorations();
    this.ws();
    const body = this.blockChildren();
    return {
      k: 'for', head, body, deco,
    };
  }

  matchNode() {
    this.ws();
    const all = /^all\b/.test(this.text.slice(this.i));
    if (all) { this.i += 3; this.ws(); }
    const subject = this.balanced('(', ')');
    this.ws();
    const block = this.balanced('{', '}');
    const arms = new Scanner(this.text, block.from, block.to, this.out).scanArms();
    this.i = block.to + 1;
    this.ws();
    if (this.at(';')) { this.i += 1; }
    return { k: 'match', all, subject, arms };
  }

  blockChildren() {
    const block = this.balanced('{', '}');
    const inner = new Scanner(this.text, block.from, block.to, this.out);
    const nodes = inner.scanRegion();
    this.i = block.to + 1;
    return nodes;
  }

  scanArms() {
    const arms = [];
    for (;;) {
      this.ws();
      if (this.i >= this.end) { return arms; }
      if (this.at(';')) { this.i += 1; continue; }
      let pattern = null;
      if (/^when\b/.test(this.text.slice(this.i))) {
        this.i += 4;
        const start = this.i;
        while (this.i < this.end && !this.at(':')) { this.i += 1; }
        pattern = { from: start, to: this.i };
      } else if (/^default\b/.test(this.text.slice(this.i))) {
        this.i += 7;
      } else {
        throw new SyntaxError('a match clause begins with `when` or `default`');
      }
      this.i += 1; // `:`
      const deco = this.decorations();
      this.ws();
      // An arm's body is ONE node, and markup is the commonest. `statementEnd`
      // stops at a `<` because at the region's top level markup begins a new
      // thing - inside an arm the markup IS the body, so it must not.
      let body;
      if (this.at('{')) {
        body = this.blockChildren();
      } else if (this.at('<')) {
        body = [this.element()];
        this.ws();
        if (this.at(';')) { this.i += 1; }
      } else if (this.at('@') && this.construct(1)) {
        body = [this.constructNode(1)];
      } else {
        const start = this.i;
        const stop = this.statementEnd();
        body = start === stop ? [] : [{ k: 'js', from: start, to: stop }];
        this.i = stop === start ? stop + 1 : stop;
      }
      arms.push({ pattern, body, deco });
    }
  }
}

// ===========================================================================
// Out - nodes to tokens. Every ECMAScript range goes back to the engine.
// ===========================================================================

class Out {
  constructor(stream, span, text) {
    this.stream = stream;
    this.span = span;
    this.text = text;
    this.n = 0;
  }

  /**
   * The delegation. A range that is ECMAScript is handed to the engine, and what
   * comes back is threaded from THAT parse - so a regular expression in a prop
   * is one token, and a template literal is one token. Re-lexing the slice here
   * would give four tokens and a backtick, and no way to tell a regular
   * expression from a division.
   */
  parse(range, goal) {
    return Array.from(this.stream.parse(range.from, range.to, goal || 'expression'));
  }

  gensym(base) { this.n += 1; return `$${base}${this.n}`; }

  k(kind, value) { return { kind, value, span: this.span }; }
  g(value, tokens) { return { kind: 'group', value, span: this.span, tokens }; }
  id(n) { return this.k('identifier', n); }
  p(v) { return this.k('punctuator', v); }
  str(s) { return this.k('string', JSON.stringify(s)); }
  num(n) { return this.k('numeric', String(n)); }

  call(name, args) {
    const inner = [];
    args.forEach((a, i) => { if (i > 0) { inner.push(this.p(',')); } inner.push(...a); });
    return [this.id(name), this.g('(', inner)];
  }

  object(entries) {
    const inner = [];
    entries.forEach(([key, value], i) => {
      if (i > 0) { inner.push(this.p(',')); }
      inner.push(this.id(key), this.p(':'), ...value);
    });
    return [this.g('{', inner)];
  }

  array(items) {
    const inner = [];
    items.forEach((item, i) => { if (i > 0) { inner.push(this.p(',')); } inner.push(...item); });
    return [this.g('[', inner)];
  }

  arrow(params, body) { return [this.g('(', params), this.p('=>'), this.g('(', body)]; }

  /** Statements run, then the last value is the region's. */
  emitRegion(nodes) {
    const stmts = nodes.filter((n) => n.k === 'js');
    const values = nodes.filter((n) => n.k !== 'js').map((n) => this.emit(n));
    let value;
    if (values.length === 0) { value = [this.id('undefined')]; } else if (values.length === 1) {
      [value] = values;
    } else { value = this.array(values); }
    if (stmts.length === 0) { return value; }
    const inner = [];
    for (const s of stmts) { inner.push(...this.parse(s, 'statements')); }
    inner.push(...value, this.p(';'));
    return [this.id('do'), this.g('{', inner)];
  }

  emit(node) {
    switch (node.k) {
      case 'el': return this.element(node);
      case 'frag': return this.array(node.children.map((c) => this.emit(c)));
      case 'text': return [this.str(node.value)];
      case 'expr': return this.call('jsxEscape', [this.arrow([], this.parse(node.range))]);
      case 'js': return this.parse(node, 'statements');
      case 'if': return this.ifCall(node);
      case 'for': return this.forCall(node);
      case 'match': return this.matchCall(node);
      default: throw new SyntaxError(`cannot emit ${node.k}`);
    }
  }

  templatable(node) { return node.k === 'el' && !/^[A-Z]/.test(node.tag); }

  /** A static subtree becomes a ParsedTemplate hoisted into a `constant { }`. */
  element(node) {
    if (!this.templatable(node)) { return this.createElement(node); }
    const dynamics = [];
    const build = [];
    const slotKinds = [];
    const slotTargets = [];
    const walk = (el) => {
      const name = this.gensym('e');
      const constants = [];
      const attrSlots = [];
      for (const prop of el.props) {
        if (prop.literal !== undefined) { constants.push([prop.name, [this.k('string', prop.literal)]]); } else if (prop.boolean) { constants.push([prop.name, [this.id('true')]]); } else {
          const idx = dynamics.length;
          dynamics.push(this.call('jsxAttr', [[this.str(prop.name)], this.arrow([], this.parse(prop.expr))]));
          slotKinds.push('attr');
          slotTargets.push(name);
          attrSlots.push(idx);
        }
      }
      build.push(
        this.id('const'), this.id(name), this.p('='),
        ...this.object([
          ['type', [this.str(el.tag)]],
          ['constants', this.object(constants)],
          ['children', this.array([])],
          ['attrSlots', this.array(attrSlots.map((i) => [this.num(i)]))],
        ]),
        this.p(';'),
      );
      for (const child of el.children) {
        if (child.k === 'text' && child.value.trim() === '') { continue; }
        if (this.templatable(child)) {
          const childName = walk(child);
          build.push(this.id(name), this.p('.'), this.id('children'), this.p('.'), this.id('push'), this.g('(', [this.id(childName)]), this.p(';'));
        } else {
          const idx = dynamics.length;
          dynamics.push(this.emit(child));
          slotKinds.push('child');
          slotTargets.push(name);
          build.push(this.id(name), this.p('.'), this.id('children'), this.p('.'), this.id('push'), this.g('(', this.object([['slotIndex', [this.num(idx)]]])), this.p(';'));
        }
      }
      return name;
    };
    const root = walk(node);
    build.push(this.g('(', this.object([
      ['id', [this.num(0)]],
      ['root', [this.id(root)]],
      ['slotCount', [this.num(dynamics.length)]],
      ['slotKinds', this.array(slotKinds.map((s) => [this.str(s)]))],
      ['slotTargets', this.array(slotTargets.map((t) => [this.id(t)]))],
    ])), this.p(';'));
    return this.call('jsxTemplate', [[this.id('constant'), this.g('{', build)], ...dynamics]);
  }

  createElement(node) {
    const entries = [];
    for (const prop of node.props) {
      if (prop.literal !== undefined) { entries.push([prop.name, [this.k('string', prop.literal)]]); } else if (prop.boolean) { entries.push([prop.name, [this.id('true')]]); } else { entries.push([prop.name, this.call('jsxAttr', [[this.str(prop.name)], this.arrow([], this.parse(prop.expr))])]); }
    }
    if (node.children.length > 0) {
      entries.push(['children', this.array(node.children.filter((c) => !(c.k === 'text' && c.value.trim() === '')).map((c) => this.emit(c)))]);
    }
    const tag = /^[A-Z]/.test(node.tag) ? [this.id(node.tag)] : [this.str(node.tag)];
    return this.call('jsxCreate', [tag, this.object(entries)]);
  }

  ifCall(node) {
    const entries = [['when', this.arrow([], this.parse(node.cond))]];
    const branches = [this.arrow([], this.emitRegion(node.body))];
    if (node.alt) { branches.push(this.arrow([], this.emitRegion(node.alt))); }
    entries.push(['children', this.array(branches)]);
    entries.push(['persist', this.array([node.deco, node.altDeco].map(d => [this.id(d.persist ? 'true' : 'false')]))]);
    return this.call('jsxCreate', [[this.str('if')], this.object(entries)]);
  }

  forCall(node) {
    // `const x of xs` - split by the macro, and the iterable delegated.
    const head = this.text.slice(node.head.from, node.head.to);
    const of = /\bof\b/.exec(head);
    if (!of) { throw new SyntaxError('a `for` in a jsx region is a `for...of`'); }
    const binding = head.slice(0, of.index).replace(/^\s*(const|let|var)\s+/, '').trim();
    const iterable = { from: node.head.from + of.index + 2, to: node.head.to };
    const entries = [['items', this.arrow([], this.parse(iterable))]];
    if (node.deco.key) {
      entries.push(['key', [this.g('(', [this.id(binding)]), this.p('=>'), this.g('(', this.parse(node.deco.key))]]);
    }
    entries.push(['children', this.array([[this.g('(', [this.id(binding)]), this.p('=>'), this.g('(', this.emitRegion(node.body))]])]);
    if (node.deco.persist) { entries.push(['persist', [this.id('true')]]); }
    return this.call('jsxCreate', [[this.str('for')], this.object(entries)]);
  }

  matchCall(node) {
    const subject = this.gensym('s');
    const arms = node.arms.map((arm) => {
      const factory = this.arrow([], this.emitRegion(arm.body));
      if (arm.pattern === null) { return this.array([factory]); }
      // `when _:` is the wildcard, not a reference to a binding called `_`.
      // Emitting it as one produced `"_" is not defined` at RUN time - the arm
      // compiled, and failed when the controller tested it.
      if (this.text.slice(arm.pattern.from, arm.pattern.to).trim() === '_') {
        return this.array([[this.g('(', []), this.p('=>'), this.g('(', [this.id('true')])], factory]);
      }
      const pattern = this.parse(arm.pattern);
      return this.array([
        [this.g('(', [this.id(subject)]), this.p('=>'), this.g('(', [this.id(subject), this.p('==='), ...pattern])],
        factory,
      ]);
    });
    const entries = [
      ['on', this.arrow([], this.parse(node.subject))],
      ['persist', this.array(node.arms.map(arm => [this.id(arm.deco.persist ? 'true' : 'false')]))],
      ['children', this.array([this.array(arms)])],
    ];
    return this.call('jsxCreate', [[this.str(node.all ? 'matchAll' : 'match')], this.object(entries)]);
  }
}

// `context: Reflect.Block` declares WHERE this macro applies. It is OPTIONAL - a
// macro declaring no context takes any position - and this one only ever means
// anything on a block, so it says so and `@jsx class C {}` is refused at the
// decoration rather than failing inside the scanner.
//
// The context carries `kind` and nothing else, because a replacement decorator
// receives the tokens of what it decorates: everything else a runtime context
// carries syntactically is already in them.
//
// Nothing declares that the region is CAPTURED, because nothing needs to.
// `sec-preprocessor-modules`: "A replacement decorator's region is captured,
// always, because it is a replacement decorator ... Capture is not a mode a
// macro selects; it follows from what a replacement decorator is." The signature
// above - a `TokenStream` in, a `[].<Token>` out - is the whole declaration.
```

## The Demo

This example uses the same plan for two inventories. The first two checks verify that both render calls share a template and that its constants contain no row state. The remaining checks read the live filter and then exercise a current event. The two effects are returned to the caller for independent disposal.

```js
import jsx from "./jsx.js" with { preprocessor: "true" };
import { memo, effect, view } from "std:reactivity";

const stock = [{ id: "a", name: "red", count: 1 }, { id: "b", name: "amber", count: 0 }];
const available = view(stock).filter(item => item.count > 0);
@memo const title = String(available.length) + " available";

function sell(id) {
  const current = available.snapshot().find(item => item.id === id);
  if (!current) return false;
  current.count--;
  return true;
}

const Inventory = () => @jsx {
  <panel role="inventory">
    <label text={title} />
    @for (const item of available) @key(item.id) {
      const id = item.id;
      <button text={item.name} click={() => sell(id)} />;
    }
  </panel>;
};

const left = Inventory(), right = Inventory();
console.log("shared", left.template === right.template);
console.log("static", left.template.root.constants.role === "inventory");
console.log("initial", title === "1 available");
const frame = () => panelFrame(Inventory, view).root.children[1].children[0].children[0];
const initial = frame();
console.log("first", initial.props.text);
stock[1].count++;
initial.props.click();
console.log("next", frame().props.text);

export const first = mountPanel(Inventory, effect, view);
export const second = mountPanel(Inventory, effect, view);
```

The log values are `true`, `true`, `true`, `"red"` and `"amber"`. After the first delivery each panel has its own Amber button. Call `first.close()` and `second.close()` to release both.

## Further Examples

The [todo list](reactivity/src/todo.rt.js) reads the replaceable `tasks` binding in the loop evaluator. Its count uses an eager filter inside a memo. An old array can still be edited after replacement without altering this panel.

The [dispatch board](reactivity/src/dispatch.rt.js) checks IDs across the whole source before filtering. Priority order comes from an indexed lookup. A saved B handler resolves the current B by ID. Replacing B therefore targets the new job. For reusable IDs that denote different entities, carry an incarnation in the command and the control's `incarnation` input. For an operation on just one occurrence, additionally compare a placement token and supply `placement`. Retire either event when its token changes. Keep the event-time check even if the next frame has yet to arrive.

The [picker](reactivity/src/picker.rt.js) shows both promotion and repeated options. Repeated mode gives each section a keyed loop. `recent/author` and `catalog/author` are different native values for the same selected entity. The first visible occurrence represents it. A hidden selection has the empty native value. A command naming an absent or unauthorized placement has no effect.

```js
const Details = () => @jsx {
  <panel>
    @if (expanded) @persist { <input value={draft} change={edit} />; }
    @match (state) {
      when "loading": @persist { <spinner />; }
      when "error": <label text={message} />;
      when _: <label text="Ready" />;
    };
  </panel>;
};
```

## Coverage Notes

The reference host stages one synchronous frame per mounted owner. It reads the condition separately from the selected factory, validates keys before entering row bodies and refreshes every reached slot. A controller and its selected body share the frame's subscription lifetime. Unselected bodies collect nothing. The host deliberately redraws the active subtree on a relevant change. An optimized host can split the readers while preserving the same publication boundary. A failed frame clears affected controls and reports only to the mount's error callback. The next successful frame reopens with fresh handlers. No journal or graph recorder is involved.

The scanner handles a simple loop binding, statements before markup, and equality, wildcard and default match arms. It delegates ordinary expressions. It does not implement destructuring heads, exhaustive pattern analysis or arbitrary statement interleaving. Template constants are internal metadata. Component props, including data functions, are evaluated by instance. `@persist` here is for branches. Removed rows lose event authority.

The engine compares a hand expansion with real preprocessor output. The [shared control trace](reactivity/render-trace.js) also drives a native layout check. Run `python3 examples/reactivity/render-check.py` with Node and PyQt5 installed. It paints offscreen text fields and a combo box, probes actual selection and Tab focus, and counts connected signals. Its input is the frame sequence from [the same reconciler](reactivity/layout.js) under manual scheduling. For a manual DOM check open [rendered.html](reactivity/rendered.html), press Enter five times and inspect the trace. Listener counts should be `3, 3, 3, 3, 3, 0`. These hosts exercise layout independently of the engine's job queue.
