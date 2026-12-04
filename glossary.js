'use strict';

(() => {
  const by = id => document.getElementById(id);
  const dialog = by('glossary');
  const trigger = by('glossary-open');
  const search = by('glossary-search');
  const category = by('glossary-category');
  const results = by('glossary-results');

  function fold(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function article(entry) {
    const node = document.createElement('article');
    const heading = element('h4', entry.code);
    const french = element('strong', entry.fr);
    node.append(heading, french);
    if (entry.en) {
      const english = element('span', entry.en);
      english.lang = 'en';
      node.append(english);
    }
    node.append(element('p', entry.note));
    if (entry.url) {
      const source = element('a', 'Consulter ' + entry.code);
      source.id = 'glossary-source-' + fold(entry.code).replaceAll(' ', '-');
      source.href = entry.url;
      source.tabIndex = 0; // Inclure les sources dans le parcours Tab de WebKit.
      node.append(source);
    }
    return node;
  }

  const sections = glossarySections.map(section => {
    category.add(new Option(section.name, section.name));
    const entries = section.entries.map(entry => ({
      entry,
      codes: entry.code.split('/').map(code => fold(code).replaceAll(' ', '')),
      text: fold([section.name, entry.code, entry.fr, entry.en, entry.note].join(' '))
    }));
    return {name: section.name, entries};
  });

  function render() {
    const query = fold(search.value);
    const words = query.split(' ');
    const code = query.replaceAll(' ', '');
    const exact = item => item.codes.includes(code);
    const groups = [];
    let count = 0;
    for (const section of sections) {
      if (category.value && category.value !== section.name) continue;
      const matches = section.entries.filter(item => exact(item) || words.every(word => item.text.includes(word)));
      if (!matches.length) continue;
      matches.sort((a, b) => Number(exact(b)) - Number(exact(a)));
      const group = document.createElement('section');
      group.append(element('h3', section.name));
      if (matches[0].entry.url) {
        group.append(element('p', 'Les résumés sont disponibles hors ligne. Les liens vers les documents nécessitent Internet.'));
      }
      for (const item of matches) group.append(article(item.entry));
      groups.push({group, exact: exact(matches[0])});
      count += matches.length;
    }
    groups.sort((a, b) => Number(b.exact) - Number(a.exact));
    results.replaceChildren(...groups.map(item => item.group));
    results.scrollTop = 0;
    by('glossary-count').textContent = count ? count + (count === 1 ? ' entrée' : ' entrées') :
      'Aucun résultat. Essaie un autre terme ou une autre catégorie.';
  }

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
