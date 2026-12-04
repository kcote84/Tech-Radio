'use strict';

(() => {
  const by = id => document.getElementById(id);
  const dialog = by('glossary');
  const trigger = by('glossary-open');
  const search = by('glossary-search');
  const category = by('glossary-category');
  const results = by('glossary-results');
  const mode = by('glossary-benchmarks');
  const hasBenchmarks = () => mode.getAttribute('aria-pressed') === 'true';
  const savedCategories = new Map();
  const examples = new Map(spectrumExamples.map(entry => [entry.ref, entry]));

  function fold(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe').replace(/(\d)[ \u00a0\u202f](?=\d{3}\b)/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function sourceLink(label, url, prefix) {
    const source = element('a', 'Consulter ' + label);
    source.id = prefix + fold(label).replaceAll(' ', '-');
    source.href = url;
    source.tabIndex = 0; // Inclure les sources dans le parcours Tab de WebKit.
    return source;
  }

  function valueTable(entry) {
    const table = document.createElement('table');
    table.setAttribute('aria-label', entry.code);
    const header = table.createTHead().insertRow();
    for (const label of entry.columns) {
      const cell = element('th', label);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = table.createTBody();
    for (const [label, ...values] of entry.rows) {
      const row = body.insertRow();
      const key = element('th', label);
      key.scope = 'row';
      row.append(key);
      for (const value of values) row.insertCell().textContent = value;
    }
    return table;
  }

  function article(entry, numeric) {
    const node = document.createElement('article');
    node.append(element('h4', entry.code));
    if (entry.fr) node.append(element('strong', entry.fr));
    if (entry.en) {
      const english = element('span', entry.en);
      english.lang = 'en';
      node.append(english);
    }
    if (entry.rows) node.append(valueTable(entry));
    if (entry.note) node.append(element('p', entry.note));
    const example = !numeric && examples.get(entry.code);
    if (example) {
      node.append(element('h5', example.code === entry.code ? 'Champ d’application au Canada' : example.code),
        valueTable(example), element('p', example.note));
    }
    if (entry.url) {
      node.append(sourceLink(entry.code, entry.url, 'glossary-source-'));
    }
    return node;
  }

  function indexSections(sections) {
    return sections.map(section => ({
      ...section,
      entries: section.entries.map(entry => {
        const example = section.type ? entry : examples.get(entry.code);
        const text = [section.name, section.type, section.direction, section.scope, section.detail, entry.code, entry.fr, entry.en, entry.note,
          example?.code, example?.ref, example?.note, ...(example?.columns || []), ...(example?.rows || []).flat()];
        return {entry, codes: entry.code.split('/').map(code => fold(code).replaceAll(' ', '')), text: fold(text.join(' '))};
      })
    }));
  }

  const glossary = indexSections(glossarySections);
  const benchmarks = indexSections(benchmarkSections);
  function setCategories() {
    const names = hasBenchmarks() ? benchmarks.map(s => s.type) : glossary.map(s => s.name);
    category.replaceChildren(new Option('Toutes les catégories', ''));
    for (const name of new Set(names)) category.add(new Option(name, name));
    category.value = savedCategories.get(hasBenchmarks()) || '';
  }

  function sourceDetails(section, matches) {
    const details = document.createElement('details');
    details.className = 'benchmark-sources';
    details.id = 'benchmark-notes-' + fold(section.name).replaceAll(' ', '-');
    const summary = element('summary', section.detail ? 'Portée, bornes et source' : 'Sources des repères');
    summary.id = details.id + '-toggle';
    details.append(summary);
    if (section.detail) details.append(element('p', section.detail));
    const sources = matches[0].entry.ref ? matches.map(item => item.entry.ref) : section.sources;
    for (const name of sources) details.append(sourceLink(name, benchmarkSources.get(name), 'benchmark-source-'));
    details.append(element('p', 'Les documents liés nécessitent Internet.'));
    return details;
  }

  function render() {
    const query = fold(search.value);
    const words = query.split(' ');
    const code = query.replaceAll(' ', '');
    const exact = item => item.codes.includes(code);
    const groups = [];
    let count = 0;
    const numeric = hasBenchmarks();
    for (const section of numeric ? benchmarks : glossary) {
      if (category.value && category.value !== (section.type || section.name)) continue;
      const matches = section.entries.filter(item => exact(item) || words.every(word => item.text.includes(word)));
      if (!matches.length) continue;
      matches.sort((a, b) => Number(exact(b)) - Number(exact(a)));
      const group = document.createElement('section');
      if (numeric) group.append(element('small', [section.type, section.direction].filter(Boolean).join(' · ')));
      group.append(element('h3', section.name));
      if (matches[0].entry.url) {
        group.append(element('p', 'Les résumés sont disponibles hors ligne. Les liens vers les documents nécessitent Internet.'));
      }
      for (const item of matches) group.append(article(item.entry, numeric));
      if (section.scope) group.append(element('p', section.scope));
      if (numeric) group.append(sourceDetails(section, matches));
      groups.push({group, exact: exact(matches[0])});
      count += matches.length;
    }
    groups.sort((a, b) => Number(b.exact) - Number(a.exact));
    results.replaceChildren(...groups.map(item => item.group));
    results.scrollTop = 0;
    const unit = numeric ? 'repère' : 'entrée';
    by('glossary-count').textContent = count ? count + ' ' + unit + (count === 1 ? '' : 's') :
      'Aucun résultat. Essaie un autre terme ou une autre catégorie.';
  }

  setCategories();
  mode.addEventListener('click', () => {
    savedCategories.set(hasBenchmarks(), category.value);
    mode.setAttribute('aria-pressed', String(!hasBenchmarks()));
    dialog.classList.toggle('show-benchmarks', hasBenchmarks());
    search.placeholder = hasBenchmarks() ? 'Sigle, valeur ou norme' : 'Sigle, terme ou norme';
    setCategories();
    render();
  });
  trigger.addEventListener('click', () => {
    render();
    dialog.showModal();
  });
  dialog.addEventListener('close', () => trigger.focus({preventScroll: true}));
  search.addEventListener('input', render);
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.preventDefault(); // Chromium utiliserait d’abord Échap pour effacer le champ.
      dialog.close();
    }
  });
  category.addEventListener('change', render);
})();
