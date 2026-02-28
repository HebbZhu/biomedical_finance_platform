# Microservice Trust Handshake & Pinning (v1)

## Scope

- `wechat-crawler` (`:8001`)
- `company-analysis` (`:8002`)
- `biotech-agent` (`:8003`)
- `ie-extractor` (`:8004`)

## Enforcement

1. Public endpoints exempt:

- `/`
- `/health`
- `/ready`
- `/metrics`
- `/v1/hello/challenge`
- `/docs*`, `/openapi*`

2. All other endpoints require signed trust session token.

## Client Flow

1. `POST /v1/hello/challenge`
2. Verify `challenge_signature` with pinned key
3. Verify `session_token` signature/claims
4. Call business endpoint with:

- `X-Tenant-Id`
- `X-IE-Client-Id`
- `X-IE-Org`
- `X-IE-Env`
- `X-IE-Session-Token`

## Pin Policy (platform side)

- Variable: `MICROSERVICE_TRUST_PIN_POLICY_JSON`
- Structure:

```json
{
  "serviceName": {
    "organization": {
      "environment": {
        "trustLevel": "strict|standard|relaxed",
        "keys": {
          "key_id": "shared_secret"
        }
      }
    }
  }
}
```

- Supports `default` fallback for service/org/env.

## Server Keyring (microservice side)

- Variables:
  - `MS_TRUST_ACTIVE_KEY_ID`
  - `MS_TRUST_KEYRING_JSON`
- Rotation:

1. Add new key into keyring + pin policy.
2. Deploy clients and services.
3. Switch active key id.
4. Remove old key after token TTL window.

## Production baseline

- `MICROSERVICE_TRUST_LEVEL=strict`
- `MS_TRUST_BOOTSTRAP_REQUIRED=true`
- Dedicated keys per environment.
- `MS_TRUST_ALLOWED_CLIENT_IDS` restricted to platform runtime client id.
