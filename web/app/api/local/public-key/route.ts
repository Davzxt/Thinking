import { json } from '@/lib/http';
import { ticketPublicKey } from '@/lib/tickets';

export async function GET() {
  return json({ alg: 'Ed25519', public_key: ticketPublicKey() });
}
