import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { appSecretProof, extractErrorCodes } from '../src/index.js';
import { fakeFetch, makeService } from './helpers.js';

const metaError = (code: number, subcode?: number) => ({
  status: 400,
  body: { error: { message: 'Re-engagement message', code, error_subcode: subcode, fbtrace_id: 'abc' } },
});

describe('Meta error codes', () => {
  it('returns error_code, error_subcode and status from a failed send', async () => {
    const { fetch } = fakeFetch(metaError(131047, 2494010));
    const result = await makeService(fetch).messages.sendTextMessage('+20 100 000 0000', 'hi');

    expect(result).toMatchObject({
      success: false,
      message_id: null,
      status: 400,
      error_code: 131047,
      error_subcode: 2494010,
    });
    expect(result.error).toContain('Re-engagement message');
  });

  it('returns null codes and the HTTP status on success', async () => {
    const { fetch } = fakeFetch({ body: { messages: [{ id: 'wamid.1' }] } });
    const result = await makeService(fetch).sendTemplateMessage('201000000000', 'kashf_new_message');

    expect(result).toEqual({
      success: true,
      message_id: 'wamid.1',
      error: null,
      status: 200,
      error_code: null,
      error_subcode: null,
    });
  });

  it('returns status 0 and null codes on a network error', async () => {
    const { fetch } = fakeFetch(new Error('socket hang up'));
    const result = await makeService(fetch).messages.sendTextMessage('201000000000', 'hi');

    expect(result).toMatchObject({ success: false, status: 0, error_code: null, error_subcode: null });
  });

  it('adds the codes to ApiResult from GET calls', async () => {
    const { fetch } = fakeFetch({ status: 401, body: { error: { message: 'Invalid OAuth access token', code: 190 } } });
    const result = await makeService(fetch).phoneNumbers.getPhoneNumber();

    expect(result).toMatchObject({ success: false, status: 401, error_code: 190, error_subcode: null });
  });

  it('adds the codes to a failed media download', async () => {
    const { fetch } = fakeFetch({ status: 404, body: { error: { message: 'Not found', code: 100, error_subcode: 33 } } });
    const result = await makeService(fetch).media.downloadMedia('https://lookaside.fbsbx.com/x');

    expect(result).toMatchObject({ success: false, contents: null, status: 404, error_code: 100, error_subcode: 33 });
  });

  it('extractErrorCodes ignores bodies without a numeric code', () => {
    expect(extractErrorCodes(null)).toEqual({ error_code: null, error_subcode: null });
    expect(extractErrorCodes({ error: { code: '131047' } })).toEqual({ error_code: null, error_subcode: null });
  });
});

describe('appsecret_proof', () => {
  afterEach(() => vi.unstubAllEnvs());

  const expected = createHmac('sha256', 'shh').update('test-token').digest('hex');

  it('is computed as HMAC-SHA256 of the token keyed with the app secret', () => {
    expect(appSecretProof('test-token', 'shh')).toBe(expected);
  });

  it('is not sent by default', async () => {
    const { fetch, requests } = fakeFetch({ body: { messages: [{ id: 'wamid.1' }] } });
    await makeService(fetch, { appSecret: 'shh' }).messages.sendTextMessage('201000000000', 'hi');

    expect(requests[0]!.url).toBe('https://graph.facebook.com/v21.0/123456789/messages');
  });

  it('is added to POSTs and to GETs that already have a query when turned on', async () => {
    const { fetch, requests } = fakeFetch({ body: { messages: [{ id: 'wamid.1' }] } });
    const service = makeService(fetch, { appSecret: 'shh', appSecretProof: true });

    await service.messages.sendTextMessage('201000000000', 'hi');
    await service.client.get('123456789', { fields: 'display_phone_number' });

    expect(requests[0]!.url).toBe(`https://graph.facebook.com/v21.0/123456789/messages?appsecret_proof=${expected}`);
    expect(requests[1]!.url).toBe(
      `https://graph.facebook.com/v21.0/123456789?fields=display_phone_number&appsecret_proof=${expected}`,
    );
  });

  it('can be turned on with WHATSAPP_APP_SECRET_PROOF', async () => {
    vi.stubEnv('WHATSAPP_APP_SECRET_PROOF', 'true');
    const { fetch, requests } = fakeFetch({ body: {} });
    await makeService(fetch, { appSecret: 'shh' }).client.get('123456789');

    expect(requests[0]!.url).toContain(`appsecret_proof=${expected}`);
  });

  it('is skipped when no app secret is configured', async () => {
    const { fetch, requests } = fakeFetch({ body: {} });
    await makeService(fetch, { appSecretProof: true }).client.get('123456789');

    expect(requests[0]!.url).toBe('https://graph.facebook.com/v21.0/123456789');
  });

  it('is never added to media downloads, which are not Graph API URLs', async () => {
    const { fetch, requests } = fakeFetch({ body: 'bytes' });
    await makeService(fetch, { appSecret: 'shh', appSecretProof: true }).media.downloadMedia('https://lookaside.fbsbx.com/x');

    expect(requests[0]!.url).toBe('https://lookaside.fbsbx.com/x');
  });
});
