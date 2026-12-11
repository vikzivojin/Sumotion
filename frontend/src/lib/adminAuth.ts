// Membership check for the hidden /admin page. The real gate is
// firestore.rules (only these UIDs can read every user's doc) -- this
// list is just so the client knows whether to show the admin view or
// a plain "not authorized" message instead of an empty/error table.
function parseAdminUids(): Set<string> {
  const raw = import.meta.env.VITE_ADMIN_UIDS ?? "";
  return new Set(
    raw
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
  );
}

const ADMIN_UIDS = parseAdminUids();

export function isAdminUid(uid: string | null | undefined): boolean {
  if (!uid) return false;
  return ADMIN_UIDS.has(uid);
}
