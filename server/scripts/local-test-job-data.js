export const localTestJobs = [
  {
    slug: "jobbridge-local-test-001",
    externalId: "LOCAL-TEST-001",
    title: "TEST - Programme Assistant",
    organization: "JobBridge Local Test",
    location: "Kigali",
    locationType: "Kigali",
    contractType: "Internship",
    category: "Testing",
  },
  {
    slug: "jobbridge-local-test-002",
    externalId: "LOCAL-TEST-002",
    title: "TEST - Data Analyst",
    organization: "JobBridge Local Test",
    location: "Rwanda",
    locationType: "Field / Districts",
    contractType: "Full-time",
    category: "Testing",
  },
  {
    slug: "jobbridge-local-test-003",
    externalId: "LOCAL-TEST-003",
    title: "TEST - Remote Coordinator",
    organization: "JobBridge Local Test",
    location: "Remote — Rwanda",
    locationType: "Remote",
    contractType: "Fixed-term",
    category: "Testing",
  },
];

export const localTestSlugs = localTestJobs.map(({ slug }) => slug);
