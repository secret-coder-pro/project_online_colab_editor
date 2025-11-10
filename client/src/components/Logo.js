import React from "react";

const Logo = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 64 64"
    fill="none"
  >
    <defs>
      <linearGradient id="grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop stopColor="#06b6d4" />
        <stop offset="1" stopColor="#3b82f6" />
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="32" fill="url(#grad)" />
    <path
      d="M37 10L20 38h10l-3 16 17-28h-9l2-16z"
      fill="#facc15"
    />
  </svg>
);

export default Logo;
