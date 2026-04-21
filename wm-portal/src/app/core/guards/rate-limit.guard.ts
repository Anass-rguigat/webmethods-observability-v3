import { inject } from '@angular/core';
import { CanActivateFn } from '@angular/router';

import { NavigationRateLimiterService } from '../services/navigation-rate-limiter.service';
import { NotificationService } from '../services/notification.service';

export const rateLimitGuard: CanActivateFn = () => {
  const limiter = inject(NavigationRateLimiterService);
  const notify = inject(NotificationService);

  if (limiter.tryConsumeNavigation()) {
    return true;
  }

  notify.warning(
    'Too many page changes. Please wait up to 30 seconds before continuing.',
  );
  return false;
};
