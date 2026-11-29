import type { Activity, Contact, Deal, Organization, TimelineEntry } from "../api/types";

const at = "2026-11-27T01:00:00Z";

export function organization(over: Partial<Organization> = {}): Organization {
  return {
    id: 1,
    name: "Northwind Ltd",
    website: null,
    industry: "Retail",
    notes: null,
    contact_count: 0,
    deal_count: 0,
    open_deal_count: 0,
    open_value_cents: 0,
    created_at: at,
    created_by_name: "Sam Okafor",
    updated_at: at,
    updated_by_name: "Sam Okafor",
    ...over,
  };
}

export function contact(over: Partial<Contact> = {}): Contact {
  return {
    id: 1,
    name: "Ana Ruiz",
    email: null,
    phone: null,
    job_title: null,
    status: "lead",
    organization_id: null,
    organization_name: null,
    deal_count: 0,
    activity_count: 0,
    created_at: at,
    created_by_name: "Sam Okafor",
    updated_at: at,
    updated_by_name: "Sam Okafor",
    ...over,
  };
}

export function deal(over: Partial<Deal> = {}): Deal {
  return {
    id: 1,
    name: "POS rollout",
    stage: "new",
    value_cents: 4_850_000,
    probability: 10,
    close_date: "2027-01-15",
    position: 0,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    is_late: false,
    activity_count: 0,
    created_at: at,
    created_by_name: "Sam Okafor",
    updated_at: at,
    updated_by_name: "Sam Okafor",
    ...over,
  };
}

export function activity(over: Partial<Activity> = {}): Activity {
  return {
    id: 1,
    type: "call",
    contact_id: 1,
    contact_name: "Ana Ruiz",
    deal_id: null,
    deal_name: null,
    description: "Intro call",
    occurred_on: "2026-11-27",
    follow_up_on: null,
    done: false,
    created_at: at,
    created_by_name: "Sam Okafor",
    updated_at: at,
    updated_by_name: "Sam Okafor",
    ...over,
  };
}

export function activityEntry(a: Activity): TimelineEntry {
  return {
    kind: "activity",
    id: a.id,
    date: a.occurred_on,
    entered_at: a.created_at,
    activity: a,
    from_stage: null,
    to_stage: null,
    deal_id: a.deal_id,
    deal_name: a.deal_name,
  };
}
