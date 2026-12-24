import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'FalaNaLive — mensagem grátis e Pix pra destacar na sua live',
  description: 'Seguidor manda mensagem grátis com limite ou paga Pix pra furar a fila e ser lido em voz alta no OBS. Streamer paga R$ 20/mês.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR"><body>{children}</body></html>
  );
}
