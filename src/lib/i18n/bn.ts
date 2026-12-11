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
  search: {
    results: (n) => (n === 1 ? "১টি ফলাফল" : `${new Intl.NumberFormat("bn-IN").format(n)}টি ফলাফল`),
    none: "কোনো জায়গা পাওয়া যায়নি",
    failed: "এখন অনুসন্ধান কাজ করছে না।",
    station: "স্টেশন",
    landmark: "দর্শনীয় স্থান",
    categories: {
      transport_hub: "পরিবহন কেন্দ্র",
      hospital: "হাসপাতাল",
      college_university: "কলেজ বা বিশ্ববিদ্যালয়",
      tourist_sight: "পর্যটনস্থল",
      mall_market: "মল বা বাজার",
    },
  },
  home: {
    from: "কোথা থেকে",
    to: "কোথায়",
    myLocation: "আমার অবস্থান",
    changeStart: "শুরু বদলান",
    useMyLocation: "আমার অবস্থান ব্যবহার করুন",
    placeholder: "স্টেশন বা জায়গা খুঁজুন",
    nearest: "নিকটতম স্টেশন খুঁজুন",
    plan: "যাত্রা পরিকল্পনা করুন",
    needDestination: "যাত্রা পরিকল্পনা করতে কোথায় যাবেন বাছুন।",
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
