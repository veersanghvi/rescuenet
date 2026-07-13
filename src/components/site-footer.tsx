import { Link } from "@tanstack/react-router";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 mt-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="font-bold text-[#1F2937] dark:text-slate-100">rescue</span>
          <span className="font-bold text-[#2A9D8F]">near.me</span>
          <span className="ml-2">· Emergency animal rescue</span>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/report" className="hover:text-[#E63946]">Report</Link>
          <Link to="/track" className="hover:text-[#2A9D8F]">Track</Link>
          <Link to="/ngos" className="hover:text-[#2A9D8F]">NGOs</Link>
          <Link to="/first-aid" className="hover:text-[#2A9D8F]">First aid</Link>
        </div>
      </div>
    </footer>
  );
}
