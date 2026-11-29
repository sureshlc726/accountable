// Friendly names for the generated API types. Never edit schema.d.ts by hand:
// run `npm run gen:api` after changing the backend.
import type { components } from "./schema";

type S = components["schemas"];

export type Stage = S["Stage"];
export type ContactStatus = S["ContactStatus"];
export type ActivityType = S["ActivityType"];
export type Meta = S["Meta"];
export type StageMeta = S["StageMeta"];

export type Organization = S["OrganizationOut"];
export type OrganizationDetail = S["OrganizationDetail"];
export type OrganizationIn = S["OrganizationIn"];
export type OrganizationPatch = S["OrganizationPatch"];

export type Contact = S["ContactOut"];
export type ContactDetail = S["ContactDetail"];
export type ContactIn = S["ContactIn"];
export type ContactPatch = S["ContactPatch"];

export type Deal = S["DealOut"];
export type DealIn = S["DealIn"];
export type DealPatch = S["DealPatch"];
export type DealMove = S["DealMove"];

export type Activity = S["ActivityOut"];
export type ActivityIn = S["ActivityIn"];
export type ActivityPatch = S["ActivityPatch"];
export type TimelineEntry = S["TimelineEntry"];

export type Dashboard = S["Dashboard"];
export type KeyFigures = S["KeyFigures"];
export type MonthPoint = S["MonthPoint"];
export type FunnelStep = S["FunnelStep"];
export type FollowUp = S["FollowUp"];
export type RecentEntry = S["RecentEntry"];

export type SearchResults = S["SearchResults"];
export type OrganizationMatch = S["OrganizationMatch"];
export type ContactMatch = S["ContactMatch"];
export type DealMatch = S["DealMatch"];

export type Me = S["User"];
