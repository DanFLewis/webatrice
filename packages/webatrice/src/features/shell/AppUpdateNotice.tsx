import { useEffect, useRef, useSyncExternalStore } from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { usePushToast } from '@app/components';
import { applyAppUpdate, getAppUpdateAvailable, subscribeAppUpdate } from '@app/services';

export default function AppUpdateNotice() {
  const { t } = useTranslation();
  const pushToast = usePushToast();
  const updateAvailable = useSyncExternalStore(subscribeAppUpdate, getAppUpdateAvailable);
  const shown = useRef(false);

  useEffect(() => {
    if (!updateAvailable || shown.current) {
      return;
    }
    shown.current = true;
    pushToast(t('AppUpdateNotice.message'), {
      icon: RefreshCw,
      severity: 'info',
      action: {
        label: t('AppUpdateNotice.reload'),
        onSelect: () => applyAppUpdate(),
      },
    });
  }, [updateAvailable, pushToast, t]);

  return null;
}
