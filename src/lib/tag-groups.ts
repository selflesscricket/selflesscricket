/** Tags can belong to a group; grouped tags power Browse → Politicians, Parties and Region. */
export const TAG_GROUPS = ["politician", "party", "region"] as const;
export type TagGroup = (typeof TAG_GROUPS)[number];

export const TAG_GROUP_FIELDS: { group: TagGroup; label: string; placeholder: string }[] = [
  { group: "politician", label: "Politicians", placeholder: "Search or add politicians" },
  { group: "party", label: "Parties", placeholder: "Search or add parties" },
  { group: "region", label: "Region", placeholder: "Search or add states / regions" },
];

export type GroupedTags = Record<TagGroup, string[]>;
export const emptyGroups = (): GroupedTags => ({ politician: [], party: [], region: [] });
