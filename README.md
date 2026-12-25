# Kado

Cartes animées à envoyer à ses proches : on touche, ça s'illumine, le message apparaît, puis on envoie sa propre carte avec son prénom.

- **Site statique** : HTML, CSS et JavaScript, sans serveur, sans base de données, sans étape de build.
- **Rien n'est enregistré** : le prénom et le message choisi voyagent seulement dans le lien (`noel.html?de=Naïca&m=1&l=ht`).
- **3 langues** : français, anglais, créole (`l=fr|en|ht`, sinon la langue du téléphone).

## Les cartes

| Page | Occasion | Étapes |
|---|---|---|
| `noel.html` | Noël | toucher l'étoile, puis le cadeau |
| `nouvel-an.html` | Nouvel An et 1er janvier | allumer la fusée, puis soulever le couvercle de la soupe joumou |

## Fichiers

- `index.html` : accueil, liste des cartes.
- `assets/kado.js` : moteur commun (textes, étapes, neige, étincelles, feux d'artifice, son, formulaire « envoie la tienne », lien WhatsApp).
- `assets/kado.css` : styles communs.
- `assets/og-*.png` : images d'aperçu des liens (1200×630).

## Ajouter une carte

1. Copier `nouvel-an.html` sous un nouveau nom.
2. Dessiner la scène dans le `<svg id="scene">`.
3. Dans `Kado.start({...})`, écrire les textes fr/en/ht (3 messages chacun) et les étapes : `{ el: '#cible', hint: 'cleDuTexte', run: function (k) { ...; return dureeEnMs; } }`.
4. Ajouter la carte à la liste de `index.html` et à `sitemap.xml`.

## Mise en ligne (Cloudflare Pages, gratuit)

1. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → choisir ce dépôt.
2. Framework : *None*. Build command : vide. Output directory : `/`.
3. Le site est en ligne sur `kado.pages.dev` (ou le nom proposé), et se met à jour à chaque push sur `main`.

Si l'adresse finale n'est pas `https://kado.pages.dev`, remplacer cette adresse dans les balises `og:image`, `canonical`, `sitemap.xml` et `robots.txt`.
