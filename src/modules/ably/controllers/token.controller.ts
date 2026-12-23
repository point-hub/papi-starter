import { ApiError, type IController, type IControllerInput } from '@point-hub/papi';

import { AblyService } from '../services/ably.service';

/**
 * Generates an Ably token request for the authenticated user.
 *
 * Grants:
 * - `subscribe` and `presence` on the user's own notification channel
 * - `subscribe` and `publish` on the shared `activity-logs` channel
 *
 * @param controllerInput - Controller dependencies and request context.
 * @returns Ably token request with HTTP 200 status.
 */
export const tokenController: IController = async (controllerInput: IControllerInput) => {
  const user = controllerInput.req.authUser;

  if (!user) {
    throw new ApiError(401);
  }

  const userId = String(user._id);

  const tokenRequest = await AblyService.createTokenRequest(userId, {
    [`notifications:${userId}`]: ['subscribe', 'presence'],
    'activity-logs': ['subscribe'],
  });

  controllerInput.res.status(200);
  controllerInput.res.json(tokenRequest);
};