// FA-13: deleting stored files never fails silently. What storage refuses is written down in file_deletions, and the
// daily photo purge deletes it later, also when the account is gone by then.
type Service = (path: string, init?: RequestInit) => Promise<Response>;
const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** True when every file is gone now; false when they wait for the daily purge. */
export async function deleteStoredFiles(service: Service, bucket: string, paths: (string | null | undefined)[]): Promise<boolean> {
  const prefixes = paths.filter((p): p is string => typeof p === 'string' && p.length > 0);
  if (prefixes.length === 0) return true;
  let status = 0;
  try {
    const res = await service(`/storage/v1/object/${bucket}`, { ...post({ prefixes }), method: 'DELETE' });
    if (res.ok) return true;
    status = res.status;
  } catch {
    // storage unreachable
  }
  console.error(`${bucket}: file delete failed, queued`, status);
  const queued = await service('/rest/v1/rpc/queue_file_deletions', post({ p_bucket: bucket, p_paths: prefixes })).catch(() => null);
  if (!queued?.ok) console.error(`${bucket}: could not queue the file delete`, queued?.status ?? 0);
  return false;
}

/** The daily purge: everything still waiting, per bucket. Entries go once the database sees the file is gone. */
export async function deleteQueuedFiles(service: Service): Promise<number> {
  const res = await service('/rest/v1/rpc/due_file_deletions', post({ p_limit: 500 }));
  if (!res.ok) throw new Error(`due_file_deletions ${res.status}`);
  const rows = (await res.json()) as { bucket: string; path: string }[];
  let done = 0;
  for (const bucket of new Set(rows.map((r) => r.bucket))) {
    const paths = rows.filter((r) => r.bucket === bucket).map((r) => r.path);
    if (await deleteStoredFiles(service, bucket, paths)) done += paths.length;
  }
  return done;
}
