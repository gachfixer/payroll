export default function PrintLayout({ children }: LayoutProps<"/print">) {
  return <div className="min-h-dvh bg-slate-100 print:bg-white">{children}</div>;
}
