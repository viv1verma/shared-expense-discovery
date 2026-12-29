/** Shared frame. People settling up see only the app; the research is linked from the footer. */
export function Header({ children }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-x-4 px-5 py-3">
      <a href="/" className="flex min-h-11 items-center text-2xl font-extrabold tracking-tight whitespace-nowrap text-primary">Same Page</a>
      <div className="-mr-2 flex items-center">{children}</div>
    </header>
  );
}
export const Footer = ({ children }) => <footer className="mx-auto w-full max-w-6xl px-5 pt-10 pb-10 text-muted-foreground">{children}</footer>;
