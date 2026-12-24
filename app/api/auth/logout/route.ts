import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
export async function POST() {
  (await cookies()).delete('fnl_sessao');
  return NextResponse.json({ ok: true });
}
