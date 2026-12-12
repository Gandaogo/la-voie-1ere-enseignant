// Réglages de connexion à Supabase (les mêmes que l'application).
// La clé « publishable » est PUBLIQUE par nature : la sécurité repose sur les
// règles RLS de la base (seul un compte de la table « admins » lit les statistiques).
// Ne JAMAIS mettre ici la clé service_role ni aucun mot de passe.
window.LA_VOIE_CONFIG = {
  supabaseUrl: 'https://fldwozhlqjwtmuzibcrj.supabase.co',
  supabaseClePublique: 'sb_publishable_5o9SFt5UD8wCjZ2DWxZQVw_PtLjGMhw',
};
