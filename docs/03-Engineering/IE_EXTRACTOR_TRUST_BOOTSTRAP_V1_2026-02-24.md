# IE Extractor Trust Bootstrap & Key Pinning (v1)

## Goal

- Remove unsigned first-call bootstrap window.
- Enforce `hello -> signed challenge -> session token -> extract` flow.
- Support layered trust policy by organization/environment.

## Protocol

1. Caller sends `POST /v1/hello/challenge`.
2. IE extractor returns:
   - `challenge` (base64url JSON payload)
   - `challenge_signature` (HMAC-SHA256)
   - `key_id`
   - short-lived `session_token`
3. Caller verifies signature using pinned key under current org/env trust policy.
4. Caller sends `POST /v1/extract` with:
   - `X-IE-Client-Id`
   - `X-IE-Org`
   - `X-IE-Env`
   - `X-IE-Session-Token`

## Mandatory Headers on `/v1/extract`

- `X-IE-Session-Token`: required when `IE_TRUST_BOOTSTRAP_REQUIRED=true`
- `X-IE-Client-Id`: must match token audience
- `X-Tenant-Id`: must match token tenant
- `X-IE-Org` / `X-IE-Env`: must match token claims

## Error Codes

- `TRUST_SESSION_TOKEN_REQUIRED` (401)
- `TRUST_SESSION_TOKEN_INVALID` (401)
- `TRUST_CLIENT_MISMATCH` (401)
- `TRUST_TENANT_MISMATCH` (401)
- `TRUST_ORGANIZATION_MISMATCH` (401)
- `TRUST_ENVIRONMENT_MISMATCH` (401)
- `TRUST_TIMESTAMP_INVALID` (401)
- `TRUST_CLIENT_NOT_ALLOWED` (403)

## Platform Pin Policy (caller side)

`IE_EXTRACTOR_TRUST_PIN_POLICY_JSON`:

```json
{
  "default": {
    "development": {
      "trustLevel": "standard",
      "keys": {
        "local-dev-k1": "local-dev-secret-change-me"
      }
    },
    "production": {
      "trustLevel": "strict",
      "keys": {
        "prod-k1": "replace-with-strong-secret"
      }
    }
  }
}
```

## Trust Levels

- `strict`: must match returned `key_id` exactly in current pin set.
- `standard`: prefer exact key_id; can fallback to current env pin candidates for rotation tolerance.
- `relaxed`: same verification flow, but allows broader candidate set in policy fallback chain.

## Fallback Resolution Order

1. `{org}.{env}`
2. `{org}.*`
3. `default.{env}`
4. `default.*`

## Operational Notes

- Rotate keys by adding new key in policy/keyring first, then switching active `key_id`.
- Keep short token TTL (`IE_TRUST_CHALLENGE_TTL_SEC`) and low reuse safety window.
- Production recommendation: set trust level to `strict`.
