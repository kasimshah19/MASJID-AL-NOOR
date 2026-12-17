import { describe, expect, it, vi } from 'vitest';
import api, {
  setPasswordChangeRequiredHandler,
  setUnauthorizedHandler,
} from '../axios.js';

describe('Axios response interceptor', () => {
  it('triggers password-change redirect on 403 PASSWORD_CHANGE_REQUIRED without calling 401 logout handler', async () => {
    const onUnauthorized = vi.fn();
    const onPasswordRequired = vi.fn();

    const unregUnauth = setUnauthorizedHandler(onUnauthorized);
    const unregPw = setPasswordChangeRequiredHandler(onPasswordRequired);

    const rejectedHandler = api.interceptors.response.handlers[0].rejected;

    await expect(
      rejectedHandler({
        config: { url: '/announcements' },
        response: {
          status: 403,
          data: {
            success: false,
            message: 'You must change your temporary password first',
            code: 'PASSWORD_CHANGE_REQUIRED',
          },
        },
      })
    ).rejects.toMatchObject({
      status: 403,
      code: 'PASSWORD_CHANGE_REQUIRED',
    });

    expect(onPasswordRequired).toHaveBeenCalledTimes(1);
    expect(onUnauthorized).not.toHaveBeenCalled();

    unregUnauth();
    unregPw();
  });
});
