import React from 'react';
import { ArrowLeft, Award, FileText, ShieldCheck } from 'lucide-react';

interface AboutPageProps {
  onBack: () => void;
  onOpenPrivacy: () => void;
}

const ASSET_LICENSES = [
  { item: 'Ludo Family Logo & Felt Banner', source: 'Original generated artwork', license: 'Proprietary / Original' },
  { item: 'Board Geometry, Pawns & 3D Dice', source: 'Original SVG & CSS code', license: 'Original / Play Store safe' },
  { item: 'Dice Roll & Piece Tap Sounds', source: 'Kenney Casino Audio Pack', license: 'CC0 1.0 Public Domain' },
  { item: 'Other Effects & Background Chimes', source: 'Synthesized via Web Audio API', license: 'Original / Royalty-free' },
  { item: 'Fraunces, Plus Jakarta Sans & JetBrains Mono', source: 'Google Fonts', license: 'SIL Open Font License 1.1' },
  { item: 'UI Icons (Lucide)', source: 'lucide-react', license: 'ISC License' },
];

export const AboutPage: React.FC<AboutPageProps> = ({ onBack, onOpenPrivacy }) => {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-24 pt-4 sm:px-6 lg:pb-12 lg:pt-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 text-sm font-medium text-[#d6cec0]/80 transition hover:text-[#f5f0e6]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Settings</span>
      </button>

      <div className="panel-glass space-y-6 rounded-3xl border border-white/12 p-6 sm:p-8">
        <div className="flex items-center gap-4">
          <img
            src="/src/assets/images/ludo_family_logo_1798557904216.jpg"
            alt="Ludo Family logo"
            referrerPolicy="no-referrer"
            className="h-16 w-16 rounded-2xl object-cover ring-2 ring-amber-300/45"
          />
          <div>
            <h1 className="font-display text-3xl font-bold text-[#f5f0e6]">Ludo Family</h1>
            <p className="mt-0.5 font-mono-num text-xs text-amber-200/90">
              Version 1.0.0 · Package: com.ludofamily.app
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-[#d6cec0]/82">
          Ludo Family is an original, family-friendly tabletop board game crafted for smooth play
          on Android phones and web browsers. Enjoy offline matches against intelligent AI, pass &
          play around one screen, or real-time private rooms with friends across Classic, Quick,
          Master, and 2v2 Team Up rule sets.
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/22 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#f5f0e6]">
              <ShieldCheck className="h-4 w-4 text-emerald-300" />
              <span>Original & Trademark-Safe</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#d6cec0]/75">
              Zero third-party game trademarks, copied source code, or unlicensed graphics. Built
              for safe Google Play Store submission.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/22 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#f5f0e6]">
              <Award className="h-4 w-4 text-amber-300" />
              <span>Entertainment Only</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#d6cec0]/75">
              Virtual coins and gems are purely cosmetic and never involve real money, betting, or
              cash prizes.
            </p>
          </div>
        </div>

        <div>
          <div className="mb-2.5 flex items-center gap-2 text-sm font-semibold text-[#f5f0e6]">
            <FileText className="h-4 w-4 text-amber-300" />
            <span>Asset Sources & Licenses</span>
          </div>
          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/22">
            <table className="w-full min-w-[440px] text-left text-xs">
              <thead className="border-b border-white/10 text-[#d6cec0]/65">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Asset</th>
                  <th className="px-4 py-2.5 font-medium">Source</th>
                  <th className="px-4 py-2.5 font-medium">License</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-[#d6cec0]/85">
                {ASSET_LICENSES.map((row) => (
                  <tr key={row.item}>
                    <td className="px-4 py-2.5 font-medium text-[#f5f0e6]">{row.item}</td>
                    <td className="px-4 py-2.5">{row.source}</td>
                    <td className="px-4 py-2.5 text-emerald-200/90">{row.license}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs">
          <span className="text-[#d6cec0]/60">© 2026 Ludo Family. All rights reserved.</span>
          <button
            type="button"
            onClick={onOpenPrivacy}
            className="cursor-pointer font-semibold text-amber-300 hover:text-amber-200"
          >
            Read Privacy Policy →
          </button>
        </div>
      </div>
    </div>
  );
};
