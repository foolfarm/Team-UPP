export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full border-t border-white/10 bg-[#0a0a0a]/80 backdrop-blur-sm" data-testid="footer-main">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Copyright */}
          <div className="text-sm text-white/40" data-testid="text-copyright">
            &copy; {currentYear} Foolfarm. Tutti i diritti riservati.
          </div>

          {/* Links */}
          <div className="flex items-center gap-6 text-sm text-white/60" data-testid="text-branding">
            <span className="font-medium text-white/80">TeamUpp</span>
            <span className="text-white/30">|</span>
            <span>Sistema di Project Planning</span>
          </div>

          {/* Version or additional info */}
          <div className="text-xs text-white/30" data-testid="text-version">
            v1.0.0
          </div>
        </div>
      </div>
    </footer>
  );
}
