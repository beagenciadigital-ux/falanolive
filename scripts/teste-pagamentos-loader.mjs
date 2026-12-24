// Loader do teste local: resolve @/lib/server pra um stub (o real importa
// next/headers e OpenNext, que não rodam fora do app).
export async function resolve(specifier, context, nextResolve) {
  if (specifier === '@/lib/server') {
    return {
      url: 'data:text/javascript,' + encodeURIComponent(
        'export const db = () => { throw new Error("db stub"); };' +
        'export const envVar = () => undefined;',
      ),
      shortCircuit: true,
    };
  }
  return nextResolve(specifier, context);
}
