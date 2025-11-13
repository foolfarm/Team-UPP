import { Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/contexts/theme-context";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      className="hover:bg-white/10 text-white/70 hover:text-white/95"
      data-testid="button-theme-toggle"
      title={theme === "dark" ? "Passa a tema chiaro" : "Passa a tema scuro"}
    >
      <Lightbulb 
        className={`h-5 w-5 transition-all ${
          theme === "light" ? "fill-yellow-400 text-yellow-400" : "text-white/70"
        }`}
      />
    </Button>
  );
}
