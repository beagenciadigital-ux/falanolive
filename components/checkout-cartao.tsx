'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * Card Payment Brick do Mercado Pago (SDK JS v2, mesmo padrão do CSMixBR):
 * o cartão é tokenizado no navegador e só o token vai pro servidor — número
 * de cartão nunca passa pelo FalaNaLive. Checkout transparente, sem redirect.
 */
declare global {
  interface Window { MercadoPago?: any }
}

let sdkPromise: Promise<void> | null = null;
function carregarSdk(): Promise<void> {
  if (window.MercadoPago) return Promise.resolve();
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://sdk.mercadopago.com/js/v2';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('sdk'));
      document.head.appendChild(script);
    });
  }
  return sdkPromise;
}

export default function CheckoutCartao({ publicKey, valorCentavos, onPagar }: {
  publicKey: string;
  valorCentavos: number;
  onPagar: (dados: {
    token: string; payment_method_id?: string; installments?: number;
    issuer_id?: string | number; identificacao?: { type: string; number: string };
  }) => Promise<void>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [erro, setErro] = useState('');
  const pagarRef = useRef(onPagar);
  pagarRef.current = onPagar;

  useEffect(() => {
    let brick: any = null;
    let cancelado = false;
    (async () => {
      try {
        await carregarSdk();
        if (cancelado || !containerRef.current) return;
        const mp = new window.MercadoPago(publicKey, { locale: 'pt-BR' });
        brick = await mp.bricks().create('cardPayment', containerRef.current, {
          initialization: { amount: valorCentavos / 100 },
          customization: {
            paymentMethods: { maxInstallments: 1 },
            visual: { style: { theme: 'default' } },
          },
          callbacks: {
            onReady: () => {},
            onSubmit: (formData: any) => new Promise<void>((resolve, reject) => {
              pagarRef.current({
                token: formData.token,
                payment_method_id: formData.payment_method_id,
                installments: formData.installments,
                issuer_id: formData.issuer_id,
                identificacao: formData.payer?.identification?.number
                  ? { type: formData.payer.identification.type || 'CPF', number: formData.payer.identification.number }
                  : undefined,
              }).then(resolve).catch(reject);
            }),
            onError: () => setErro('Confere os dados do cartão e tenta de novo.'),
          },
        });
      } catch {
        if (!cancelado) setErro('Não consegui carregar o pagamento por cartão. Tenta o Pix.');
      }
    })();
    return () => { cancelado = true; brick?.unmount?.(); };
  }, [publicKey, valorCentavos]);

  return (
    <div>
      <div ref={containerRef} />
      {erro && <p className="mt-2 font-semibold text-red-700">{erro}</p>}
    </div>
  );
}
