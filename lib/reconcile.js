// claim() atomically marks rows not checked in the last 30 seconds and returns them.
export async function reconcile({ countOpen, claim, settle }) {
  if (!await countOpen()) return { status: 200, body: { ok: true } };
  const refs = await claim();
  if (!refs.length) return { status: 429, body: { error: 'Please wait 30 seconds before checking again.' } };
  let failed = false;
  for (const ref of refs) await settle(ref).catch(() => { failed = true; });
  return failed ? { status: 502, body: { error: 'Status could not be checked. Do not pay again yet.' } } : { status: 200, body: { ok: true } };
}
