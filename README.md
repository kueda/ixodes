# Ixodes

Very small iNat wrapper that does a few things my way.

## Get it running

```sh
nvm use
npm i
cp .env.example .env
npm run dev
```

The notifications page needs you to log in with iNat. For that, [create an iNat application](https://www.inaturalist.org/oauth/applications) with `http://127.0.0.1:5173/auth/callback` as its redirect URI and "confidential" unchecked, and put its ID in `.env`. Ixodes signs in from the browser with PKCE, so it doesn't need the secret. Everything else works without it.

iNat sign-ins last about a day. People who check "Keep me signed in" stay signed in until they sign out, because Ixodes keeps their iNat access token in `localStorage` and uses it to renew the sign-in. That token doesn't expire, so Ixodes doesn't store it for anyone else, and asks iNat to revoke it when they sign out. The Content Security Policy in `svelte.config.js` keeps injected scripts from running, so anything new that loads from another site might need to be added there.

People can sync their saved searches with an Atmosphere account, which keeps them in a private [space](https://atproto.com/guides/spaces) on their PDS. That doesn't need any configuration, but during development you have to use `http://127.0.0.1:5173` instead of `localhost`, because that's the only kind of address atproto allows.

## Deploy it

Pushing to `main` builds a static site and deploys it to GitHub Pages if the tests pass. In the repository's settings, set the Pages source to "GitHub Actions" and add a `PUBLIC_INAT_CLIENT_ID` Actions variable with the ID of an iNat application that uses the deployed site's `/auth/callback` as its redirect URI. The site has to be at the root of its domain. If that isn't `ixodes.kueda.net`, change `SITE_URL` in `src/lib/atproto/metadata.ts` so that Atmosphere sign-ins work.
