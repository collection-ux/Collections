export async function settleWith(reference, verify, record) {
  const d = await verify(reference);
  if (d.reference !== reference) throw new Error('Reference mismatch');
  return record({ ref: reference, amount: d.amount, cur: d.currency, mail: d.customer?.email, result: d.status, info: { response: d.gateway_response, channel: d.channel, id: d.id } });
}
