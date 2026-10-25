/**
 * The site's super owner. Nobody can remove this person's access, demote them, or sign them out from the panel;
 * the database enforces the same rule (see the super-owner migration).
 */
export const SUPER_OWNER_EMAIL = "shashankspandey04@gmail.com";

export const isSuperOwner = (email: string | null | undefined) => email?.trim().toLowerCase() === SUPER_OWNER_EMAIL;
