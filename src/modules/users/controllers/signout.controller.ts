import { type IController, type IControllerInput } from '@point-hub/papi';

import { COOKIE_NAMES } from '@/modules/_shared/constants/cookie.constants';

export const signoutController: IController = async (controllerInput: IControllerInput) => {
  // Commit transaction and send response
  controllerInput.res.status(200);
  controllerInput.res.cookie(COOKIE_NAMES.ACCESS_TOKEN, '', {
    secure: true,
    httpOnly: true,
    sameSite: 'none',
    expires: new Date(0),
  });
  controllerInput.res.cookie(COOKIE_NAMES.REFRESH_TOKEN, '', {
    secure: true,
    httpOnly: true,
    sameSite: 'none',
    expires: new Date(0),
  });
  controllerInput.res.json();
};
