# SnipTune

Raad het nummer aan de hand van een steeds langer fragment. Online: https://guitarblaster3.github.io/bandle/

## Vrienden toevoegen voor Spotify (Personal-laag, maximaal 5)

1. Ga naar https://developer.spotify.com/dashboard en open de app.
2. Ga naar **User Management**.
3. Vul de naam in en het e-mailadres van het **Spotify-account** van je vriend.
4. Stuur de link hierboven. Android: Chrome → ⋮ → Toevoegen aan startscherm.
   iPhone: Safari → deelknop → Zet op beginscherm.

Voor meer gebruikers is Spotify's Business-laag nodig (geregistreerd bedrijf en goedkeuring).
De vaste lijsten en genres werken zonder account.

## YouTube-login instellen (eenmalig)

1. Ga naar https://console.cloud.google.com en maak een project.
2. Zet **YouTube Data API v3** aan.
3. Stel het OAuth-toestemmingsscherm in (External) met de scope `youtube.readonly`.
   Voeg testgebruikers toe, of publiceer de app (dan zien gebruikers eerst een waarschuwing).
4. Maak een **OAuth client ID** van het type *Web application* met als redirect URI
   `https://guitarblaster3.github.io/bandle/`.
5. Zet de Client ID in `app.js` bij `GOOGLE_CLIENT_ID`. De secret is niet nodig.

## Lokaal

    node test.js
