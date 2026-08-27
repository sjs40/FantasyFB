"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_LINKS = [
  { href: "/", label: "Pre-Draft Board" },
  { href: "/draft", label: "In-Draft Companion" },
  { href: "/opponents", label: "Opponents" },
  { href: "/depth", label: "Depth Charts" },
  { href: "/simulator", label: "Simulator" },
];

export function NavBar() {
  const pathname = usePathname();

  return (
    <nav className="border-b border-slate-800 bg-slate-950 px-4 py-3 sm:px-8">
      <div className="mx-auto flex max-w-7xl flex-wrap gap-2">
        {NAV_LINKS.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={
                isActive
                  ? "rounded-lg bg-cyan-400 px-4 py-2 text-sm font-bold text-slate-950"
                  : "rounded-lg border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
              }
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
