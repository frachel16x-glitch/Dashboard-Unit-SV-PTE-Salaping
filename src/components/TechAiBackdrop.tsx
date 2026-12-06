import { useState } from 'react';

interface TechAiBackdropProps {
  variant?: 'dashboard' | 'hero';
}

const LIGHT_BG = '/src/assets/images/bg_tech_ai_light_1796550230860.jpg';
const DARK_BG = '/src/assets/images/bg_tech_ai_dark_1796550232578.jpg';

export function TechAiBackdrop({ variant = 'dashboard' }: TechAiBackdropProps) {
  const [lightError, setLightError] = useState(false);
  const [darkError, setDarkError] = useState(false);

  const isHero = variant === 'hero';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none studio-canvas no-print"
    >
      {/* Light-mode New Technology & AI artwork */}
      {!lightError && (
        <img
          src={LIGHT_BG}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setLightError(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center tech-ai-drift transition-opacity duration-500 ${
            isHero ? 'opacity-95 dark:opacity-0' : 'opacity-85 dark:opacity-0'
          }`}
        />
      )}

      {/* Dark-mode New Technology & AI artwork */}
      {!darkError && (
        <img
          src={DARK_BG}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setDarkError(true)}
          className={`absolute inset-0 w-full h-full object-cover object-center tech-ai-drift transition-opacity duration-500 ${
            isHero ? 'opacity-0 dark:opacity-95' : 'opacity-0 dark:opacity-90'
          }`}
        />
      )}

      {/* Subtle ambient caustic glows visible under Mod Kaca (Glassy) */}
      <div className="glass-caustics absolute inset-0 overflow-hidden">
        <div className="absolute -top-28 -left-24 w-[38rem] h-[38rem] rounded-full bg-blue-500/18 dark:bg-blue-500/24 blur-[110px]" />
        <div className="absolute top-1/4 -right-28 w-[34rem] h-[34rem] rounded-full bg-fuchsia-500/14 dark:bg-fuchsia-500/20 blur-[120px]" />
        <div className="absolute -bottom-32 left-1/3 w-[32rem] h-[32rem] rounded-full bg-emerald-400/12 dark:bg-cyan-400/16 blur-[110px]" />
      </div>

      {/* Subtle architectural precision grid overlay */}
      <div className="absolute inset-0 tech-grid-overlay opacity-55 dark:opacity-45" />

      {/* Measured radial readability scrim preserving perimeter sculptural details */}
      <div
        className={`absolute inset-0 transition-all duration-500 ${
          isHero
            ? 'glass-scrim-hero bg-gradient-to-b from-white/30 via-slate-50/20 to-white/45 dark:from-[#050914]/25 dark:via-[#050914]/15 dark:to-[#050914]/55'
            : 'glass-scrim-dashboard bg-gradient-to-br from-white/42 via-slate-50/48 to-white/38 dark:from-[#050914]/42 dark:via-[#070d1c]/46 dark:to-[#050914]/38'
        }`}
      />
    </div>
  );
}
