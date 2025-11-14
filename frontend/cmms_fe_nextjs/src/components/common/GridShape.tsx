import React from "react";

export default function GridShape() {
  return (
    <div
      className="absolute inset-0 z-0 w-full h-full overflow-hidden bg-repeat bg-center pointer-events-none"
      style={{
        backgroundImage: "url('/images/shape/grid-01.svg')",
        // tile size (px). Adjust to taste; this is a reasonable default for desktop
        backgroundSize: '120px 120px',
        opacity: 0.9,
      }}
    />
  );
}
