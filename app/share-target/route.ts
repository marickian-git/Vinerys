import { NextResponse } from 'next/server';
import { appPath } from '@/utils/appPath';

// Share Target (6.1): în mod normal service worker-ul primește poza. Dacă nu (SW neinstalat încă), ducem utilizatorul
// pe /share, care îi spune să aleagă poza din aplicație
export function POST(request: Request) {
  return NextResponse.redirect(new URL(appPath('/share?missing=1'), request.url), 303);
}
