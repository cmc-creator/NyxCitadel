'use client';

import { useEffect, useState, type ComponentProps } from 'react';

const PLAY_URL =
  'https://play.google.com/store/apps/details?id=com.nyxcollective.nyxcitadel';
const MS_URL = 'https://apps.microsoft.com/detail/9MSQNLMRW46L';

function pickStoreUrl(): string {
  if (typeof navigator === 'undefined') return PLAY_URL;
  const ua = navigator.userAgent || '';
  if (/Windows/i.test(ua)) return MS_URL;
  return PLAY_URL;
}

type RateAppLinkProps = Omit<ComponentProps<'a'>, 'href'> & {
  children: React.ReactNode;
};

/**
 * "Leave a Rating" link. Sends the reader to the store listing for the
 * platform they are on (Google Play by default, Microsoft Store on
 * Windows), always in a new tab so it leaves the app shell.
 */
export default function RateAppLink({ children, ...rest }: RateAppLinkProps) {
  const [href, setHref] = useState(PLAY_URL);

  useEffect(() => {
    setHref(pickStoreUrl());
  }, []);

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  );
}
