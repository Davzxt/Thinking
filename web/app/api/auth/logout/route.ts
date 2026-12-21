import { NextResponse } from 'next/server';
import { assertSameOrigin, route } from '@/lib/http';
import { destroySession, siteUrl } from '@/lib/auth';

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  await destroySession();
  return NextResponse.redirect(`${siteUrl()}/`, 303);
});
