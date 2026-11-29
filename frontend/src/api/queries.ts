// Query hooks for every route, and what each save invalidates.
//
// Every record is linked to others: a deal's stage changes the organization's
// open value, the board, the dashboard and timelines. So after any save we
// invalidate all data queries (everything except meta). At this volume a
// refetch is instant, and the screens can never show stale figures (R-DASH-7).
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap } from "./client";
import type {
  ActivityIn,
  ActivityPatch,
  ContactIn,
  ContactPatch,
  ContactStatus,
  Deal,
  DealIn,
  DealMove,
  DealPatch,
  OrganizationIn,
  OrganizationPatch,
} from "./types";

export const keys = {
  meta: ["meta"] as const,
  organizations: ["organizations"] as const,
  organization: (id: number) => ["organization", id] as const,
  contacts: ["contacts"] as const,
  contact: (id: number) => ["contact", id] as const,
  deals: ["deals"] as const,
  deal: (id: number) => ["deal", id] as const,
  contactTimeline: (id: number) => ["timeline", "contact", id] as const,
  dealTimeline: (id: number) => ["timeline", "deal", id] as const,
  dashboard: ["dashboard"] as const,
  me: ["me"] as const,
};

type Key = readonly unknown[];
const sameKey = (a: Key, b: Key) => a.length === b.length && a.every((part, i) => part === b[i]);

/** Refetches every data query except meta, and except `skip`: the queries of a
 * record that was just deleted, which would only answer 404. */
export function invalidateData(client: QueryClient, skip: Key[] = []): Promise<void> {
  return client.invalidateQueries({
    predicate: (query) => query.queryKey[0] !== "meta" && !skip.some((key) => sameKey(key, query.queryKey)),
  });
}

// --- reads -------------------------------------------------------------------

export const useOrganizations = () =>
  useQuery({
    queryKey: keys.organizations,
    queryFn: () => unwrap(api.GET("/api/organizations"), "Couldn't load organizations."),
  });

export const useOrganization = (id: number) =>
  useQuery({
    queryKey: keys.organization(id),
    queryFn: () =>
      unwrap(
        api.GET("/api/organizations/{organization_id}", { params: { path: { organization_id: id } } }),
        "Couldn't load the organization.",
      ),
  });

export const useContacts = () =>
  useQuery({ queryKey: keys.contacts, queryFn: () => unwrap(api.GET("/api/contacts"), "Couldn't load contacts.") });

export const useContact = (id: number) =>
  useQuery({
    queryKey: keys.contact(id),
    queryFn: () =>
      unwrap(
        api.GET("/api/contacts/{contact_id}", { params: { path: { contact_id: id } } }),
        "Couldn't load the contact.",
      ),
  });

export const useDeals = () =>
  useQuery({ queryKey: keys.deals, queryFn: () => unwrap(api.GET("/api/deals"), "Couldn't load deals.") });

export const useDeal = (id: number) =>
  useQuery({
    queryKey: keys.deal(id),
    queryFn: () =>
      unwrap(api.GET("/api/deals/{deal_id}", { params: { path: { deal_id: id } } }), "Couldn't load the deal."),
  });

export const useContactTimeline = (id: number) =>
  useQuery({
    queryKey: keys.contactTimeline(id),
    queryFn: () =>
      unwrap(
        api.GET("/api/contacts/{contact_id}/timeline", { params: { path: { contact_id: id } } }),
        "Couldn't load the timeline.",
      ),
  });

export const useDealTimeline = (id: number) =>
  useQuery({
    queryKey: keys.dealTimeline(id),
    queryFn: () =>
      unwrap(
        api.GET("/api/deals/{deal_id}/timeline", { params: { path: { deal_id: id } } }),
        "Couldn't load the timeline.",
      ),
  });

export const useDashboard = () =>
  useQuery({
    queryKey: keys.dashboard,
    queryFn: () => unwrap(api.GET("/api/dashboard"), "Couldn't load the dashboard."),
  });

