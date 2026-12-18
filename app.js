// La Voie 1ère · espace enseignant (statistiques).
// Les calculs sont faits dans Supabase par les fonctions stats_* (réservées à l'admin).
'use strict';

const { supabaseUrl, supabaseClePublique } = window.LA_VOIE_CONFIG;
const sb = window.supabase.createClient(supabaseUrl, supabaseClePublique);
window.sb = sb;

const $ = (id) => document.getElementById(id);
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MOIS_LONGS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre',
  'octobre', 'novembre', 'décembre'];

// ---------------------------------------------------------------------------
// Connexion
// ---------------------------------------------------------------------------

async function demarrer() {
  try {
    const { data } = await sb.auth.getSession();
    if (data.session && (await estAdmin())) {
      montrerTableau();
    } else {
      if (data.session) await sb.auth.signOut();
      montrerConnexion();
    }
  } catch (erreur) {
    montrerConnexion('Impossible de joindre le serveur. Vérifiez la connexion internet, puis réessayez.');
  }
}

async function estAdmin() {
  const { data, error } = await sb.rpc('est_admin');
  return !error && data === true;
}

function montrerConnexion(message) {
  $('ecran-chargement').hidden = true;
  $('ecran-tableau').hidden = true;
  $('ecran-connexion').hidden = false;
  afficherErreur('erreur-connexion', message);
  $('email').focus();
}

function montrerTableau() {
  $('ecran-chargement').hidden = true;
  $('ecran-connexion').hidden = true;
  $('ecran-tableau').hidden = false;
  afficherVue();
}

// ---------------------------------------------------------------------------
// Navigation : #statistiques, #cours, #cours/<id>, #exercices, #exercices/<id>
// ---------------------------------------------------------------------------

let statistiquesChargees = false;

