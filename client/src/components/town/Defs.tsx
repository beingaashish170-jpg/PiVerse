/**
 * Shared gradients for the town's buildings. Each building's <svg> renders <TownDefs /> once; the ids repeat across
 * drawings but every copy is identical, so whichever the browser resolves looks the same.
 */
export default function TownDefs() {
  return (
    <defs>
      {/* the shadow an eave or lintel casts on the wall below it */}
      <linearGradient id="tw-cast" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2A140C" stopOpacity=".42" /><stop offset="1" stopColor="#2A140C" stopOpacity="0" /></linearGradient>
      {/* the inside of a shop: warm lamplight near the top, darker toward the floor */}
      <linearGradient id="tw-inside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFCF7A" stopOpacity=".35" /><stop offset="1" stopColor="#1A0E08" stopOpacity=".35" /></linearGradient>
      {/* a wall going back into shade, darker at its far end */}
      <linearGradient id="tw-side-r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".22" /></linearGradient>
      <linearGradient id="tw-side-l" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".22" /></linearGradient>
      {/* low sun from the upper left: a warm wash fading across a front wall */}
      <linearGradient id="tw-sunwash" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFD58A" stopOpacity=".22" /><stop offset=".6" stopColor="#FFD58A" stopOpacity="0" /></linearGradient>
      {/* glass: a pale sky reflection at the top of each pane */}
      <linearGradient id="tw-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8DB4E8" /><stop offset=".45" stopColor="#2F5BB7" /><stop offset="1" stopColor="#24478F" /></linearGradient>
    </defs>
  );
}
