# @signinwithethereum/oidc-client

An OpenID Connect client that authenticates users with their Ethereum wallets via [Sign in with Ethereum (SIWE)](https://siwe.xyz).

Designed to work with [`@signinwithethereum/oidc-provider`](https://github.com/signinwithethereum/oidc-provider) as the identity provider.

## How it works

```mermaid
flowchart LR
  Browser -- 1. Sign in --> Client[OIDC Client]
  Client -- 2. Authorize --> Provider[OIDC Provider]
  Provider -- 3. SIWE prompt --> Wallet[Ethereum Wallet]
  Wallet -- 4. Signature --> Provider
  Provider -- 5. Auth code --> Client
  Client -- 6. Session --> Browser
```

1. User clicks **Sign in with Ethereum**
2. Client redirects to the OIDC provider's authorization endpoint (with PKCE)
3. Provider prompts the user to sign a SIWE message with their wallet
4. Wallet returns the cryptographic signature
5. Provider verifies the signature, issues an authorization code
6. Client exchanges the code for tokens, verifies the SIWE proof when supplied, and creates a session

The client checks the issuer's RS256 signature, token lifetime and client ID,
then requires the UserInfo subject to match the ID token exactly. The SIWE
proof is optional. When supplied, both the message and signature are required.
The client checks the original signed text against the configured issuer's host
and origin, the callback URL in the first resource, and the Ethereum account
in the provider's `eip155` subject. The provider checks the SIWE nonce against
its interaction. The client checks its own state and uses PKCE for the code exchange.

The client uses [dynamic client registration](https://openid.net/specs/openid-connect-registration-1_0.html) to automatically register itself with the provider on first use.

## Setup

```bash
pnpm install
```

Copy the example environment file and configure it:

```bash
cp .env.example .env
```

### Environment variables

| Variable                 | Description                                         | Default                                   |
| ------------------------ | --------------------------------------------------- | ----------------------------------------- |
| `NUXT_SESSION_SECRET`    | Encryption key for session cookies (min 32 chars)   |                                           |
| `NUXT_RPC_URL`            | Ethereum JSON-RPC URL for SIWE signature verification (needed for smart contract wallets) | `https://eth.llamarpc.com` |
| `NUXT_OIDC_ISSUER`       | URL of the OIDC provider                            | `http://localhost:3000`                   |
| `NUXT_OIDC_REDIRECT_URI` | OAuth callback URL                                  | `http://localhost:3001/api/auth/callback` |
| `NUXT_OIDC_SCOPE`        | Requested OIDC scopes                               | `openid profile siwe`                     |
| `NUXT_OIDC_CLIENT_NAME`  | Display name shown on the provider's consent screen | `Example OIDC Client`                     |
| `NUXT_OIDC_CLIENT_URI`   | Client homepage URL                                 | `http://localhost:3001`                   |
| `NUXT_OIDC_LOGO_URI`     | Client logo URL                                     | `http://localhost:3001/client-logo.png`   |
| `NUXT_OIDC_POLICY_URI`   | Privacy policy URL                                  |                                           |
| `NUXT_OIDC_TOS_URI`      | Terms of service URL                                |                                           |
| `NUXT_OIDC_CONTACTS`     | Admin contact emails (comma-separated)              |                                           |

`NUXT_OIDC_CLIENT_ID` and `NUXT_OIDC_CLIENT_SECRET` are optional. The client registers itself automatically via the provider's registration endpoint.

## Development

Start the OIDC provider first (defaults to port 3000), then:

```bash
pnpm dev
```

The client runs on [http://localhost:3001](http://localhost:3001).

## Production

```bash
pnpm build
node .output/server/index.mjs
```

## Project structure

```
app/
├── pages/
│   ├── index.vue          # Login page
│   ├── dashboard.vue      # Protected user profile
│   ├── privacy.vue        # Privacy policy
│   └── terms.vue          # Terms of service
├── composables/
│   └── useAuth.ts         # Auth state & methods (login, logout, fetchUser)
└── middleware/
    └── auth.ts            # Route guard for protected pages

server/
├── api/auth/
│   ├── login.get.ts       # Initiates OIDC authorization flow
│   ├── callback.get.ts    # Handles provider redirect with auth code
│   ├── me.get.ts          # Returns current user from session
│   └── logout.get.ts      # Clears session & calls provider logout
└── utils/
    ├── oidc.ts            # Provider discovery (.well-known)
    ├── registration.ts    # Dynamic client registration
    ├── session.ts         # Encrypted cookie sessions
    └── lazy-singleton.ts  # Deduplicates async initialization
```

## Security

- **PKCE** (S256) for the authorization code exchange
- **State parameter** for CSRF protection
- **Encrypted sessions** via `NUXT_SESSION_SECRET`
- **Public client** (`token_endpoint_auth_method: none`). No client secret stored
- **SIWE proof verification** using [`@signinwithethereum/siwe`](https://github.com/signinwithethereum/siwe). Supports both EOA and smart contract wallets (ERC-1271). Verification is optional; clients that trust their provider can rely on the OIDC `sub` claim directly

## License

[MIT](./LICENSE) Copyright (c) 2026 EthID.org
