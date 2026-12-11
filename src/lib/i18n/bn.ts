import type { en } from "./en";

// Every user-facing string, Bengali. The type keeps it in step with en.ts.
export const bn: typeof en = {
  app: { name: "নিকটে মেট্রো" },
  units: { m: "মি", km: "কিমি", min: "মিনিট" },
  direction: { towards: (stationName) => `${stationName} অভিমুখে` },
  labels: {
    routed: "রুট ধরে মাপা",
    estimated: "আনুমানিক (সরলরেখা ধরে)",
    approximate: "মোটামুটি",
  },
  states: {
    loading: "লোড হচ্ছে…",
    retry: "আবার চেষ্টা করুন",
  },
  shell: {
    skipToContent: "মূল অংশে যান",
    mainNav: "প্রধান মেনু",
    home: "হোম",
    nearest: "নিকটতম",
  },
  footer: {
    contact: "প্রশ্ন বা সমস্যা? GitHub-এ যোগাযোগ করুন",
    attribution: "মানচিত্রের তথ্য © OpenStreetMap contributors (ODbL)। লাইন ও স্টেশনের নাম Metro Railway Kolkata অনুসারে। হাঁটার পথ FOSSGIS-এর।",
  },
};
