# Reprise : Verbe

## Où on en est (20 déc. 2026, branche `dev`)
**v0.9.2 publiée le 20 déc.** (bouclier vert, CI verte, installateur sur GitHub) : « Mes signalements » dans le menu « ? ».
La fonction `tickets` du portail et `public.tickets_etat` étaient déjà en ligne (vérifié octet par octet le 20 déc.).
Faux positif accepté au bouclier (6 mois) : « injection SQL » dans `annonces.ts` = le texte anglais « Update at… ».
Piège : le numéro de version est aussi écrit dans `src/app/11-evenements.js` (`const VERSION`), à monter avec package.json.

Avant (19 déc.) :
Lot « démarrage instantané + fin du charabia » fait, pas encore publié (version toujours 0.8.0).
- **Charabia** : Groq répond en `verbose_json` ; `texteDesSegments` jette les morceaux inventés
  (sans voix et peu sûrs, ou en boucle) ; `cleanTranscript(t, lang)` retire les écritures étrangères
  (chinois, japonais, coréen…) en fr/en, et « Merci d'avoir regardé » seul. Code : `src/lib/texte.ts`.
- **Micro prêt** (Réglages › Micro, `micWarm`, 2 min par défaut) : après une dictée arrêtée à la main,
  le flux reste ouvert (`Rec.park` / `Rec.warm`) et la dictée suivante le reprend. Arrêt sur silence,
  « Non » ou autre micro : il se ferme tout de suite. Le moteur de son se met en veille après 5 min
  (au lieu de 2,5 s).
- Mesures sur le portable : ouverture du micro 0,26 à 0,82 s, premier son jusqu'à 1,4 s plus tard,
  réveil du moteur de son 0,3 à 1,1 s.

- Lot 2 (même jour) : micro préchauffé au lancement dans l'app Windows (`Rec.preheat`, ouvert puis
  refermé au repos ; gardé ouvert avec « Toujours ») ; outils de Windows (collage, app au premier plan)
  chargés au lancement ; Micro prêt « Toujours ».
- Modèle : comparé sur 10 vraies dictées, `whisper-large-v3` n'est pas plus fidèle que `turbo`
  (« 5 heures » → « 5 ans ») et il est plus lent : `turbo` reste par défaut. Les deux se trompent à des
  endroits différents : le son est ambigu, la vraie cause est le micro de webcam.

## Prochaine étape
v0.9.1 (19 déc.) : casque Bluetooth sans mode appel, et le **conseil au micro**. Après 3 dictées
faibles sur les 5 dernières (voix sous −30 dB, au 90e centile), Verbe conseille de rapprocher le micro
ou de prendre le casque, au plus une fois par semaine (bulle : une ligne ; fenêtre : un avis avec
« Choisir le micro »). Le seuil −30 dB est une estimation : à confirmer sur de vraies dictées de Landry
(webcam EMEET contre casque), puis l'écrire dans les nouveautés de la 0.9.1 ou 0.10.0.
À faire par Landry : passer le ticket VRB-1 à « Réglé dans 0.9.0 » (console du portail › Tickets).

## Ensuite (proposé, pas commencé)
0. ~~« Mes signalements »~~ FAIT le 19 déc. dans le skill `nouveautes` (atelier 1.17.0, branche
   `nouveautes/mes-signalements`) et recopié dans toutes les apps (ici : commit sur `dev`). Base et fonction `tickets` en ligne, v0.9.2 publiée le 20 déc.
1. Fin de dictée plus rapide : envoyer le son par morceaux pendant qu'on parle.
2. Maintenir la touche pour parler, relâcher pour arrêter.
3. Écran Dicter : la barre de voix chevauche le bas du gros micro, à séparer.
4. Essayer le filtre anti-bruit du micro coupé (peut aider Whisper) : à comparer sur de vraies dictées.
- Écartée le 19 déc. : la pré-écoute (garder la dernière seconde). Avec le micro prêt, l'enregistrement
  part quelques ms après le raccourci, avant le son de départ : gain presque nul, et il faudrait passer
  au WAV (fichiers 8 fois plus gros, envoi plus lent).

## Pièges
- Casque Bluetooth (« Casque (WH2037A Hands-Free) ») : micro ouvert = mode appel, souffle continu. Depuis
  0.9.1, son micro se ferme après chaque dictée et n'est pas préchauffé (`isBluetooth`, 06-micro.js).
- Le micro de webcam EMEET est le micro par défaut : son faible, source probable du charabia.
- Casque Bluetooth gardé « prêt » : il reste en mode appel (son de musique moins bon) pendant ce temps.
- Écran verrouillé : Windows refuse le presse-papiers, le test « après un collage » échoue (même sur
  l'ancienne version). Pousser `dev` : la CI de GitHub fait les tests et le bouclier lit son résultat.
- Bouclier : toujours `--dossier` vers cette copie ; le registre pointe encore sur `Documents\verbe`
  (vieille copie, une semaine de retard).
- Tests : lancer avec `--workers=2` ; avec plus de tests à la fois, le portable chargé donne de faux échecs
  (dicter « Historique », presse-papiers, mises à jour). Toujours `vite build` avant `playwright test`.
