export function Page({ title, subtitle, children, className = "" }: { title?: React.ReactNode; subtitle?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <main className={`mx-auto w-full max-w-lg flex-1 px-4 pt-6 pb-nav ${className}`}>
      {title && <h1 className="text-[30px] font-extrabold leading-tight tracking-[-0.03em] text-title">{title}</h1>}
      {subtitle && <p className="mt-2 text-[15px] leading-snug text-text">{subtitle}</p>}
      <div className={title ? "mt-6" : ""}>{children}</div>
    </main>
  );
}
