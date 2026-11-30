# Changelog

All notable changes to `whatsappi-node` will be documented in this file.

## [1.1.0]

### Added

- `error_code` and `error_subcode` on every result (`ApiResult`, `SendResult`, `DownloadResult`):
  Meta's numeric `error.code` and `error.error_subcode`, or `null` on success and network errors.
  Callers can now tell 131047 (window closed), 130429 (rate limit) and permanent errors apart.
- `status` on `SendResult`, the HTTP status of the send (`0` when no response was received).
- `appSecretProof` option (env `WHATSAPP_APP_SECRET_PROOF`): adds `appsecret_proof` to every
  Graph API request, for apps with "Require App Secret" on. Off by default.
- Exported helpers `appSecretProof(token, secret)` and `extractErrorCodes(body)`, and the `ErrorCodes` type.

No existing field changed. Code that compares whole result objects with deep equality needs the new keys.

## [1.0.1]

### Changed

- Releases are now published from GitHub Actions with npm trusted publishing, so each
  version carries npm provenance. No changes to the library code or API.

## [1.0.0]

### Added

- Initial release: a Node.js port of `ahmednour/laravel-whatsapp-cloud-api`.
- `CloudApiClient`, the `WhatsAppService` aggregate, and eleven domain services
  (`AccountService`, `AnalyticsService`, `BlockUserService`, `BusinessProfileService`,
  `CommerceService`, `FlowService`, `MediaService`, `MessageService`, `PhoneNumberService`,
  `QrCodeService`, `TemplateService`) covering the official WhatsApp Cloud API Postman collection.
- `WebhookVerifier` for validating the Meta webhook subscription handshake and
  `X-Hub-Signature-256` signature, framework-agnostic.
- Configuration through constructor options or the `WHATSAPP_*` environment variables.
- ESM and CommonJS builds with TypeScript definitions; no runtime dependencies.
