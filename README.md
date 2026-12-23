# Ixodes

Very small iNat wrapper that does a few things my way.

## Get it running

```sh
nvm use
npm i
cp .env.example .env
npm run dev
```

The notifications page needs you to log in with iNat. For that, [create an iNat application](https://www.inaturalist.org/oauth/applications) with `http://localhost:5173/auth/callback` as its redirect URI and "confidential" unchecked, and put its ID in `.env`. Ixodes signs in from the browser with PKCE, so it doesn't need the secret. Everything else works without it.