function afficherVue() {
  const [vue, id] = (location.hash.slice(1) || 'statistiques').split('/');
  document.querySelectorAll('.menu nav a').forEach((a) => {
    const actif = a.dataset.vue === vue;
    a.classList.toggle('actif', actif);
    if (actif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const stats = vue === 'statistiques' || !['cours', 'exercices', 'methodologie'].includes(vue);
  $('vue-statistiques').hidden = !stats;
  $('vue-contenu').hidden = stats;
  if (stats) {
    if (!statistiquesChargees) { statistiquesChargees = true; chargerTout(); }
  } else {
    window.Contenu.afficher(vue, id);
  }
  window.scrollTo(0, 0);
}

window.addEventListener('hashchange', () => {
  if ($('ecran-tableau').hidden) return;
  // Modifications non enregistrées : on demande avant de quitter l'écran de correction.
  if (window.Contenu && !window.Contenu.peutQuitter()) {
    history.replaceState(null, '', window.Contenu.hashCourant);
    return;
  }
  afficherVue();
});

$('formulaire-connexion').addEventListener('submit', async (e) => {
  e.preventDefault();
  const bouton = $('bouton-connexion');
  bouton.disabled = true;
  bouton.textContent = 'Connexion…';
  afficherErreur('erreur-connexion', null);
  try {
    const { error } = await sb.auth.signInWithPassword({
      email: $('email').value.trim(),
      password: $('mot-de-passe').value,
    });
    if (error) {
      afficherErreur('erreur-connexion', error.status === 400
        ? 'E-mail ou mot de passe incorrect.'
        : 'Connexion impossible pour le moment. Vérifiez votre connexion internet.');
      return;
    }
    if (!(await estAdmin())) {
      await sb.auth.signOut();
      afficherErreur('erreur-connexion', "Ce compte n'a pas accès à l'espace enseignant.");
      return;
    }
    $('mot-de-passe').value = '';
    montrerTableau();
  } catch {
    afficherErreur('erreur-connexion', 'Pas de connexion internet.');
  } finally {
    bouton.disabled = false;
    bouton.textContent = 'Me connecter';
  }
});

$('bouton-deconnexion').addEventListener('click', async () => {
  if (window.Contenu && !window.Contenu.peutQuitter()) return;
  await sb.auth.signOut();
  statistiquesChargees = false;
  montrerConnexion();
});

function afficherErreur(id, message) {
  const el = $(id);
  el.textContent = message || '';
  el.hidden = !message;
}

// ---------------------------------------------------------------------------
// Périodes : mois, trimestre (scolaire = trimestre civil), année scolaire, début
// ---------------------------------------------------------------------------

/** Date locale -> « 2026-12-12 » (format attendu par les fonctions SQL). */
function iso(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function texteDate(d) {
  return `${d.getDate() === 1 ? '1er' : d.getDate()} ${MOIS_LONGS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Bornes de la période choisie, jusqu'à aujourd'hui.
 * - trimestre : oct.–déc., janv.–mars, avr.–juin (trimestres scolaires), juil.–sept.
 * - année scolaire : depuis le 1er octobre.
 */
async function bornesPeriode(periode) {
  const auj = new Date();
  const a = auj.getFullYear();
  const m = auj.getMonth();
  let debut;
  let libelle;
  if (periode === 'mois') {
    debut = new Date(a, m, 1);
    libelle = `${MOIS_LONGS[m]} ${a}`;
  } else if (periode === 'trimestre') {
    const m0 = Math.floor(m / 3) * 3;
    debut = new Date(a, m0, 1);
    libelle = `trimestre ${MOIS[m0]} – ${MOIS[m0 + 2]} ${a}`;
  } else if (periode === 'annee') {
    const anneeDebut = m >= 9 ? a : a - 1; // l'année scolaire commence en octobre
    debut = new Date(anneeDebut, 9, 1);
    libelle = `année scolaire ${anneeDebut}-${anneeDebut + 1}`;
  } else {
    const { data } = await sb.from('eleves').select('cree_le').order('cree_le').limit(1);
    debut = data && data.length ? new Date(data[0].cree_le) : new Date(a, m, 1);
    debut = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate());
    libelle = 'depuis le début';
  }
  return { debut, fin: auj, libelle: `${libelle} (du ${texteDate(debut)} à aujourd'hui)` };
}

// ---------------------------------------------------------------------------
// Chargement des données
// ---------------------------------------------------------------------------

$('filtre-periode').addEventListener('change', chargerTout);
$('filtre-serie').addEventListener('change', chargerTout);

async function chargerTout() {
  afficherErreur('message-tableau', null);
  const serie = $('filtre-serie').value || null;
  try {
    const { debut, fin, libelle } = await bornesPeriode($('filtre-periode').value);
    $('libelle-periode').textContent = libelle.charAt(0).toUpperCase() + libelle.slice(1);
    const [resume, semaines, lecons, enseignants] = await Promise.all([
      appel('stats_resume', { p_serie: serie }),
      appel('stats_actifs_par_semaine', { p_debut: iso(debut), p_fin: iso(fin), p_serie: serie }),
      appel('stats_lecons_consultees', { p_debut: iso(debut), p_fin: iso(fin), p_serie: serie }),
      appel('stats_enseignants', {}),
    ]);
    afficherResume(resume[0]);
    afficherHistogramme(semaines);
    afficherLecons(lecons);
    afficherEnseignants(enseignants);
  } catch (e) {
    console.error(e);
    afficherErreur('message-tableau',
      "Impossible de charger les statistiques. Vérifiez votre connexion internet, puis rechargez la page.");
  }
}

async function appel(fonction, parametres) {
  const { data, error } = await sb.rpc(fonction, parametres);
  if (error) throw error;
  return data || [];
}

const nombre = (n) => Number(n || 0).toLocaleString('fr-FR');

function afficherResume(r) {
  $('chiffre-inscrits').textContent = nombre(r?.inscrits);
  $('chiffre-actifs').textContent = nombre(r?.actifs_7j);
  $('chiffre-taux').textContent = `${Number(r?.taux_activite || 0).toLocaleString('fr-FR')} %`;
}

/** Histogramme : une barre latérite par semaine ; valeur exacte au survol. */
function afficherHistogramme(semaines) {
  const zone = $('histogramme');
  const etiquettes = $('etiquettes');
  zone.replaceChildren();
  etiquettes.replaceChildren();
  if (!semaines.length) {
    zone.innerHTML = '<p class="vide">Aucune donnée pour cette période.</p>';
    return;
  }
  const max = Math.max(1, ...semaines.map((s) => Number(s.actifs)));
  // Valeurs écrites au-dessus des barres seulement s'il y en a peu ; sinon au survol.
  const ecrireValeurs = semaines.length <= 10;
  // Une étiquette de date sur n, pour qu'elles ne se chevauchent pas.
  const pas = Math.ceil(semaines.length / 10);
  const resume = [];

  semaines.forEach((s, i) => {
    const d = new Date(`${s.semaine}T00:00:00`);
    const date = `${d.getDate()} ${MOIS[d.getMonth()]}`;
    const n = Number(s.actifs);
    resume.push(`semaine du ${date} : ${n}`);

    const colonne = document.createElement('div');
    colonne.className = 'barre-zone';
    if (ecrireValeurs) {
      const v = document.createElement('span');
      v.className = 'valeur';
      v.textContent = nombre(n);
      colonne.append(v);
    }
    const barre = document.createElement('div');
    barre.className = 'barre';
    barre.style.height = `${Math.round((n / max) * 180)}px`;
    colonne.append(barre);
    colonne.addEventListener('mouseenter', () => montrerInfobulle(colonne, `Semaine du ${date} : ${nombre(n)} élève${n > 1 ? 's' : ''} actif${n > 1 ? 's' : ''}`));
    colonne.addEventListener('mouseleave', () => { $('infobulle').hidden = true; });
    zone.append(colonne);

    const e = document.createElement('span');
    e.textContent = i % pas === 0 ? date : '';
    etiquettes.append(e);
  });
  zone.setAttribute('aria-label', `Élèves actifs par semaine : ${resume.join(' ; ')}`);
}

function montrerInfobulle(colonne, texte) {
  const bulle = $('infobulle');
  const bloc = colonne.closest('.bloc').getBoundingClientRect();
  const barre = colonne.querySelector('.barre').getBoundingClientRect();
  bulle.textContent = texte;
  bulle.style.left = `${barre.left + barre.width / 2 - bloc.left}px`;
  bulle.style.top = `${barre.top - bloc.top - 6}px`;
  bulle.hidden = false;
}

function ligne(cellules) {
  const tr = document.createElement('tr');
  for (const [texte, classe] of cellules) {
    const td = document.createElement('td');
    td.textContent = texte;
    if (classe) td.className = classe;
    tr.append(td);
  }
  return tr;
}

function afficherLecons(lecons) {
  const corps = $('tableau-lecons');
  corps.replaceChildren();
  if (!lecons.length) {
    corps.append(ligne([['Aucune leçon ouverte pendant cette période.', 'vide']]));
    corps.firstChild.firstChild.colSpan = 3;
    return;
  }
  for (const l of lecons.slice(0, 10)) {
    corps.append(ligne([[l.titre], [nombre(l.ouvertures), 'nombre'], [nombre(l.eleves_distincts), 'nombre']]));
  }
}

function afficherEnseignants(liste) {
  const corps = $('tableau-enseignants');
  corps.replaceChildren();
  if (!liste.length) {
    corps.append(ligne([['Aucun enseignant inscrit pour le moment.', 'vide']]));
    corps.firstChild.firstChild.colSpan = 3;
    return;
  }
  let inscrits = 0;
  let actifs = 0;
  for (const e of liste) {
    inscrits += Number(e.inscrits);
    actifs += Number(e.actifs_7j);
    corps.append(ligne([[e.etablissement || '—'], [nombre(e.inscrits), 'nombre'], [nombre(e.actifs_7j), 'nombre']]));
  }
  if (liste.length > 1) {
    const total = ligne([['Total'], [nombre(inscrits), 'nombre'], [nombre(actifs), 'nombre']]);
    total.className = 'total';
    corps.append(total);
  }
}

demarrer();