/** The signed-in person, named by the backend (R-AUTH-6). */
export const useMe = () =>
  useQuery({
    queryKey: keys.me,
    queryFn: () => unwrap(api.GET("/api/me"), "Couldn't load your account."),
    staleTime: Infinity,
  });

// --- saves -------------------------------------------------------------------

function useSave<TArgs, TResult>(save: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: save, onSuccess: () => invalidateData(client) });
}

/** A delete: everything is refetched except the deleted record's own queries, which
 * would only answer 404. TanStack drops them from its cache once nothing shows them. */
function useDelete(remove: (id: number) => Promise<unknown>, recordKeys: (id: number) => Key[]) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: remove,
    onSuccess: (_result, id) => invalidateData(client, recordKeys(id)),
  });
}

export const useCreateOrganization = () =>
  useSave((body: OrganizationIn) =>
    unwrap(api.POST("/api/organizations", { body }), "Couldn't save the organization."),
  );
export const useUpdateOrganization = () =>
  useSave(({ id, body }: { id: number; body: OrganizationPatch }) =>
    unwrap(
      api.PATCH("/api/organizations/{organization_id}", { params: { path: { organization_id: id } }, body }),
      "Couldn't save the organization.",
    ),
  );
export const useDeleteOrganization = () =>
  useDelete(
    (id) =>
      unwrap(
        api.DELETE("/api/organizations/{organization_id}", { params: { path: { organization_id: id } } }),
        "Couldn't delete the organization.",
      ),
    (id) => [keys.organization(id)],
  );

export const useCreateContact = () =>
  useSave((body: ContactIn) => unwrap(api.POST("/api/contacts", { body }), "Couldn't save the contact."));
export const useUpdateContact = () =>
  useSave(({ id, body }: { id: number; body: ContactPatch }) =>
    unwrap(
      api.PATCH("/api/contacts/{contact_id}", { params: { path: { contact_id: id } }, body }),
      "Couldn't save the contact.",
    ),
  );
export const useDeleteContact = () =>
  useDelete(
    (id) =>
      unwrap(
        api.DELETE("/api/contacts/{contact_id}", { params: { path: { contact_id: id } } }),
        "Couldn't delete the contact.",
      ),
    (id) => [keys.contact(id), keys.contactTimeline(id)],
  );

export const useCreateDeal = () =>
  useSave((body: DealIn) => unwrap(api.POST("/api/deals", { body }), "Couldn't save the deal."));
export const useUpdateDeal = () =>
  useSave(({ id, body }: { id: number; body: DealPatch }) =>
    unwrap(api.PATCH("/api/deals/{deal_id}", { params: { path: { deal_id: id } }, body }), "Couldn't save the deal."),
  );
export const useDeleteDeal = () =>
  useDelete(
    (id) =>
      unwrap(api.DELETE("/api/deals/{deal_id}", { params: { path: { deal_id: id } } }), "Couldn't delete the deal."),
    (id) => [keys.deal(id), keys.dealTimeline(id)],
  );

/** Saves a card dropped on the board. The board updates first; see Board. */
export function moveDeal(id: number, body: DealMove): Promise<Deal[]> {
  return unwrap(
    api.POST("/api/deals/{deal_id}/move", { params: { path: { deal_id: id } }, body }),
    "Couldn't move the deal.",
  );
}

export const useCreateActivity = () =>
  useSave((body: ActivityIn) => unwrap(api.POST("/api/activities", { body }), "Couldn't save the activity."));
export const useUpdateActivity = () =>
  useSave(({ id, body }: { id: number; body: ActivityPatch }) =>
    unwrap(
      api.PATCH("/api/activities/{activity_id}", { params: { path: { activity_id: id } }, body }),
      "Couldn't save the activity.",
    ),
  );
export const useDeleteActivity = () =>
  useSave((id: number) =>
    unwrap(
      api.DELETE("/api/activities/{activity_id}", { params: { path: { activity_id: id } } }),
      "Couldn't delete the activity.",
    ),
  );

export type { ContactStatus };
