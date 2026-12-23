/** The Himalaya at sunset: a far violet range, a nearer range in alpenglow with snow on the peaks, and the low sun. */
export default function Mountains() {
  return (
    <g>
      <defs>
        <radialGradient id="tw-sun"><stop offset=".48" stopColor="#FFE9AA" /><stop offset=".56" stopColor="#FFD27A" stopOpacity=".7" /><stop offset="1" stopColor="#FFB04A" stopOpacity="0" /></radialGradient>
        <linearGradient id="tw-range" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F7C9B6" /><stop offset="1" stopColor="#C98AA6" /></linearGradient>
        <linearGradient id="tw-far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B795C4" /><stop offset="1" stopColor="#9C7FB0" /></linearGradient>
      </defs>
      <circle cx="540" cy="128" r="130" fill="url(#tw-sun)" />
      <path d="M0 150 70 120 140 136 210 104 280 128 360 96 440 130 520 110 600 132 700 100 780 126 880 92 960 120 1050 100 1130 122 1200 108V210H0z" fill="url(#tw-far)" opacity=".8" />
      <path d="M0 172 90 110 160 140 250 76 330 128 420 66 520 136 600 96 690 128 790 54 880 118 960 84 1060 130 1140 92 1200 112V230H0z" fill="url(#tw-range)" />
      {/* snow: lit faces white, shaded faces lilac */}
      <path d="M250 76l-30 34 22-6 14 12 8-14 16 8zM420 66l-34 38 26-8 16 12 10-14 20 6zM790 54l-36 40 28-8 16 12 12-16 22 8zM960 84l-26 30 20-5 12 9 8-12 16 6zM90 110l-20 22 16-4 10 6z" fill="#FFFFFF" opacity=".88" />
      <path d="M250 76l14 46 8-18 16 8zM420 66l16 50 10-20 20 6zM790 54l18 52 10-22 22 8zM960 84l12 38 8-14 16 6z" fill="#D8C0DC" opacity=".8" />
      <g stroke="#4A3048" strokeWidth="2.4" fill="none" strokeLinecap="round">
        <path d="M640 52q6-6 12 0q6-6 12 0" /><path d="M676 38q5-5 10 0q5-5 10 0" /><path d="M1010 44q6-6 12 0q6-6 12 0" /><path d="M1046 34q5-5 10 0q5-5 10 0" /><path d="M290 44q5-5 10 0q5-5 10 0" />
      </g>
    </g>
  );
}
