import Link from "next/link";

const FOOTER_COLUMNS = [
  {
    title: "Movies & Events",
    links: [
      { label: "Movies", href: "/?category=MOVIES" },
      { label: "Live Concerts", href: "/?category=CONCERT" },
      { label: "Comedy Shows", href: "/?category=COMEDY" },
      { label: "Theater & Plays", href: "/?category=THEATER" },
    ],
  },
  {
    title: "Customer Portal",
    links: [
      { label: "Browse Shows", href: "/dashboard/user" },
      { label: "Seat Map & Checkout", href: "/dashboard/user?tab=seatmap" },
      { label: "My Tickets & E-Pass", href: "/dashboard/user?tab=tickets" },
      { label: "Payment History", href: "/dashboard/user?tab=payments" },
    ],
  },
  {
    title: "Popular Cities",
    links: [
      { label: "Bengaluru", href: "/?city=Bengaluru" },
      { label: "Mumbai", href: "/?city=Mumbai" },
      { label: "Delhi", href: "/?city=Delhi" },
      { label: "Hyderabad", href: "/?city=Hyderabad" },
    ],
  },
  {
    title: "Account & Admin",
    links: [
      { label: "Sign In", href: "/login" },
      { label: "Create Account", href: "/login?mode=register" },
      { label: "Admin Portal", href: "/dashboard/admin" },
      { label: "All Shows", href: "/" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[#e5e7eb] bg-white px-6 py-12">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="text-[14px] font-semibold text-[#111827]">
                {col.title}
              </h3>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="text-[14px] text-[#6b7280] transition-colors hover:text-[#111827]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#e5e7eb] pt-6 sm:flex-row sm:items-center">
          <span className="text-[18px] font-bold tracking-tight text-[#111827]">
            Show<span className="text-[#f84464]">Book</span>
          </span>
          <p className="text-[13px] text-[#6b7280]">
            Movies, Concerts &amp; Live Event Ticketing Platform
          </p>
        </div>
      </div>
    </footer>
  );
}
