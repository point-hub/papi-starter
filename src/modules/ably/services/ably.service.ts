import Ably from 'ably';

import ablyConfig from '@/config/ably';

/** Ably capability permissions mapped to channel names. */
export type AblyCapability = Record<string, Ably.capabilityOp[]>;

/**
 * Defines operations for interacting with the Ably service.
 */
export interface IAblyService {
  /**
   * Publishes an event with data to an Ably channel.
   *
   * @param channelName - Name of the Ably channel.
   * @param event - Event name to publish.
   * @param data - Event payload.
   */
  publish(channelName: string, event: string, data: Record<string, unknown>): Promise<void>;

  /**
   * Creates a token request with scoped channel capabilities.
   *
   * @param clientId - Client identifier associated with the token.
   * @param capability - Channel permissions granted to the client.
   * @returns Ably token request.
   */
  createTokenRequest(clientId: string, capability: AblyCapability): Promise<Ably.TokenRequest>;
}

/** Shared Ably REST client instance. */
let ably: Ably.Rest | null = null;

/**
 * Returns the shared Ably REST client.
 *
 * Ably is disabled in the test environment.
 *
 * @returns Ably REST client, or `null` when running tests.
 */
function getAbly(): Ably.Rest | null {
  if (process.env.NODE_ENV === 'test') return null;
  ably ??= new Ably.Rest({ key: ablyConfig.ablyApiKey });
  return ably;
}

/**
 * Provides methods for publishing events and generating scoped token requests.
 */
export const AblyService: IAblyService = {
  async publish(channelName, event, data) {
    const client = getAbly();
    if (!client) return;

    await client.channels.get(channelName).publish(event, data);
  },

  /**
   * Creates a scoped token request for browser clients.
   *
   * The Ably API key must never be exposed to the browser.
   * Instead, clients receive token requests with limited capabilities.
   *
   * @param clientId - Client identifier associated with the token.
   * @param capability - Channel permissions granted to the client.
   * @returns Ably token request.
   * @throws Error when Ably is disabled in the test environment.
   */
  async createTokenRequest(clientId, capability) {
    const client = getAbly();
    if (!client) throw new Error('Ably is disabled in test environment');

    return client.auth.createTokenRequest({
      clientId,
      capability: JSON.stringify(capability),
    });
  },
};