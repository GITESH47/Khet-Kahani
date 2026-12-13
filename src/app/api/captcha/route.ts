import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { captchaCookie, makeCaptcha } from '@/lib/auth/server-password';

export async function GET(request: Request) {
  const challenge = makeCaptcha();
  if (!challenge) return new Response(null, { status: 503 });
  const text = new URL(request.url).searchParams.get('format') === 'text';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="205" height="62"><rect width="205" height="62" fill="#edf3e6"/><text x="15" y="42" font-size="28" fill="#04351d">${challenge.prompt} = ?</text></svg>`;
  const response = text
    ? NextResponse.json({ prompt: challenge.prompt }, { headers: { 'Cache-Control': 'no-store' } })
    : new NextResponse(new Uint8Array(await sharp(Buffer.from(svg)).png().toBuffer()), {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
    });
  response.cookies.set(captchaCookie, challenge.token, {
    httpOnly: true, secure: new URL(request.url).protocol === 'https:', sameSite: 'strict', path: '/', maxAge: 300,
  });
  return response;
}
