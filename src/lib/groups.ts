/**
 * Couche données des groupes. Aucune notion de session ici : chaque fonction reçoit
 * l'identifiant du joueur qui agit et vérifie elle-même ses droits.
 */
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { groupMembers, groups, players } from "@/db/schema";
import { generateInviteCode, MAX_MEMBERS } from "./group-input";

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

export async function createGroup(playerId: string, name: string): Promise<Result<{ id: string; inviteCode: string }>> {
  const id = crypto.randomUUID();
  // Le code est unique : en cas (très improbable) de collision, on retente avec un autre.
  for (let attempt = 0; attempt < 5; attempt++) {
    const inviteCode = generateInviteCode();
    try {
      await db.batch([
        db.insert(groups).values({ id, name, inviteCode, createdBy: playerId }),
        db.insert(groupMembers).values({ groupId: id, playerId, role: "owner" }),
      ]);
      return ok({ id, inviteCode });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
    }
  }
  return fail("Impossible de créer le groupe, réessaie.");
}

export async function findGroupByCode(code: string) {
  return (await db.query.groups.findFirst({ where: eq(groups.inviteCode, code) })) ?? null;
}

async function memberCount(groupId: string): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(groupMembers)
    .where(eq(groupMembers.groupId, groupId));
  return row?.n ?? 0;
}

export async function getRole(groupId: string, playerId: string) {
  const row = await db.query.groupMembers.findFirst({
    where: and(eq(groupMembers.groupId, groupId), eq(groupMembers.playerId, playerId)),
  });
  return row?.role ?? null;
}

export async function joinGroup(playerId: string, code: string): Promise<Result<{ groupId: string }>> {
  const group = await findGroupByCode(code);
  if (!group) return fail("Code d'invitation introuvable.");
  if (await getRole(group.id, playerId)) return ok({ groupId: group.id });
  if ((await memberCount(group.id)) >= MAX_MEMBERS) return fail("Ce groupe est complet.");

  await db.insert(groupMembers).values({ groupId: group.id, playerId, role: "member" }).onConflictDoNothing();
  return ok({ groupId: group.id });
}

export async function getMyGroups(playerId: string) {
  return db
    .select({
      id: groups.id,
      name: groups.name,
      role: groupMembers.role,
      memberCount: sql<number>`(select count(*)::int from group_members gm where gm.group_id = ${groups.id})`,
    })
    .from(groupMembers)
    .innerJoin(groups, eq(groups.id, groupMembers.groupId))
    .where(eq(groupMembers.playerId, playerId))
    .orderBy(asc(groups.name));
}

/** Détail d'un groupe, réservé à ses membres (null sinon). */
export async function getGroupDetail(groupId: string, playerId: string) {
  const myRole = await getRole(groupId, playerId);
  if (!myRole) return null;

  const group = await db.query.groups.findFirst({ where: eq(groups.id, groupId) });
  if (!group) return null;

  const rows = await db
    .select({
      playerId: players.id,
      displayName: players.displayName,
      authUserId: players.authUserId,
      guestTokenHash: players.guestTokenHash,
      role: groupMembers.role,
    })
    .from(groupMembers)
    .innerJoin(players, eq(players.id, groupMembers.playerId))
    .where(eq(groupMembers.groupId, groupId))
    .orderBy(asc(groupMembers.joinedAt));

  return {
    group,
    myRole,
    members: rows.map((r) => ({
      playerId: r.playerId,
      displayName: r.displayName,
      role: r.role,
      // Ajouté à la main : n'a pas de téléphone dans la partie (ni compte, ni session invité).
      isGuest: r.authUserId === null && r.guestTokenHash === null,
      hasAccount: r.authUserId !== null,
    })),
  };
}

/** Ajoute à la main un invité sans téléphone (suivi des points seulement). Tout membre du groupe peut le faire. */
export async function addGuest(groupId: string, requesterId: string, name: string): Promise<Result<{ playerId: string }>> {
  if (!(await getRole(groupId, requesterId))) return fail("Tu ne fais pas partie de ce groupe.");
  if ((await memberCount(groupId)) >= MAX_MEMBERS) return fail("Ce groupe est complet.");

  const playerId = crypto.randomUUID();
  await db.batch([
    db.insert(players).values({ id: playerId, displayName: name }),
    db.insert(groupMembers).values({ groupId, playerId, role: "member" }),
  ]);
  return ok({ playerId });
}

/**
 * Retire un membre du groupe. Le propriétaire peut retirer n'importe qui ;
 * un membre ne peut que se retirer lui-même. Le propriétaire ne peut pas partir
 * (il doit supprimer le groupe).
 */
export async function removeMember(groupId: string, requesterId: string, targetId: string): Promise<Result<null>> {
  const requesterRole = await getRole(groupId, requesterId);
  if (!requesterRole) return fail("Tu ne fais pas partie de ce groupe.");

  const targetRole = await getRole(groupId, targetId);
  if (!targetRole) return fail("Ce joueur ne fait pas partie du groupe.");
  if (targetRole === "owner") return fail("Le propriétaire ne peut pas quitter le groupe : supprime-le à la place.");
  if (requesterRole !== "owner" && requesterId !== targetId) return fail("Seul le propriétaire peut retirer un autre joueur.");

  await db
    .delete(groupMembers)
    .where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.playerId, targetId)));
  return ok(null);
}

export async function deleteGroup(groupId: string, requesterId: string): Promise<Result<null>> {
  if ((await getRole(groupId, requesterId)) !== "owner") return fail("Seul le propriétaire peut supprimer le groupe.");
  await db.delete(groups).where(eq(groups.id, groupId));
  return ok(null);
}
