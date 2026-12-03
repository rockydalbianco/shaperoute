# TASK-550 — L'emoji dello sport accanto al nome nel Feed

**Stato**: Done · 2026-12-03 · #1901 in `main` (dcd70075); restano l'OTA (Coordinatore)
e la prova sul telefono
**Fase**: 5 · **Branch**: `feat/TASK-550-feed-sport-emoji`
**ADR**: nessuno · numero dal Coordinatore (fork 3) il 2026-12-03

## Obiettivo

L'utente il 2026-12-03: «nella sezione feed aggiungi l'emoji dell'attività
a fianco del nome così si capisce al volo che attività ha fatto e
pubblicato l'utente». Alla fine ogni scheda del Feed mostra, subito dopo il
nome dell'autore, l'emoji dello sport del post.

## Contesto da leggere

- `docs/UI.md`, la scheda del Feed (cerca «Nel cerchio del nome»)
- `apps/mobile/src/sports/` — ogni sport ha già la sua `emoji`

## Cosa fare

1. In `FeedPost.tsx`, accanto al nome dell'autore, l'emoji di
   `findProfile(post.activity)`; senza attività il post è una corsa.
2. Test deterministici in un file nuovo.

## Criteri di accettazione

- [x] Una corsa mostra 🏃‍♂️, un giro in bici 🚴, e così ogni sport del
      registro, con la sua emoji.
- [x] Uno sport che l'app non conosce non mostra nessuna emoji; il nome
      resta com'è.
- [x] Un tocco sull'emoji apre il profilo dell'autore, come il nome.
- [x] Il lettore di schermo legge il nome dello sport, non l'emoji.
- [x] Foto dal simulatore vista dall'utente, col suo sì (2026-12-03,
      «Sì, va bene»).

## File toccati

```
apps/mobile/src/feed/FeedPost.tsx
apps/mobile/src/feed/FeedPostSportEmoji.test.tsx   (nuovo)
docs/tasks/TASK-550.md                             (ramo docs)
docs/UI.md                                         (ramo docs, una frase)
```

## Fuori scope

- I post di sole foto e quelli del sonno: non hanno uno sport.
- Le pagine del post aperto (`PostPage.tsx`) e le liste del profilo.
- Testi nuovi, colori nuovi, server.

## Scelte dell'agente (su delega, senza ADR)

- Anche la corsa ha l'emoji, benché la riga dei numeri non scriva «Run»:
  la richiesta è capire al volo ogni attività.
- L'emoji è un testo a sé accanto al nome, dentro lo stesso pulsante: un
  nome lungo cede spazio, l'emoji resta.

## Esito

Fatto il 2026-12-03 con #1901 (codice e test, ramo con `main` unito a
`5233e48e`). Nelle schede del Feed, subito dopo il nome dell'autore,
l'emoji dello sport del post: 🏃‍♂️ anche per la corsa, nessuna per uno
sport che l'app non conosce, per i post di sole foto e del sonno; il tocco
apre il profilo, il lettore di schermo legge il nome dello sport. Foto dal
simulatore (corsa, bici, escursione; scuro e chiaro) in
`out/TASK-550/feed-emoji-*.png`, viste dall'utente col suo sì il
2026-12-03. Restano l'OTA (Coordinatore) e la prova sul telefono.
