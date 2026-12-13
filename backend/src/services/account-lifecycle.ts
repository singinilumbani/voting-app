export interface PurgeAccount {
  accountType: 'TEMPORARY' | 'LONG_TERM';
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface PurgeStation {
  status: 'DRAFT' | 'OPEN' | 'CLOSED' | 'ARCHIVED' | 'CANCELLED';
  isLaunched: boolean;
  closedAt: Date | null;
  createdAt: Date;
}

export interface PurgeLifecycleOptions {
  retentionDays: number;
  abandonedAccountDays: number;
}

export function computePurgeAt(
  account: PurgeAccount,
  stations: readonly PurgeStation[],
  options: PurgeLifecycleOptions,
  now: Date
): Date | null {
  if (account.accountType === 'LONG_TERM') return null;

  if (stations.some((station) =>
    station.status === 'DRAFT' || station.status === 'OPEN'
  )) {
    return null;
  }

  if (stations.length === 0 || !stations.some((station) => station.isLaunched)) {
    const anchor = account.lastLoginAt ?? account.createdAt ?? now;
    return addDays(anchor, options.abandonedAccountDays);
  }

  const concluded = stations
    .filter((station) =>
      station.status === 'CLOSED' ||
      station.status === 'CANCELLED' ||
      station.status === 'ARCHIVED'
    )
    .map((station) => station.closedAt ?? station.createdAt);

  if (concluded.length === 0) {
    return addDays(account.lastLoginAt ?? account.createdAt ?? now, options.retentionDays);
  }

  const latest = concluded.reduce(
    (latestDate, date) => date.getTime() > latestDate.getTime() ? date : latestDate,
    concluded[0]!
  );
  return addDays(latest, options.retentionDays);
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}
