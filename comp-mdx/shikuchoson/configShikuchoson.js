export const configShikuchoson = Object.freeze({
  municipalityFilterDisplayModeDefault: 'wrap',
  // KEEP THIS FEATURE (asked for by the user, 2026-11-24; doc/shikuchoson.md#lane-labels).
  // The region and prefecture labels of the municipality dropdown in its view 地域 follow the
  // scroll: centered in the view while their lane spans it, at their own place while seen there,
  // else a small grey text with an arrow at the edge of the lane (LaneLabel and
  // useLaneLabelFollow of @wwf971/react-comp-misc, used in MunicipalityDropdown.jsx).
  // This switch is not shown to readers: false puts the plain centered labels back.
  // Turn it off here rather than removing the code when changing the dropdown.
  isLaneLabelFollowEnabled: true,
});