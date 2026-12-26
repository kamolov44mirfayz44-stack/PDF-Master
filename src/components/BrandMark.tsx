import React from 'react';

export const BrandMark: React.FC<{ className?: string }> = ({ className = 'h-8 w-8' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="36" height="36" rx="10" fill="url(#pdfm_grad)" />
    <path
      d="M11 8.5C11 7.67157 11.6716 7 12.5 7H20.2L26 12.8V26.5C26 27.3284 25.3284 28 24.5 28H12.5C11.6716 28 11 27.3284 11 26.5V8.5Z"
      fill="white"
      fillOpacity="0.95"
    />
    <path d="M20 7V12.5C20 13.0523 20.4477 13.5 21 13.5H26" fill="#DDD6FE" />
    <path
      d="M14.5 19H22.5M14.5 22.8H20"
      stroke="#6D28D9"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <defs>
      <linearGradient id="pdfm_grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
        <stop stopColor="#7C3AED" />
        <stop offset="1" stopColor="#4C1D95" />
      </linearGradient>
    </defs>
  </svg>
);
