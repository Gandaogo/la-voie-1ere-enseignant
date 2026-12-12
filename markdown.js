// Aperçu du texte tel que l'application l'affiche (mêmes règles que TexteRiche) :
// paragraphes séparés par une ligne vide, listes « - », tableaux « | a | b | »,
// sous-titres « ## », encadrés « > » (1re ligne en gras = titre),
// **gras**, *italique*, caractères protégés par « \ » (\*, \., \|).
// Option { cartes: true } (méthodologie) : chaque ligne de tableau devient une carte.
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

  function rangeesDe(lignes) {
    return lignes
      .filter((l) => !/^\|[\s\-|]+\|$/.test(l.trim()))
      .map((l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|')));
  }

  function liste(lignes) {
    return '<ul class="md-liste">' + lignes.map((l) => `<li>${enLigne(l.slice(2))}</li>`).join('') + '</ul>';
  }

  /** Une carte par ligne : 1re case en titre, les autres précédées de l'en-tête de colonne. */
  function cartes(lignes) {
    const rangees = rangeesDe(lignes);
    if (rangees.length < 2) return tableau(lignes);
    const entetes = rangees[0].map((c) => c.replace(/\*\*/g, ''));
    return '<div class="md-cartes">' + rangees.slice(1).map((r) =>
      '<div class="md-carte">'
      + `<p class="md-carte-titre">${enLigne(r[0].replace(/\*\*/g, ''))}</p>`
      + r.slice(1).map((c, i) => (c ? `<p>${entetes.length > 2 && entetes[i + 1]
        ? `<span class="md-etiquette">${echapper(entetes[i + 1])} : </span>` : ''}${enLigne(c)}</p>` : '')).join('')
      + '</div>').join('') + '</div>';
  }

  function encadre(lignes) {
    const contenu = lignes.map((l) => l.replace(/^>\s?/, ''));
    let html = '<div class="md-encadre">';
    let i = 0;
    if (/^\*\*[^*]+\*\*$/.test(contenu[0].trim())) {
      html += `<p class="md-encadre-titre">${echapper(contenu[0].trim().replace(/\*\*/g, ''))}</p>`;
      i = 1;
    }
    while (i < contenu.length) {
      const puces = contenu[i].startsWith('- ');
      const groupe = [];
      while (i < contenu.length && contenu[i].startsWith('- ') === puces) groupe.push(contenu[i++]);
      html += puces ? liste(groupe) : `<p>${enLigne(groupe.join(' '))}</p>`;
    }
    return html + '</div>';
  }

  function tableau(lignes) {
    const rangees = rangeesDe(lignes);
    const colonnes = Math.max(...rangees.map((r) => r.length));
    let html = '<div class="md-defilement"><table class="md-tableau">';
    for (const r of rangees) {
      html += '<tr>';
      for (let i = 0; i < colonnes; i++) html += `<td>${enLigne(r[i] || '')}</td>`;
      html += '</tr>';
    }
    return html + '</table></div>';
  }

  function bloc(texte, options) {
    const lignes = texte.trim().split('\n');
    if (lignes[0].startsWith('## ')) {
      const titre = `<h3 class="md-soustitre">${enLigne(lignes[0].slice(3))}</h3>`;
      return lignes.length > 1 ? titre + bloc(lignes.slice(1).join('\n'), options) : titre;
    }
    if (lignes.every((l) => l.startsWith('>'))) return encadre(lignes);
    if (lignes.every((l) => l.startsWith('- '))) return liste(lignes);
    if (lignes[0].startsWith('|')) return options.cartes ? cartes(lignes) : tableau(lignes);
    return `<p>${enLigne(lignes.join(' '))}</p>`;
  }

  function versHtml(markdown, options = {}) {
    return (markdown || '').split(/\n\s*\n/).filter((b) => b.trim()).map((b) => bloc(b, options)).join('');
  }

  return { versHtml };
})();
