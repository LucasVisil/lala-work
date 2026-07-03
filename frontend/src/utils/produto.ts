/**
 * Extrai o nome relevante do produto a partir do nome completo do Shopee.
 * Remove prefixos como "ENVIO RÁPIDO - PEGUE E MONTE Sacolinha Surpresa"
 * Exemplo: "Sacolinha Surpresa Bolofofos | Personalizados..." → "Bolofofos"
 */
export function extrairNomeProduto(nome: string): string {
  if (!nome) return nome
  const matchSacolinha = nome.match(/Sacolinha\s+Surpresa\s+(.+?)(?:\s*\|)/i)
  if (matchSacolinha) return matchSacolinha[1].trim()
  const matchMonte = nome.match(/MONTE\s+(.+?)(?:\s*\|)/i)
  if (matchMonte) return matchMonte[1].trim()
  return nome
}
