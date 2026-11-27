"""Made-up names, companies and activity text for the sample data.
Every company, person and email address here is invented; emails use example.com."""

INDUSTRIES = ["Software", "Manufacturing", "Healthcare", "Retail", "Logistics", "Finance", "Hospitality"]

# (name, industry)
ORGANIZATIONS: list[tuple[str, str]] = [
    ("Northwind Ltd", "Retail"),
    ("Halvorsen Freight", "Logistics"),
    ("Copperleaf Retail", "Retail"),
    ("Brightwell Clinics", "Healthcare"),
    ("Ironvale Manufacturing", "Manufacturing"),
    ("Marlow & Finch", "Logistics"),
    ("Lumen Software", "Software"),
    ("Tidewater Logistics", "Logistics"),
    ("Orchard Health", "Healthcare"),
    ("Pinecrest Hotels", "Hospitality"),
    ("Granite Bank", "Finance"),
    ("Bluehaven Resorts", "Hospitality"),
    ("Keystone Tooling", "Manufacturing"),
    ("Silverline Analytics", "Software"),
    ("Riverside Pharmacy Group", "Healthcare"),
    ("Cobalt Ledger", "Finance"),
    ("Harbourview Inns", "Hospitality"),
    ("Fernway Grocers", "Retail"),
    ("Summit Precision", "Manufacturing"),
    ("Quayside Couriers", "Logistics"),
    ("Aster Dental", "Healthcare"),
    ("Juniper Capital", "Finance"),
    ("Kestrel Systems", "Software"),
    ("Maple & Rowe Outfitters", "Retail"),
    ("Redwood Fabrication", "Manufacturing"),
    ("Saltmarsh Kitchens", "Hospitality"),
    ("Westgate Insurance", "Finance"),
    ("Nimbus Cloudworks", "Software"),
    ("Clearwater Medical", "Healthcare"),
    ("Driftwood Home", "Retail"),
    ("Atlas Cold Chain", "Logistics"),
    ("Beacon Credit Union", "Finance"),
    ("Thornbury Plastics", "Manufacturing"),
    ("Larkspur Boutique Hotels", "Hospitality"),
    ("Vantage Robotics", "Software"),
    ("Meadowbrook Care", "Healthcare"),
    ("Corner Market Co", "Retail"),
    ("Swift Parcel", "Logistics"),
    ("Evergreen Mutual", "Finance"),
    ("Foundry Lane Brewing", "Hospitality"),
]

FIRST_NAMES = [
    "Ana", "Ben", "Priya", "Kenji", "Tomas", "Sofia", "Liam", "Chloe", "Mateo", "Aisha",
    "Noah", "Hannah", "Omar", "Grace", "Lucas", "Mei", "Ethan", "Zara", "Daniel", "Ingrid",
    "Samuel", "Leila", "Oscar", "Nina", "Felix", "Amara", "Jonah", "Elena", "Ravi", "Clara",
    "Hugo", "Yara", "Marcus", "Freya", "Diego", "Rosa", "Arjun", "Isla", "Theo", "Maya",
    "Callum", "Lina", "Victor", "Ruby", "Kofi", "Alice", "Sven", "Nora", "Pablo", "Erin",
]

LAST_NAMES = [
    "Ruiz", "Watanabe", "Nair", "Lindqvist", "Okafor", "Bennett", "Moreau", "Kowalski", "Haddad", "Fischer",
    "O'Brien", "Silva", "Andersen", "Patel", "Novak", "Murphy", "Tanaka", "Costa", "Reyes", "Schmidt",
    "Ibrahim", "Larsen", "Dubois", "Chen", "Walsh", "Rossi", "Hughes", "Mendes", "Kaur", "Svensson",
    "Ahmed", "Doyle", "Laurent", "Park", "Quinn", "Herrera", "Varga", "Ellis", "Brandt", "Mbeki",
]

JOB_TITLES = [
    "Operations Manager", "Head of Procurement", "IT Director", "Chief Financial Officer", "Store Manager",
    "Practice Manager", "Logistics Coordinator", "General Manager", "Purchasing Lead", "Owner",
    "Head of Finance", "Plant Manager", "Office Manager", "Chief Operating Officer", "Category Buyer",
]

# Deal names that suit each industry.
DEAL_NAMES: dict[str, list[str]] = {
    "Software": ["Team plan, 250 seats", "Onboarding package", "Data platform review", "Annual renewal", "SSO add-on", "Support upgrade"],
    "Manufacturing": ["Line monitoring", "Supplier portal", "Quality sensors", "Maintenance contract", "Shop-floor tablets", "Energy dashboard"],
    "Healthcare": ["Patient portal", "Clinic scheduling", "Patient intake forms", "Records migration", "Telehealth pilot", "Staff rostering"],
    "Retail": ["POS rollout", "Store analytics pilot", "Loyalty integration", "Inventory sync", "Self-checkout trial", "Gift card program"],
    "Logistics": ["Fleet telematics", "Route optimisation", "Driver app", "Cold-chain sensors", "Warehouse analytics", "Proof of delivery"],
    "Finance": ["Branch kiosks", "Compliance reporting", "Customer onboarding", "Fraud alerts", "Advisor CRM", "Document vault"],
    "Hospitality": ["Guest wifi upgrade", "Booking engine", "Event ticketing", "Kitchen display system", "Housekeeping app", "Revenue management"],
}

NOTES = [
    "Procurement wants net-60 terms",
    "Budget approved for next quarter",
    "Prefers email over calls",
    "Decision maker is the CFO",
    "Asked for two customer references",
    "Comparing us with two other vendors",
    "Security review needed before signing",
    "Wants a phased rollout by site",
]

CALLS = [
    "Intro call, interested in a Q1 start",
    "Discussed rollout timeline with IT lead",
    "Walked through pricing options",
    "Call with finance about payment terms",
    "Checked in after the demo",
    "Talked through the security questionnaire",
    "Follow-up call on contract wording",
]

EMAILS = [
    "Sent pricing for the full rollout",
    "Sent the case study from a similar customer",
    "Shared the draft proposal",
    "Sent the revised quote with volume pricing",
    "Emailed the order form for signature",
    "Sent meeting notes and next steps",
]

FOLLOW_UPS = [
    "Send revised proposal with volume pricing",
    "Call back about the security questionnaire",
    "Chase signed order form",
    "Prepare demo for the operations team",
    "Check in after the pilot ends",
    "Confirm budget sign-off date",
    "Send case study",
    "Book a site visit",
    "Answer questions on data migration",
    "Schedule contract review",
]
