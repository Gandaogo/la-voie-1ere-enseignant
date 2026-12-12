// Aperçu du texte tel que l'application l'affiche (mêmes règles que TexteRiche) :
// paragraphes séparés par une ligne vide, listes « - », tableaux « | a | b | »,
// **gras**, *italique*, caractères protégés par « \ » (\*, \., \|).
'use strict';

window.Markdown = (() => {
  function echapper(t) {
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /** Une ligne : **gras**, *italique*, caractères protégés. */
  function enLigne(texte) {
    let html = '';
    let gras = false;
    let italique = false;
    for (let i = 0; i < texte.length; i++) {
      const c = texte[i];
      if (c === '\\' && i + 1 < texte.length) {
        html += echapper(texte[++i]);
      } else if (c === '*' && texte[i + 1] === '*') {
        html += gras ? '</strong>' : '<strong>';
        gras = !gras;
        i++;
      } else if (c === '*') {
        html += italique ? '</em>' : '<em>';
        italique = !italique;
      } else {
        html += echapper(c);
      }
    }
    if (italique) html += '</em>';
    if (gras) html += '</strong>';
    return html;
  }

  function tableau(lignes) {
    const rangees = lignes
      .filter((l) => !/^\|[\s\-|]+\|$/.test(l.trim()))
      .map((l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|')));
    const colonnes = Math.max(...rangees.map((r) => r.length));
    let html = '<div class="md-defilement"><table class="md-tableau">';
    for (const r of rangees) {
      html += '<tr>';
      for (let i = 0; i < colonnes; i++) html += `<td>${enLigne(r[i] || '')}</td>`;
      html += '</tr>';
    }
    return html + '</table></div>';
  }

  function versHtml(markdown) {
    const blocs = (markdown || '').split(/\n\s*\n/).filter((b) => b.trim());
    return blocs.map((b) => {
      const lignes = b.trim().split('\n');
      if (lignes.every((l) => l.startsWith('- '))) {
        return '<ul class="md-liste">' + lignes.map((l) => `<li>${enLigne(l.slice(2))}</li>`).join('') + '</ul>';
      }
      if (lignes[0].startsWith('|')) return tableau(lignes);
      return `<p>${enLigne(lignes.join(' '))}</p>`;
    }).join('');
  }

  return { versHtml };
})();
