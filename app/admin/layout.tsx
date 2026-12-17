export const metadata = { title: "Admin | FlashFrame by Cineflamma", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="ff-admin-root">{children}</div>;
}
