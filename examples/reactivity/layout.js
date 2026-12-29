// Reference layout host. Load as a classic script before evaluating the app.
// Each captured expression has an explicit read slot. Calling an event is
// a separate operation, even when the value of that slot is a function.
function jsxAttr(name, read) { return { slot: 'attr', name, read }; }
function jsxEscape(read) { return { slot: 'text', read }; }
function jsxTemplate(template, ...slots) { return { template, slots }; }
function jsxCreate(type, props) { return { type, props }; }

function panelFrame(render, view) {
  function group(site, key, children, persist = false) {
    return { type: '#group', site, key, children, persist, props: {} };
  }
  function instantiate(site, slots) {
    const props = { ...site.constants };
    for (const index of site.attrSlots) {
      const input = slots[index];
      props[input.name] = input.read();
    }
    const children = site.children.map(child => child.slotIndex === undefined
      ? instantiate(child, slots) : resolve(slots[child.slotIndex]));
    return { type: site.type, site, props, children };
  }
  function resolve(item) {
    if (Array.isArray(item)) return group('fragment', 0, item.map(resolve));
    if (item && item.template) return instantiate(item.template.root, item.slots);
    if (item && item.slot === 'text') return resolve(item.read());
    if (!item || !item.type) return { type: '#text', site: 'text', props: { text: String(item ?? '') }, children: [] };
    const type = item.type;
    const p = item.props;
    const children = [];
    if (type === 'for') {
      const source = p.items();
      const rows = Array.isArray(source) && view ? view(source) : source;
      const keys = new Set();
      const pending = [];
      for (const row of rows) {
        const key = p.key ? p.key(row) : pending.length;
        if (keys.has(key)) throw new TypeError('Duplicate sibling key');
        keys.add(key);
        pending.push({ key, row });
      }
      for (const entry of pending) {
        children.push(group('row', entry.key, [resolve(p.children[0](entry.row))]));
      }
    } else if (type === 'if') {
      const i = p.when() ? 0 : 1;
      if (p.children[i]) children.push(group('arm', i, [resolve(p.children[i]())], p.persist[i]));
    } else if (type === 'match' || type === 'matchAll') {
      const subject = p.on();
      const arms = p.children[0];
      for (let i = 0; i < arms.length; ++i) {
        const arm = arms[i];
        if (arm.length === 1 ? !children.length : arm[0](subject)) {
          children.push(group('arm', i, [resolve(arm[arm.length - 1]())], p.persist[i]));
          if (type === 'match') break;
        }
      }
    } else {
      const props = {};
      for (const name of Object.keys(p)) {
        const slot = p[name];
        props[name] = slot && slot.slot === 'attr' ? slot.read() : slot;
      }
      if (typeof type === 'function') return group(type, 0, [resolve(type(props))]);
      return { type, site: type, props, children: (props.children || []).map(resolve) };
    }
    return { ...group(type, 0, children), keyed: true };
  }
  try {
    return { root: resolve(render()) };
  } catch (error) {
    return { error };
  }
}

function mountPanel(render, effect, view, paint, report) {
  let closed = false;
  let nextId = 0;
  const owner = { root: null, error: null, listeners: 0, focus: null, frames: 0 };
  function walk(node, visit) {
    if (!node) return;
    visit(node);
    for (const child of node.children) walk(child, visit);
  }
  function suspend(node) {
    walk(node, child => {
      child.active = false;
      child.props = {};
      child.events = {};
    });
  }
  function patch(old, fresh) {
    if (old && (old.site !== fresh.site || old.type !== fresh.type)) {
      suspend(old);
      old = null;
    }
    const node = old || { id: ++nextId, children: [], cache: new Map(), events: {} };
    node.site = fresh.site;
    node.type = fresh.type;
    node.key = fresh.key;
    node.persist = fresh.persist;
    node.active = true;
    node.props = fresh.props;
    const events = {};
    for (const name of ['click', 'change', 'input']) {
      if (typeof node.props[name] !== 'function') continue;
      const token = node.props.incarnation;
      const place = node.props.placement;
      const oldHandler = node.events[name];
      if (oldHandler && oldHandler.token === token && oldHandler.place === place) {
        events[name] = oldHandler;
      } else {
        const send = (...args) => {
          if (closed || !node.active || node.events[name] !== send ||
              node.props.disabled || node.props.enabled === false) return false;
          return node.props[name](...args);
        };
        send.token = token;
        send.place = place;
        events[name] = send;
      }
      owner.listeners++;
    }
    node.events = events;
    const pool = node.cache;
    node.children.forEach((child, i) => pool.set(fresh.keyed ? child.key : i, child));
    node.children = fresh.children.map((child, i) => {
      const key = fresh.keyed ? child.key : i;
      const previous = pool.get(key);
      pool.delete(key);
      return patch(previous, child);
    });
    for (const [key, child] of pool) {
      suspend(child);
      if (!child.persist) pool.delete(key);
    }
    return node;
  }
  owner.nodes = type => {
    const result = [];
    walk(owner.root, node => { if (node.type === type) result.push(node); });
    return result;
  };
  owner.select = (node, start, end) => { owner.focus = { node, start, end }; };
  const stop = effect(() => panelFrame(render, view), frame => {
    if (closed) return;
    owner.frames++;
    owner.listeners = 0;
    owner.error = frame.error;
    if (frame.root) owner.root = patch(owner.root, frame.root);
    else {
      suspend(owner.root);
      owner.root = null;
    }
    if (owner.focus && !owner.focus.node.active) owner.focus = null;
    if (paint) paint(owner);
    if (!frame.root && report) report(frame.error);
  });
  owner.close = () => {
    if (closed) return;
    closed = true;
    stop();
    suspend(owner.root);
    owner.root = null;
    owner.focus = null;
    owner.listeners = 0;
    if (paint) paint(owner);
  };
  return owner;
}
