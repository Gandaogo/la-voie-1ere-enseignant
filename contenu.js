// La Voie 1ère · espace enseignant : correction des cours, des exercices et de la méthodologie.
// Le site fait foi (décision du 12/12/2026) : les corrections enregistrées ici partent
// vers les téléphones à leur prochaine synchronisation.
'use strict';

window.Contenu = (() => {
  const sb = window.sb;
  const zone = () => document.getElementById('vue-contenu');

  const etat = {
    serie: localStorage.getItem('lv_serie') || 'A',
    matiere: localStorage.getItem('lv_matiere') || 'histoire',
  };

  const TYPES = {
    qcm: 'QCM',
    question_ouverte: 'Questions ouvertes',
    situation_integration: "Situation d'intégration",
    commentaire: 'Commentaire',
    synthese: 'Synthèse',
  };
  const NIVEAUX = { 1: 'Grande partie', 2: 'Sous-partie', 3: 'Sous-partie (niveau 3)' };
  const ROMAIN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  // --- Suivi des modifications non enregistrées -----------------------------
  // Chaque champ suivi : { table, id, champ, original, valeur }.
  let suivis = [];
  let hashCourant = '';
  let surEnregistrement = null; // fonction d'enregistrement de l'écran ouvert

  const modifie = () => suivis.some((s) => !egal(s.original, s.valeur));
  const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function peutQuitter() {
    return !modifie() || confirm('Des modifications ne sont pas enregistrées. Quitter quand même ?');
  }

  window.addEventListener('beforeunload', (e) => {
    if (modifie()) { e.preventDefault(); e.returnValue = ''; }
  });

  function suivre(table, id, champ, original) {
    const s = { table, id, champ, original, valeur: original };
    suivis.push(s);
    return s;
  }

  function changer(s, valeur) {
    s.valeur = valeur;
    majEtat();
  }

  // --- Petits outils DOM ------------------------------------------------------
  function h(tag, attrs = {}, ...enfants) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const e of enfants.flat()) {
      if (e === null || e === undefined || e === false) continue;
      el.append(e instanceof Node ? e : document.createTextNode(String(e)));
    }
    return el;
  }

  function badge(publie) {
    return h('span', { class: publie ? 'badge publie' : 'badge brouillon' }, publie ? 'Publié' : 'Brouillon');
  }

  function porteeTexte(portee) {
    return portee === 'toutes' ? 'Commune A et C/D' : portee === 'A' ? 'Série A seulement' : 'Séries C et D seulement';
  }

  // --- Entrée -----------------------------------------------------------------
  async function afficher(vue, id) {
    hashCourant = location.hash || `#${vue}`;
    suivis = [];
    surEnregistrement = null;
    zone().replaceChildren(h('p', { class: 'secondaire' }, 'Chargement…'));
    try {
      if (vue === 'cours') await (id ? editeurLecon(id) : listeCours());
      else if (vue === 'methodologie') await (id ? editeurMethode(id) : listeMethodes());
      else await (id ? editeurExercice(id) : listeExercices());
    } catch (e) {
      console.error(e);
      zone().replaceChildren(h('p', { class: 'erreur' },
        'Impossible de charger le contenu. Vérifiez votre connexion internet, puis rechargez la page.'));
    }
  }

  // --- Filtres série / matière -----------------------------------------------
  function filtres(rafraichir) {
    const serie = h('select', {
      onchange: (e) => { etat.serie = e.target.value; localStorage.setItem('lv_serie', etat.serie); rafraichir(); },
    }, h('option', { value: 'A' }, 'Série A'), h('option', { value: 'CD' }, 'Séries C et D'));
    serie.value = etat.serie;
    const onglets = h('div', { class: 'onglets', role: 'tablist' },
      ...[['histoire', 'Histoire'], ['geographie', 'Géographie']].map(([code, libelle]) =>
        h('button', {
          type: 'button', role: 'tab', 'aria-selected': String(etat.matiere === code),
          class: etat.matiere === code ? 'onglet actif' : 'onglet',
          onclick: () => { etat.matiere = code; localStorage.setItem('lv_matiere', code); rafraichir(); },
        }, libelle)));
    return h('div', { class: 'filtres' }, h('label', {}, 'Série', serie), onglets);
  }

  /** Lignes du programme de la série et de la matière choisies, dans l'ordre. */
  async function programme() {
    const { data, error } = await sb.from('programme')
      .select('numero, chapitres!inner(id, numero, titre, matiere), lecons!inner(id, titre, publie, portee)')
      .eq('serie', etat.serie).eq('chapitres.matiere', etat.matiere);
    if (error) throw error;
    return data.sort((a, b) => a.chapitres.numero - b.chapitres.numero || a.numero - b.numero);
  }

  function parChapitre(lignes) {
    const chapitres = new Map();
    for (const l of lignes) {
      if (!chapitres.has(l.chapitres.id)) chapitres.set(l.chapitres.id, { ...l.chapitres, lecons: [] });
      chapitres.get(l.chapitres.id).lecons.push(l);
    }
    return [...chapitres.values()];
  }

  // --- Liste des cours ----------------------------------------------------------
  async function listeCours() {
    const lignes = await programme();
    const vue = zone();
    vue.replaceChildren(
      h('header', { class: 'entete' },
        h('div', {},
          h('h1', {}, 'Cours'),
          h('p', { class: 'secondaire' }, 'Choisissez une leçon à corriger.')),
        filtres(listeCours)),
      ...parChapitre(lignes).map((c) => h('section', { class: 'carte bloc' },
        h('h2', {}, `Chapitre ${ROMAIN[c.numero] || c.numero} : ${c.titre}`),
        h('ul', { class: 'liste' }, ...c.lecons.map((l) => h('li', {},
          h('a', { href: `#cours/${l.lecons.id}` },
            h('span', { class: 'liste-titre' }, `Leçon ${l.numero} : ${l.lecons.titre}`),
            h('span', { class: 'liste-infos' }, porteeTexte(l.lecons.portee), badge(l.lecons.publie)))))))),
    );
    if (!lignes.length) vue.append(h('p', { class: 'vide' }, 'Aucune leçon pour ce choix.'));
  }

  // --- Liste des exercices ------------------------------------------------------
  async function listeExercices() {
    const lignes = await programme();
    const ids = lignes.map((l) => l.lecons.id);
    let exercices = [];
    if (ids.length) {
      const { data, error } = await sb.from('exercices')
        .select('id, titre, type, publie, portee, ordre, lecon_id, questions(count)')
        .in('lecon_id', ids).in('portee', ['toutes', etat.serie]);
      if (error) throw error;
      exercices = data;
    }
    const parLecon = new Map();
    for (const e of exercices.sort((a, b) => a.ordre - b.ordre || a.titre.localeCompare(b.titre))) {
      if (!parLecon.has(e.lecon_id)) parLecon.set(e.lecon_id, []);
      parLecon.get(e.lecon_id).push(e);
    }
    zone().replaceChildren(
      h('header', { class: 'entete' },
        h('div', {},
          h('h1', {}, 'Exercices'),
          h('p', { class: 'secondaire' }, 'Choisissez un exercice à corriger.')),
        filtres(listeExercices)),
      ...parChapitre(lignes).map((c) => h('section', { class: 'carte bloc' },
        h('h2', {}, `Chapitre ${ROMAIN[c.numero] || c.numero} : ${c.titre}`),
        ...c.lecons.map((l) => h('div', { class: 'groupe' },
          h('p', { class: 'groupe-titre' }, `Leçon ${l.numero} : ${l.lecons.titre}`),
          (parLecon.get(l.lecons.id) || []).length
            ? h('ul', { class: 'liste' }, ...parLecon.get(l.lecons.id).map((e) => h('li', {},
              h('a', { href: `#exercices/${e.id}` },
                h('span', { class: 'liste-titre' }, e.titre),
                h('span', { class: 'liste-infos' },
                  `${TYPES[e.type] || e.type} · ${e.questions?.[0]?.count ?? 0} question(s)`, badge(e.publie))))))
            : h('p', { class: 'vide' }, 'Aucun exercice.'))))),
    );
  }

  // --- Champs d'édition ----------------------------------------------------------
  function champTexte(etiquette, s, { requis = false } = {}) {
    const input = h('input', { type: 'text', value: s.valeur ?? '', required: requis });
    input.addEventListener('input', () => changer(s, input.value));
    return h('label', { class: 'champ' }, etiquette, input);
  }

  /** Zone de texte Markdown avec boutons Gras / Italique et aperçu.
   *  [methodo] : aperçu des tableaux en cartes et boutons Sous-titre / Encadré. */
  function champMarkdown(etiquette, s, { lignes = 6, aide, methodo = false } = {}) {
    const zoneTexte = h('textarea', { rows: String(lignes) });
    zoneTexte.value = s.valeur ?? '';
    const apercu = h('div', { class: 'apercu md' });
    const majApercu = () => {
      apercu.innerHTML = window.Markdown.versHtml(zoneTexte.value, { cartes: methodo }) || '<p class="vide">(vide)</p>';
    };
    zoneTexte.addEventListener('input', () => { changer(s, zoneTexte.value); majApercu(); });
    majApercu();

    const entourer = (marque) => {
      const { selectionStart: d, selectionEnd: f, value: v } = zoneTexte;
      const choisi = v.slice(d, f) || 'texte';
      zoneTexte.value = v.slice(0, d) + marque + choisi + marque + v.slice(f);
      zoneTexte.focus();
      zoneTexte.setSelectionRange(d + marque.length, d + marque.length + choisi.length);
      zoneTexte.dispatchEvent(new Event('input'));
    };
    /** Insère un bloc (sous-titre, encadré) sur des lignes à lui, à l'endroit du curseur. */
    const inserer = (bloc, debutChoix, finChoix) => {
      const { selectionStart: d, value: v } = zoneTexte;
      const avant = v.slice(0, d).replace(/\s*$/, '');
      const apres = v.slice(d).replace(/^\s*/, '');
      const debut = avant ? avant + '\n\n' : '';
      zoneTexte.value = debut + bloc + (apres ? '\n\n' + apres : '');
      zoneTexte.focus();
      zoneTexte.setSelectionRange(debut.length + debutChoix, debut.length + finChoix);
      zoneTexte.dispatchEvent(new Event('input'));
    };
    return h('div', { class: 'champ' },
      h('div', { class: 'champ-entete' },
        h('span', {}, etiquette),
        h('span', { class: 'outils' },
          h('button', { type: 'button', class: 'outil', title: 'Mettre en gras', onclick: () => entourer('**') },
            h('strong', {}, 'G')),
          h('button', { type: 'button', class: 'outil', title: 'Mettre en italique', onclick: () => entourer('*') },
            h('em', {}, 'I')),
          methodo ? h('button', { type: 'button', class: 'outil large', title: 'Ajouter un sous-titre',
            onclick: () => inserer('## Sous-titre', 3, 13) }, 'Sous-titre') : null,
          methodo ? h('button', { type: 'button', class: 'outil large', title: 'Ajouter un encadré',
            onclick: () => inserer('> **À retenir**\n> Texte de l\'encadré.', 18, 37) }, 'Encadré') : null)),
      aide ? h('p', { class: 'secondaire petit' }, aide) : null,
      zoneTexte,
      apercu);
  }

  function casePublie(s, texte) {
    const caseACocher = h('input', { type: 'checkbox' });
    caseACocher.checked = !!s.valeur;
    caseACocher.addEventListener('change', () => changer(s, caseACocher.checked));
    return h('label', { class: 'case' }, caseACocher, texte);
  }

  /** Barre collée en haut : aperçu, état, bouton Enregistrer. */
  function barreActions(retour, libelleRetour) {
    const apercu = h('input', { type: 'checkbox' });
    apercu.checked = localStorage.getItem('lv_apercu') !== 'non';
    const appliquer = () => {
      document.body.classList.toggle('sans-apercu', !apercu.checked);
      localStorage.setItem('lv_apercu', apercu.checked ? 'oui' : 'non');
    };
    apercu.addEventListener('change', appliquer);
    appliquer();
    return h('div', { class: 'barre-actions' },
      h('a', { href: retour, class: 'retour' }, `← ${libelleRetour}`),
      h('label', { class: 'case' }, apercu, "Aperçu (tel que l'élève le verra)"),
      h('span', { id: 'etat-enregistrement', class: 'etat', role: 'status' }),
      h('button', { type: 'button', id: 'bouton-enregistrer', class: 'bouton', onclick: () => surEnregistrement() },
        'Enregistrer'));
  }

  function majEtat(message, erreur = false) {
    const el = document.getElementById('etat-enregistrement');
    const bouton = document.getElementById('bouton-enregistrer');
    if (!el || !bouton) return;
    const enAttente = modifie();
    bouton.disabled = !enAttente;
    el.className = erreur ? 'etat erreur-texte' : 'etat';
    el.textContent = message || (enAttente ? 'Modifications non enregistrées' : '');
  }

  const AIDE_MISE_EN_FORME =
    'Laissez une ligne vide entre deux paragraphes. Une ligne qui commence par « - » devient une puce. ' +
    'Les mots entre ** ** sont en gras.';

  const AIDE_METHODO = AIDE_MISE_EN_FORME
    + ' Une ligne qui commence par « ## » est un sous-titre. Les lignes qui commencent par « > » forment un encadré '
    + '(sa première ligne en gras sert de titre : **Attention**, **À retenir**…). '
    + "Sur le téléphone, chaque ligne d'un tableau s'affiche comme une petite carte, comme dans l'aperçu.";

  // --- Enregistrement commun -------------------------------------------------------
  /**
   * Enregistre les champs modifiés, regroupés par ligne. [enfants] : pour une publication
   * changée, la table et la colonne dont les lignes suivent (parties, questions).
   */
  async function enregistrer(verifier, enfants) {
    const probleme = verifier();
    if (probleme) { majEtat(probleme, true); return; }
    const bouton = document.getElementById('bouton-enregistrer');
    bouton.disabled = true;
    majEtat('Enregistrement…');
    const maintenant = new Date().toISOString();
    const parLigne = new Map();
    for (const s of suivis) {
      if (egal(s.original, s.valeur)) continue;
      const cle = `${s.table}:${s.id}`;
      if (!parLigne.has(cle)) parLigne.set(cle, { table: s.table, id: s.id, champs: {}, suivis: [] });
      parLigne.get(cle).champs[s.champ] = s.valeur;
      parLigne.get(cle).suivis.push(s);
    }
    try {
      for (const ligne of parLigne.values()) {
        const champs = { ...ligne.champs, modifie_le: maintenant };
        if (champs.publie === true && ['lecons', 'exercices'].includes(ligne.table)) champs.publie_le = maintenant;
        const { data, error } = await sb.from(ligne.table).update(champs).eq('id', ligne.id).select('id');
        if (error) throw error;
        if (!data || !data.length) throw new Error('Aucune ligne modifiée (droits ?)');
        // La publication d'une leçon ou d'un exercice entraîne celle de ses parties ou questions.
        if ('publie' in ligne.champs && enfants) {
          const { error: e2 } = await sb.from(enfants.table)
            .update({ publie: ligne.champs.publie, modifie_le: maintenant }).eq(enfants.colonne, ligne.id);
          if (e2) throw e2;
        }
        for (const s of ligne.suivis) s.original = s.valeur;
      }
      const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      majEtat(`Enregistré à ${heure}. Les téléphones recevront la correction à leur prochaine synchronisation.`);
    } catch (e) {
      console.error(e);
      majEtat("L'enregistrement a échoué. Vérifiez votre connexion internet et réessayez.", true);
      bouton.disabled = false;
    }
  }

  // --- Éditeur d'une leçon -------------------------------------------------------------
  async function editeurLecon(id) {
    const [lecon, parties, places] = await Promise.all([
      sb.from('lecons').select('id, titre, savoir_faire, publie, portee').eq('id', id).single(),
      sb.from('parties').select('id, ordre, niveau, titre, contenu').eq('lecon_id', id).order('ordre'),
      sb.from('programme').select('serie, numero, chapitres(numero, titre, matiere)').eq('lecon_id', id),
    ]);
    for (const r of [lecon, parties, places]) if (r.error) throw r.error;
    const l = lecon.data;

    const sTitre = suivre('lecons', id, 'titre', l.titre);
    const sSavoir = suivre('lecons', id, 'savoir_faire', l.savoir_faire);
    const sPublie = suivre('lecons', id, 'publie', l.publie);

    const emplacements = places.data
      .sort((a, b) => a.serie.localeCompare(b.serie))
      .map((p) => `${p.serie === 'A' ? 'Série A' : 'Séries C et D'} : ${p.chapitres.matiere === 'histoire' ? 'Histoire' : 'Géographie'}, `
        + `chapitre ${ROMAIN[p.chapitres.numero] || p.chapitres.numero}, leçon ${p.numero}`);

    surEnregistrement = () => enregistrer(() => {
      if (!sTitre.valeur.trim()) return 'Le titre de la leçon ne peut pas être vide.';
      const vide = suivis.find((s) => s.table === 'parties' && s.champ === 'titre' && !String(s.valeur).trim());
      if (vide) return 'Chaque partie doit garder un titre.';
      return null;
    }, { table: 'parties', colonne: 'lecon_id' });

    zone().replaceChildren(
      barreActions('#cours', 'Retour aux cours'),
      h('header', {},
        h('h1', {}, 'Corriger une leçon'),
        ...emplacements.map((e) => h('p', { class: 'secondaire' }, e)),
        l.portee === 'toutes' && emplacements.length > 1
          ? h('p', { class: 'note-info' }, 'Leçon commune aux deux séries : la correction s\'applique aux deux.')
          : null),
      h('section', { class: 'carte bloc' },
        champTexte('Titre de la leçon', sTitre, { requis: true }),
        champMarkdown('Savoir-faire', sSavoir, { lignes: 5, aide: 'Une ligne par savoir-faire, chacune commençant par « - ».' }),
        casePublie(sPublie, 'Publiée : visible par les élèves (décocher la retire des téléphones)')),
      h('h2', { class: 'titre-section' }, `Parties de la leçon (${parties.data.length})`),
      h('p', { class: 'secondaire petit' }, AIDE_MISE_EN_FORME),
      ...parties.data.map((p) => h('section', { class: `carte bloc niveau-${p.niveau}` },
        h('p', { class: 'surtitre' }, NIVEAUX[p.niveau] || `Niveau ${p.niveau}`),
        champTexte('Titre', suivre('parties', p.id, 'titre', p.titre)),
        champMarkdown('Texte', suivre('parties', p.id, 'contenu', p.contenu), {
          lignes: Math.min(18, Math.max(4, Math.ceil((p.contenu || '').length / 90))),
        }))),
    );
    majEtat();
  }

  // --- Éditeur d'un exercice -------------------------------------------------------------
  async function editeurExercice(id) {
    const [exercice, questions] = await Promise.all([
      sb.from('exercices').select('id, titre, type, publie, portee, consigne, lecons(titre)').eq('id', id).single(),
      sb.from('questions').select('id, ordre, enonce, choix, bonne_reponse, correction').eq('exercice_id', id).order('ordre'),
    ]);
    for (const r of [exercice, questions]) if (r.error) throw r.error;
    const e = exercice.data;
    const qcm = e.type === 'qcm';

    const sTitre = suivre('exercices', id, 'titre', e.titre);
    const sPublie = suivre('exercices', id, 'publie', e.publie);
    const sConsigne = suivre('exercices', id, 'consigne', e.consigne || '');

    const carteQuestion = (q, i) => {
      const enonce = suivre('questions', q.id, 'enonce', q.enonce);
      const correction = suivre('questions', q.id, 'correction', q.correction);
      const enfants = [h('p', { class: 'surtitre' }, `Question ${i + 1}`)];
      if (qcm && Array.isArray(q.choix)) {
        const choix = suivre('questions', q.id, 'choix', [...q.choix]);
        const bonne = suivre('questions', q.id, 'bonne_reponse', q.bonne_reponse);
        enfants.push(
          champMarkdown('Énoncé', enonce, { lignes: 2 }),
          h('div', { class: 'champ' }, h('span', {}, 'Propositions (cochez la bonne réponse)'),
            ...q.choix.map((c, j) => {
              const radio = h('input', { type: 'radio', name: `bonne-${q.id}`, 'aria-label': `Bonne réponse : proposition ${j + 1}` });
              radio.checked = q.bonne_reponse === j + 1;
              radio.addEventListener('change', () => changer(bonne, j + 1));
              const texte = h('input', { type: 'text', value: c });
              texte.addEventListener('input', () => {
                const liste = [...choix.valeur];
                liste[j] = texte.value;
                changer(choix, liste);
              });
              return h('div', { class: 'proposition' }, radio, h('span', { class: 'lettre' }, `${'abcdefgh'[j]})`), texte);
            })),
          champMarkdown('Explication (affichée après la réponse)', correction, { lignes: 3 }));
      } else {
        enfants.push(
          champMarkdown('Énoncé', enonce, { lignes: Math.min(12, Math.max(3, Math.ceil(q.enonce.length / 90))) }),
          champMarkdown('Correction', correction, { lignes: Math.min(16, Math.max(4, Math.ceil((q.correction || '').length / 90))) }));
      }
      return h('section', { class: 'carte bloc' }, ...enfants);
    };

    surEnregistrement = () => enregistrer(() => {
      if (!sTitre.valeur.trim()) return "Le titre de l'exercice ne peut pas être vide.";
      if (suivis.some((s) => s.champ === 'enonce' && !String(s.valeur).trim())) return 'Chaque question doit garder un énoncé.';
      if (suivis.some((s) => s.champ === 'choix' && s.valeur.some((c) => !c.trim()))) {
        return 'Une proposition de QCM est vide.';
      }
      return null;
    }, { table: 'questions', colonne: 'exercice_id' });

    zone().replaceChildren(
      barreActions('#exercices', 'Retour aux exercices'),
      h('header', {},
        h('h1', {}, 'Corriger un exercice'),
        h('p', { class: 'secondaire' }, `${TYPES[e.type] || e.type} · ${e.lecons?.titre || 'sans leçon'} · ${porteeTexte(e.portee)}`)),
      h('section', { class: 'carte bloc' },
        champTexte("Titre de l'exercice", sTitre, { requis: true }),
        champMarkdown('Consigne (facultative)', sConsigne, { lignes: 2 }),
        casePublie(sPublie, 'Publié : visible par les élèves (décocher le retire des téléphones)')),
      h('h2', { class: 'titre-section' }, `Questions (${questions.data.length})`),
      ...questions.data.map(carteQuestion),
    );
    majEtat();
  }

  // --- Méthodologie : liste des fiches -------------------------------------------------
  const METHODES = { commentaire: 'Commentaire de document', synthese: 'Synthèse', consigne: 'Consignes' };

  async function listeMethodes() {
    const { data, error } = await sb.from('methodes')
      .select('id, titre, type, publie, portee, ordre, etapes_methode(count)').order('ordre');
    if (error) throw error;
    zone().replaceChildren(
      h('header', { class: 'entete' },
        h('div', {},
          h('h1', {}, 'Méthodologie'),
          h('p', { class: 'secondaire' }, "Choisissez une fiche à corriger. Elle s'affiche dans l'onglet Méthodo de l'application."))),
      data.length
        ? h('section', { class: 'carte bloc' },
          h('ul', { class: 'liste' }, ...data.map((m) => h('li', {},
            h('a', { href: `#methodologie/${m.id}` },
              h('span', { class: 'liste-titre' }, m.titre),
              h('span', { class: 'liste-infos' },
                `${METHODES[m.type] || m.type} · ${m.etapes_methode?.[0]?.count ?? 0} étape(s) · ${porteeTexte(m.portee)}`,
                badge(m.publie)))))))
        : h('p', { class: 'vide' }, 'Aucune fiche de méthodologie pour le moment.'),
    );
  }

  // --- Méthodologie : éditeur d'une fiche ------------------------------------------------
  async function editeurMethode(id) {
    const [methode, etapes] = await Promise.all([
      sb.from('methodes').select('id, titre, type, publie, portee, introduction, exemple_redige').eq('id', id).single(),
      sb.from('etapes_methode').select('id, ordre, titre, texte').eq('methode_id', id).order('ordre'),
    ]);
    for (const r of [methode, etapes]) if (r.error) throw r.error;
    const m = methode.data;
    const hauteur = (t, min, max) => Math.min(max, Math.max(min, Math.ceil((t || '').length / 90)));

    const sTitre = suivre('methodes', id, 'titre', m.titre);
    const sIntro = suivre('methodes', id, 'introduction', m.introduction || '');
    const sExemple = suivre('methodes', id, 'exemple_redige', m.exemple_redige || '');
    const sPublie = suivre('methodes', id, 'publie', m.publie);

    surEnregistrement = () => enregistrer(() => {
      if (!sTitre.valeur.trim()) return 'Le titre de la fiche ne peut pas être vide.';
      if (suivis.some((s) => s.table === 'etapes_methode' && s.champ === 'titre' && !String(s.valeur).trim())) {
        return 'Chaque étape doit garder un titre.';
      }
      return null;
    }, { table: 'etapes_methode', colonne: 'methode_id' });

    zone().replaceChildren(
      barreActions('#methodologie', 'Retour à la méthodologie'),
      h('header', {},
        h('h1', {}, 'Corriger une fiche de méthodologie'),
        h('p', { class: 'secondaire' }, `${METHODES[m.type] || m.type} · ${porteeTexte(m.portee)}`)),
      h('section', { class: 'carte bloc' },
        champTexte('Titre de la fiche', sTitre, { requis: true }),
        champMarkdown('Présentation (affichée au-dessus des étapes)', sIntro, {
          lignes: hauteur(m.introduction, 4, 10), methodo: true }),
        casePublie(sPublie, 'Publiée : visible par les élèves (décocher la retire des téléphones)')),
      h('h2', { class: 'titre-section' }, `Étapes (${etapes.data.length})`),
      h('p', { class: 'secondaire petit' }, AIDE_METHODO),
      ...etapes.data.map((e, i) => h('section', { class: 'carte bloc' },
        h('p', { class: 'surtitre' }, `Étape ${i + 1}`),
        champTexte("Titre de l'étape", suivre('etapes_methode', e.id, 'titre', e.titre)),
        champMarkdown('Texte', suivre('etapes_methode', e.id, 'texte', e.texte || ''), {
          lignes: hauteur(e.texte, 6, 24), methodo: true }))),
      h('h2', { class: 'titre-section' }, 'Exemple rédigé'),
      h('section', { class: 'carte bloc' },
        champMarkdown('Exemple rédigé (facultatif)', sExemple, {
          lignes: hauteur(m.exemple_redige, 6, 24), methodo: true,
          aide: "Un exemple de copie complète. Tant que ce champ est vide, le bouton « Voir un exemple rédigé » n'apparaît pas dans l'application.",
        })),
    );
    majEtat();
  }

  return { afficher, peutQuitter, get hashCourant() { return hashCourant; } };
})();
