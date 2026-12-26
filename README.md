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

## Deploy it

Pushing to `main` builds a static site and deploys it to GitHub Pages if the tests pass. In the repository's settings, set the Pages source to "GitHub Actions" and add a `PUBLIC_INAT_CLIENT_ID` Actions variable with the ID of an iNat application that uses the deployed site's `/auth/callback` as its redirect URI. The site has to be at the root of its domain.
