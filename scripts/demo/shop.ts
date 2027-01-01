/** Sample delivery areas (FR-025, FR-045). The charges apply in "Per area" mode only. */
export const DELIVERY_AREAS = [
  { name: "Gandhi Nagar", rupees: 30 },
  { name: "Kosapalayam", rupees: 40 },
  { name: "Market Road", rupees: 20 },
  { name: "Bus Stand Area", rupees: 20 },
  { name: "Station Road", rupees: 40 },
];

/**
 * Made-up customers for testing log-in and orders. They share a password that is random
 * for every load and shown once by `demo:seed`.
 */
export const DEMO_CUSTOMERS = [
  {
    name: "Demo Lakshmi",
    mobile: "+919000000001",
    address: { area: "Gandhi Nagar", line: "12, 3rd Street", landmark: "Near the temple" },
  },
  {
    name: "Demo Kumar",
    mobile: "+919000000002",
    address: { area: "Market Road", line: "4, Market Road", landmark: "Opposite the bus stop" },
  },
];
