/** Crée un élément. Les textes passent par le DOM : aucun HTML venu des données n'est interprété. */
export function node(tag, attributes = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) {
    if (typeof value === 'function') element.addEventListener(name.slice(2), value);
    else if (value !== null) element.setAttribute(name, value);
  }
  element.append(...children);
  return element;
}

const inline = (text) =>
  text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/).map((part) => {
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
    if (link) return node('a', { href: link[2], target: '_blank', rel: 'noopener noreferrer' }, link[1]);
    if (part.startsWith('**') && part.length > 4) return node('strong', {}, part.slice(2, -2));
    if (part.startsWith('`') && part.length > 2) return node('code', {}, part.slice(1, -1));
    return part;
  });
const cells = (line) => line.replace(/^\||\|\s*$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|'));

/** Sous-ensemble de Markdown utilisé par les dossiers : titres, listes, citations, tableaux. */
export function markdown(text) {
  const root = node('div', { class: 'doc' });
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const heading = /^(#{1,4}) (.*)/.exec(line);
    if (heading) root.append(node(`h${Math.min(6, heading[1].length + 3)}`, {}, ...inline(heading[2])));
    else if (line.startsWith('|')) {
      const rows = [];
      for (; lines[i]?.startsWith('|'); i += 1) if (!/^\|[\s:|-]+$/.test(lines[i])) rows.push(cells(lines[i]));
      i -= 1;
      const row = (tag, list) => node('tr', {}, ...list.map((c) => node(tag, {}, ...inline(c))));
      root.append(node('div', { class: 'scroll' }, node('table', {}, node('thead', {}, row('th', rows[0] ?? [])), node('tbody', {}, ...rows.slice(1).map((r) => row('td', r))))));
    } else if (/^\s*- /.test(line)) {
      const items = [];
      for (; /^\s*- /.test(lines[i] ?? ''); i += 1) items.push(node('li', {}, ...inline(lines[i].replace(/^\s*- /, ''))));
      i -= 1;
      root.append(node('ul', {}, ...items));
    } else if (line.startsWith('> ')) root.append(node('blockquote', {}, ...inline(line.slice(2))));
    else if (line.trim()) root.append(node('p', {}, ...inline(line)));
  }
  return root;
}
